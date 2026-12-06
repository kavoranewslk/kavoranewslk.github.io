#!/usr/bin/env python3
"""
Kavora News — site builder
==========================
1. Pulls headlines from the RSS feeds listed in scripts/sources.json
   and writes data/feed.json (keeps a rolling archive).
2. Converts your own Markdown articles in content/articles/*.md into
   static pages under news/<slug>.html and writes data/articles.json.
3. Generates feed.xml (RSS of Kavora originals) and sitemap.xml.

Run locally:   pip install feedparser markdown && python scripts/build.py
Skip RSS:      python scripts/build.py --no-fetch
"""
from __future__ import annotations

import concurrent.futures as cf
import datetime as dt
import hashlib
import html
import json
import re
import sys
import urllib.parse
import urllib.request
from email.utils import format_datetime
from pathlib import Path

import feedparser
import markdown

ROOT = Path(__file__).resolve().parent.parent
SITE_URL = "https://kavoranewslk.github.io"
SITE_NAME = "Kavora News"
UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) "
      "Chrome/131.0 Safari/537.36")
MAX_ITEMS = 700          # rolling archive size
MAX_AGE_DAYS = 10        # drop RSS items older than this
PER_FEED_DEFAULT = 20

NOW = dt.datetime.now(dt.timezone.utc)

CATEGORY_KEYWORDS = {
    "sports": ["cricket", "ක්‍රිකට්", "ක්‍රීඩා", "football", "පාපන්දු", "rugby", "olympic", "match", "තරග", "fifa", "t20", "odi"],
    "business": ["economy", "ආර්ථික", "rupee", "රුපියල", "imf", "මූල්‍ය", "stock", "කොටස්", "inflation", "බදු", "tax", "bank", "බැංකු"],
    "tech": ["technology", "තාක්ෂණ", " ai ", "artificial intelligence", "කෘත්‍රිම බුද්ධි", "apple", "google", "smartphone", "ජංගම දුරකථන", "cyber", "සයිබර්", "internet", "අන්තර්ජාල"],
    "local": ["ශ්‍රී ලංකා", "sri lanka", "කොළඹ", "colombo", "ජනාධිපති", "අගමැති", "පාර්ලිමේන්තු", "parliament"],
}


# ----------------------------------------------------------------- helpers
def log(*a):
    print(*a, file=sys.stderr, flush=True)


def strip_html(s: str) -> str:
    s = re.sub(r"(?is)<(script|style).*?</\1>", " ", s or "")
    s = re.sub(r"(?s)<[^>]+>", " ", s)
    s = html.unescape(s)
    s = re.sub(r"The post .*? appeared first on .*?\.?$", "", s.strip())
    return re.sub(r"\s+", " ", s).strip()


def shorten(s: str, n: int = 240) -> str:
    if len(s) <= n:
        return s
    cut = s[:n].rsplit(" ", 1)[0]
    return cut.rstrip(" ,.;:-") + "…"


def http_get(url: str, timeout: int = 20, ua: str | None = None) -> bytes:
    req = urllib.request.Request(url, headers={
        "User-Agent": ua or UA,
        "Accept": "application/rss+xml, application/xml;q=0.9, */*;q=0.8",
        "Accept-Language": "si-LK,si;q=0.9,en;q=0.8",
    })
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def find_image(entry) -> str:
    for key in ("media_content", "media_thumbnail"):
        for m in entry.get(key, []) or []:
            u = m.get("url")
            if u and not u.endswith((".mp4", ".mp3")):
                return u
    for l in entry.get("links", []) or []:
        if l.get("rel") == "enclosure" and str(l.get("type", "")).startswith("image"):
            return l.get("href", "")
    blobs = [entry.get("summary", "")]
    for c in entry.get("content", []) or []:
        blobs.append(c.get("value", ""))
    for b in blobs:
        m = re.search(r"""<img[^>]+src=["']([^"']+)["']""", b or "", re.I)
        if m:
            return html.unescape(m.group(1))
    return ""


def guess_category(text: str, default: str) -> str:
    t = f" {text.lower()} "
    for cat, words in CATEGORY_KEYWORDS.items():
        if any(w in t for w in words):
            return cat
    return default


SINHALA_RE = re.compile(r"[\u0D80-\u0DFF]")
TZ_RE = re.compile(r"(?:[+-]\d{2}:?\d{2}|GMT|UTC|UT|Z|[A-Z]{3})\s*$")
EXTRA_FORMATS = ("%A, %d %B %Y %H:%M", "%d %B %Y %H:%M", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%d/%m/%Y %H:%M")


def _tz(offset: str) -> dt.timezone:
    sign = -1 if offset.startswith("-") else 1
    hh, mm = offset.lstrip("+-").split(":")
    return dt.timezone(sign * dt.timedelta(hours=int(hh), minutes=int(mm)))


def to_iso(entry, src: dict) -> str | None:
    """Parse the item date. Dates without a timezone are treated as the source's local time."""
    raw = (entry.get("published") or entry.get("updated") or "").strip()
    local = _tz(src.get("tz", "+00:00"))
    d = None
    t = entry.get("published_parsed") or entry.get("updated_parsed")
    if t:
        d = dt.datetime(*t[:6], tzinfo=dt.timezone.utc)
        if raw and not TZ_RE.search(raw):  # naive timestamp → source local time
            d = d.replace(tzinfo=local)
    elif raw:
        for fmt in EXTRA_FORMATS:
            try:
                d = dt.datetime.strptime(raw, fmt).replace(tzinfo=local)
                break
            except ValueError:
                continue
        if d and d.hour == 0 and d.minute == 0 and d.astimezone(local).date() == NOW.astimezone(local).date():
            d = None  # date-only "today" → use first-seen time instead
    if not d:
        return None
    if d > NOW + dt.timedelta(minutes=10):
        d = NOW
    return d.astimezone(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


# ----------------------------------------------------------------- RSS
def fetch_source(src: dict) -> list[dict]:
    try:
        raw = http_get(src["url"], ua=src.get("ua"))
    except Exception as e:  # noqa: BLE001
        log(f"  ✗ {src['name']:<16} {src['url']}  ({e})")
        return []
    feed = feedparser.parse(raw)
    out = []
    for e in feed.entries[: src.get("limit", PER_FEED_DEFAULT)]:
        title = strip_html(e.get("title", ""))
        link = (e.get("link") or "").strip()
        if not title or not link:
            continue
        if src["lang"] == "si" and not SINHALA_RE.search(title):
            continue  # keep the Sinhala edition truly Sinhala
        name, site = src["name"], src["site"]
        if src.get("gnews"):
            # Google News: "Headline - Publisher" → use the real publisher name
            pub = (e.get("source") or {})
            name = pub.get("title") or name
            site = pub.get("href") or site
            if title.endswith(" - " + name):
                title = title[: -len(name) - 3].strip()
            summary = ""
        else:
            summary = strip_html(e.get("summary", "")) or strip_html(
                (e.get("content") or [{}])[0].get("value", ""))
        if summary.startswith(title):
            summary = summary[len(title):].strip(" -–:")
        cat = src["category"]
        if cat == "auto":
            cat = guess_category(title + " " + summary, src.get("default", "local"))
        out.append({
            "id": hashlib.sha1(link.encode()).hexdigest()[:12],
            "title": title,
            "summary": shorten(summary),
            "link": link,
            "image": find_image(e),
            "source": name,
            "site": site,
            "lang": src["lang"],
            "category": cat,
            "published": to_iso(e, src),
        })
    log(f"  ✓ {src['name']:<16} {len(out):>3} items")
    return out


def load_previous() -> list[dict]:
    """Previous items so we keep an archive + first-seen times (works with Actions deploys)."""
    for getter in (lambda: http_get(f"{SITE_URL}/data/feed.json", 15),
                   lambda: (ROOT / "data/feed.json").read_bytes()):
        try:
            return json.loads(getter()).get("items", [])
        except Exception:
            continue
    return []


def build_feed(fetch: bool = True) -> dict:
    sources = json.loads((ROOT / "scripts/sources.json").read_text("utf-8"))
    previous = {i["id"]: i for i in load_previous()}
    fresh: list[dict] = []
    if fetch:
        log(f"Fetching {len(sources)} feeds…")
        with cf.ThreadPoolExecutor(max_workers=8) as ex:
            for items in ex.map(fetch_source, sources):
                fresh.extend(items)

    merged: dict[str, dict] = dict(previous)
    nowiso = NOW.isoformat(timespec="seconds").replace("+00:00", "Z")
    for it in fresh:
        old = previous.get(it["id"])
        if not it["published"]:
            it["published"] = old["published"] if old else nowiso
        if old and not it["image"]:
            it["image"] = old.get("image", "")
        merged[it["id"]] = it

    # de-duplicate identical headlines from different feeds of the same source
    seen, items = set(), []
    cutoff = NOW - dt.timedelta(days=MAX_AGE_DAYS)
    for it in sorted(merged.values(), key=lambda x: x.get("published") or "", reverse=True):
        key = (it["lang"], re.sub(r"\W+", "", it["title"].lower())[:80])
        if key in seen:
            continue
        try:
            if dt.datetime.fromisoformat(it["published"].replace("Z", "+00:00")) < cutoff:
                continue
        except Exception:
            pass
        seen.add(key)
        items.append(it)
    items = items[:MAX_ITEMS]
    data = {"updated": nowiso, "count": len(items), "items": items}
    (ROOT / "data").mkdir(exist_ok=True)
    (ROOT / "data/feed.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), "utf-8")
    log(f"feed.json → {len(items)} items ({len(fresh)} fresh)")
    return data


# ----------------------------------------------------------------- Articles
def parse_front_matter(text: str) -> tuple[dict, str]:
    meta: dict = {}
    if text.startswith("---"):
        _, fm, body = text.split("---", 2)
        for line in fm.strip().splitlines():
            if ":" in line and not line.strip().startswith("#"):
                k, v = line.split(":", 1)
                v = v.strip().strip('"').strip("'")
                if v.lower() in ("true", "false"):
                    v = v.lower() == "true"
                meta[k.strip()] = v
        return meta, body.strip()
    return meta, text


def slugify(s: str) -> str:
    s = re.sub(r"[^\w\s-]", "", s.lower(), flags=re.U)
    return re.sub(r"[\s_]+", "-", s).strip("-")[:80] or "article"


def abs_url(u: str) -> str:
    if not u:
        return f"{SITE_URL}/assets/img/og-image.png"
    return u if u.startswith("http") else SITE_URL + "/" + u.lstrip("/")


CAT_LABEL = {
    "si": {"local": "දේශීය", "world": "ලෝක", "business": "ව්‍යාපාර", "sports": "ක්‍රීඩා", "tech": "තාක්ෂණ", "originals": "Kavora විශේෂ"},
    "en": {"local": "Local", "world": "World", "business": "Business", "sports": "Sports", "tech": "Tech", "originals": "Kavora Originals"},
}


def build_articles() -> list[dict]:
    tpl = (ROOT / "templates/article.html").read_text("utf-8")
    md = markdown.Markdown(extensions=["extra", "sane_lists", "smarty"])
    out_dir = ROOT / "news"
    out_dir.mkdir(exist_ok=True)
    for old in out_dir.glob("*.html"):
        old.unlink()

    articles = []
    for f in sorted((ROOT / "content/articles").glob("*.md")):
        if f.name.startswith("_"):
            continue  # templates / drafts
        meta, body = parse_front_matter(f.read_text("utf-8"))
        if meta.get("draft") is True:
            continue
        slug = meta.get("slug") or slugify(re.sub(r"^\d{4}-\d{2}-\d{2}-", "", f.stem))
        lang = meta.get("lang", "si")
        date = str(meta.get("date", NOW.date().isoformat()))
        try:
            d = dt.datetime.fromisoformat(date.replace("Z", "+00:00"))
        except ValueError:
            d = dt.datetime.fromisoformat(date[:10])
        if d.tzinfo is None:
            d = d.replace(tzinfo=dt.timezone(dt.timedelta(hours=5, minutes=30)))  # Sri Lanka
        md.reset()
        body_html = md.convert(body)
        words = len(strip_html(body_html).split())
        summary = meta.get("summary") or shorten(strip_html(body_html), 200)
        cat = meta.get("category", "local")
        a = {
            "id": "k-" + slug,
            "slug": slug,
            "title": meta.get("title", slug),
            "summary": summary,
            "image": meta.get("image", ""),
            "image_caption": meta.get("image_caption", ""),
            "author": meta.get("author", "Kavora News"),
            "lang": lang,
            "category": cat,
            "featured": bool(meta.get("featured", False)),
            "published": d.astimezone(dt.timezone.utc).isoformat().replace("+00:00", "Z"),
            "read_min": max(1, round(words / 200)),
            "url": f"news/{slug}.html",
        }
        articles.append(a)

        fig = ""
        if a["image"]:
            src = a["image"] if a["image"].startswith("http") else "../" + a["image"].lstrip("/")
            cap = f"<figcaption>{html.escape(a['image_caption'])}</figcaption>" if a["image_caption"] else ""
            fig = f'<figure class="article-hero"><img src="{html.escape(src)}" alt="{html.escape(a["title"])}">{cap}</figure>'
        rep = {
            "{{LANG}}": lang,
            "{{TITLE}}": html.escape(a["title"]),
            "{{SUMMARY}}": html.escape(summary),
            "{{URL_ENC}}": urllib.parse.quote(f"{SITE_URL}/{a['url']}", safe=""),
            "{{TITLE_ENC}}": urllib.parse.quote(a["title"], safe=""),
            "{{SLUG}}": slug,
            "{{URL}}": f"{SITE_URL}/{a['url']}",
            "{{OG_IMAGE}}": html.escape(abs_url(a["image"])),
            "{{DATE_ISO}}": a["published"],
            "{{AUTHOR}}": html.escape(a["author"]),
            "{{CATEGORY}}": cat,
            "{{CATEGORY_LABEL}}": CAT_LABEL.get(lang, CAT_LABEL["en"]).get(cat, cat),
            "{{READ_MIN}}": str(a["read_min"]),
            "{{FIGURE}}": fig,
            "{{BODY}}": body_html,
            "{{JSONLD}}": json.dumps({
                "@context": "https://schema.org", "@type": "NewsArticle",
                "headline": a["title"], "description": summary,
                "image": [abs_url(a["image"])], "datePublished": a["published"],
                "author": [{"@type": "Person", "name": a["author"]}],
                "publisher": {"@type": "Organization", "name": SITE_NAME,
                              "logo": {"@type": "ImageObject", "url": f"{SITE_URL}/assets/img/icon-512.png"}},
                "mainEntityOfPage": f"{SITE_URL}/{a['url']}", "inLanguage": lang,
            }, ensure_ascii=False),
        }
        page = tpl
        for k, v in rep.items():
            page = page.replace(k, v)
        (out_dir / f"{slug}.html").write_text(page, "utf-8")

    articles.sort(key=lambda x: x["published"], reverse=True)
    (ROOT / "data/articles.json").write_text(
        json.dumps({"updated": NOW.isoformat().replace("+00:00", "Z"), "items": articles},
                   ensure_ascii=False, indent=1), "utf-8")
    log(f"articles.json → {len(articles)} articles")
    return articles


# ----------------------------------------------------------------- RSS + sitemap
def build_rss_and_sitemap(articles: list[dict]):
    items = []
    for a in articles[:50]:
        d = dt.datetime.fromisoformat(a["published"].replace("Z", "+00:00"))
        items.append(f"""  <item>
    <title>{html.escape(a['title'])}</title>
    <link>{SITE_URL}/{a['url']}</link>
    <guid isPermaLink="true">{SITE_URL}/{a['url']}</guid>
    <pubDate>{format_datetime(d)}</pubDate>
    <category>{a['category']}</category>
    <description>{html.escape(a['summary'])}</description>
  </item>""")
    rss = f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>{SITE_NAME} — Originals</title>
  <link>{SITE_URL}/</link>
  <atom:link href="{SITE_URL}/feed.xml" rel="self" type="application/rss+xml"/>
  <description>Kavora News — ශ්‍රී ලංකාවේ නවතම පුවත් | Sri Lanka's latest news</description>
  <language>si</language>
  <lastBuildDate>{format_datetime(NOW)}</lastBuildDate>
{chr(10).join(items)}
</channel>
</rss>
"""
    (ROOT / "feed.xml").write_text(rss, "utf-8")

    urls = [(f"{SITE_URL}/", "hourly", "1.0"), (f"{SITE_URL}/about.html", "monthly", "0.4")]
    for c in ("local", "world", "business", "sports", "tech", "originals"):
        urls.append((f"{SITE_URL}/?cat={c}", "hourly", "0.7"))
    for a in articles:
        urls.append((f"{SITE_URL}/{a['url']}", "weekly", "0.8"))
    body = "\n".join(
        f"  <url><loc>{html.escape(u)}</loc><changefreq>{f}</changefreq><priority>{p}</priority></url>"
        for u, f, p in urls)
    (ROOT / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}\n</urlset>\n',
        "utf-8")
    log("feed.xml + sitemap.xml written")


if __name__ == "__main__":
    fetch = "--no-fetch" not in sys.argv
    build_feed(fetch)
    arts = build_articles()
    build_rss_and_sitemap(arts)
    log("Done ✔")
