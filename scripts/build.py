#!/usr/bin/env python3
"""
Kavora News — site builder
==========================
Collects articles from TWO sources:
  1. Kavora Studio (Supabase database)  → https://kavoranewslk.github.io/studio/
  2. Markdown files in content/articles/*.md  (optional, still supported)
and converts them into:
  • static pages      news/<slug>.html
  • data/articles.json (used by the home page)
  • data/videos.json  (YouTube video news)
  • feed.xml (RSS) and sitemap.xml

Articles with a future `date:` are skipped until that time
(the GitHub Action runs hourly, so they publish automatically).

Run locally:  pip install -r scripts/requirements.txt && python scripts/build.py
"""
from __future__ import annotations

import datetime as dt
import html
import json
import re
import sys
import os
import urllib.parse
import urllib.request
from email.utils import format_datetime
from pathlib import Path

import markdown

ROOT = Path(__file__).resolve().parent.parent
SITE_URL = "https://kavoranewslk.github.io"
SITE_NAME = "Kavora News"
SL_TZ = dt.timezone(dt.timedelta(hours=5, minutes=30))  # Sri Lanka
NOW = dt.datetime.now(dt.timezone.utc)

# Kavora Studio (Supabase). The publishable key is public by design —
# Row Level Security only lets it read *published* rows.
SUPABASE_URL = os.environ.get("SUPABASE_URL") or "https://vsxrvnhqafnvxsxaovuv.supabase.co"
SUPABASE_KEY = os.environ.get("SUPABASE_KEY") or "sb_publishable_Xl4zTylcAV3Yn-f-4CPRQg_wAluAiu7"

CAT_LABEL = {
    "si": {"local": "දේශීය", "world": "ලෝක", "business": "ව්‍යාපාර", "sports": "ක්‍රීඩා", "tech": "තාක්ෂණ",
           "entertainment": "විනෝදාස්වාද", "health": "සෞඛ්‍ය", "politics": "දේශපාලන"},
    "en": {"local": "Local", "world": "World", "business": "Business", "sports": "Sports", "tech": "Tech",
           "entertainment": "Entertainment", "health": "Health", "politics": "Politics"},
}


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def strip_html(s: str) -> str:
    s = re.sub(r"(?s)<[^>]+>", " ", s or "")
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


def shorten(s: str, n: int = 200) -> str:
    if len(s) <= n:
        return s
    return s[:n].rsplit(" ", 1)[0].rstrip(" ,.;:-") + "…"


def parse_front_matter(text: str) -> tuple[dict, str]:
    meta: dict = {}
    if text.lstrip().startswith("---"):
        _, fm, body = text.lstrip().split("---", 2)
        for line in fm.strip().splitlines():
            line = line.split(" #", 1)[0] if not line.strip().startswith(("title", "summary", "image_caption")) else line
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


def parse_date(v) -> dt.datetime:
    s = str(v or "").strip()
    if not s:
        return NOW
    s = s.replace("Z", "+00:00")
    for cand in (s, s.replace(" ", "T")):
        try:
            d = dt.datetime.fromisoformat(cand)
            break
        except ValueError:
            d = None
    if d is None:
        d = dt.datetime.fromisoformat(s[:10])
    return d if d.tzinfo else d.replace(tzinfo=SL_TZ)


def sb_get(path: str):
    req = urllib.request.Request(f"{SUPABASE_URL}/rest/v1/{path}",
                                 headers={"apikey": SUPABASE_KEY, "Accept": "application/json", "User-Agent": "kavora-build"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def studio_articles() -> list[tuple[dict, str]]:
    """Published articles from Kavora Studio → (meta, markdown body) like a .md file."""
    try:
        rows = sb_get("articles?select=*&order=published_at.desc&limit=5000")
    except Exception as e:
        # Fail the build instead of publishing an empty site — the last good deploy stays live.
        log(f"  ✖ Studio (Supabase) unreachable: {e}")
        if os.environ.get("ALLOW_OFFLINE") == "1":
            return []
        sys.exit(1)
    out = []
    for r in rows:
        out.append(({
            "title": r["title"], "slug": r["slug"], "lang": r["lang"], "category": r["category"],
            "date": r["published_at"], "author": r.get("author_name") or "Kavora News",
            "image": r.get("image_url") or "", "image_caption": r.get("image_caption") or "",
            "summary": r.get("summary") or "", "featured": bool(r.get("featured")),
            "breaking": bool(r.get("breaking")), "youtube_id": r.get("youtube_id") or "",
            "_source": "studio",
        }, r.get("body") or ""))
    log(f"  Studio → {len(out)} published article(s)")
    return out


def build_videos():
    try:
        rows = sb_get("videos?select=youtube_id,title,description,thumbnail,lang,category,source,featured,published_at"
                      "&order=published_at.desc&limit=60")
    except Exception as e:
        log(f"  ⚠ videos not updated: {e}")
        return
    (ROOT / "data").mkdir(exist_ok=True)
    (ROOT / "data/videos.json").write_text(json.dumps(
        {"updated": NOW.isoformat(timespec="seconds").replace("+00:00", "Z"), "items": rows},
        ensure_ascii=False, indent=1), "utf-8")
    log(f"videos.json → {len(rows)} videos")


YT_EMBED = ('<figure class="article-hero video-hero"><div class="yt-frame">'
            '<iframe src="https://www.youtube-nocookie.com/embed/{id}?rel=0" title="{title}" loading="lazy" '
            'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" '
            'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>{cap}</figure>')


def build_articles() -> list[dict]:
    tpl = (ROOT / "templates/article.html").read_text("utf-8")
    md = markdown.Markdown(extensions=["extra", "sane_lists", "smarty"])
    out_dir = ROOT / "news"
    out_dir.mkdir(exist_ok=True)
    for old in out_dir.glob("*.html"):
        old.unlink()

    # 1) Studio articles win over a Markdown file with the same slug
    sources: list[tuple[dict, str, str]] = [(m, b, m["slug"]) for m, b in studio_articles()]
    seen = {x[2] for x in sources}
    for f in sorted((ROOT / "content/articles").glob("*.md")):
        if f.name.startswith("_"):
            continue  # templates / drafts
        meta, body = parse_front_matter(f.read_text("utf-8"))
        slug = meta.get("slug") or slugify(re.sub(r"^\d{4}-\d{2}-\d{2}-", "", f.stem))
        if slug in seen:
            continue
        sources.append((meta, body, slug))

    articles, scheduled = [], 0
    for meta, body, slug in sources:
        if meta.get("draft") is True:
            continue
        d = parse_date(meta.get("date"))
        if d > NOW:
            scheduled += 1
            log(f"  ⏰ scheduled: {slug} → {d.astimezone(SL_TZ):%Y-%m-%d %H:%M}")
            continue
        lang = meta.get("lang", "si")
        md.reset()
        body_html = md.convert(body)
        words = len(strip_html(body_html).split())
        summary = meta.get("summary") or shorten(strip_html(body_html))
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
            "breaking": bool(meta.get("breaking", False)),
            "published": d.astimezone(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
            "read_min": max(1, round(words / 200)),
            "youtube_id": meta.get("youtube_id", "") or "",
            "url": f"news/{slug}.html",
        }
        articles.append(a)

        fig = ""
        if re.fullmatch(r"[\w-]{11}", a["youtube_id"]):
            cap = f"<figcaption>{html.escape(a['image_caption'])}</figcaption>" if a["image_caption"] else ""
            fig = YT_EMBED.format(id=a["youtube_id"], title=html.escape(a["title"]), cap=cap)
            if not a["image"]:
                a["image"] = f"https://i.ytimg.com/vi/{a['youtube_id']}/hqdefault.jpg"
        elif a["image"]:
            src = a["image"] if a["image"].startswith("http") else "/" + a["image"].lstrip("/")
            cap = f"<figcaption>{html.escape(a['image_caption'])}</figcaption>" if a["image_caption"] else ""
            fig = f'<figure class="article-hero"><img src="{html.escape(src)}" alt="{html.escape(a["title"])}">{cap}</figure>'
        page_url = f"{SITE_URL}/{a['url']}"
        rep = {
            "{{LANG}}": lang,
            "{{TITLE}}": html.escape(a["title"]),
            "{{SUMMARY}}": html.escape(summary),
            "{{URL_ENC}}": urllib.parse.quote(page_url, safe=""),
            "{{TITLE_ENC}}": urllib.parse.quote(a["title"], safe=""),
            "{{SLUG}}": slug,
            "{{URL}}": page_url,
            "{{OG_IMAGE}}": html.escape(abs_url(a["image"])),
            "{{DATE_ISO}}": a["published"],
            "{{AUTHOR}}": html.escape(a["author"]),
            "{{AUTHOR_INITIAL}}": html.escape((a["author"].strip() or "K")[0].upper()),
            "{{CATEGORY}}": cat,
            "{{CATEGORY_LABEL}}": CAT_LABEL.get(lang, CAT_LABEL["en"]).get(cat, cat.title()),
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
                "mainEntityOfPage": page_url, "inLanguage": lang,
                **({"video": {"@type": "VideoObject", "name": a["title"], "description": summary or a["title"],
                              "thumbnailUrl": [f"https://i.ytimg.com/vi/{a['youtube_id']}/hqdefault.jpg"],
                              "uploadDate": a["published"],
                              "embedUrl": f"https://www.youtube.com/embed/{a['youtube_id']}"}} if a["youtube_id"] else {}),
            }, ensure_ascii=False).replace("</", "<\\/"),
        }
        page = tpl
        for k, v in rep.items():
            page = page.replace(k, v)
        (out_dir / f"{slug}.html").write_text(page, "utf-8")

    articles.sort(key=lambda x: x["published"], reverse=True)
    (ROOT / "data").mkdir(exist_ok=True)
    (ROOT / "data/articles.json").write_text(
        json.dumps({"updated": NOW.isoformat(timespec="seconds").replace("+00:00", "Z"),
                    "count": len(articles), "items": articles}, ensure_ascii=False, indent=1), "utf-8")
    log(f"articles.json → {len(articles)} published, {scheduled} scheduled")
    return articles


def build_rss_and_sitemap(articles: list[dict]):
    items = []
    for a in articles[:50]:
        d = dt.datetime.fromisoformat(a["published"].replace("Z", "+00:00"))
        img = f'\n    <enclosure url="{html.escape(abs_url(a["image"]))}" type="image/jpeg" length="0"/>' if a["image"] else ""
        items.append(f"""  <item>
    <title>{html.escape(a['title'])}</title>
    <link>{SITE_URL}/{a['url']}</link>
    <guid isPermaLink="true">{SITE_URL}/{a['url']}</guid>
    <pubDate>{format_datetime(d)}</pubDate>
    <category>{a['category']}</category>
    <description>{html.escape(a['summary'])}</description>{img}
  </item>""")
    rss = f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>{SITE_NAME}</title>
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

    urls = [(f"{SITE_URL}/", "daily", "1.0"), (f"{SITE_URL}/about.html", "monthly", "0.4"),
            (f"{SITE_URL}/contact.html", "monthly", "0.4"), (f"{SITE_URL}/privacy.html", "yearly", "0.2"),
            (f"{SITE_URL}/terms.html", "yearly", "0.2")]
    for c in sorted({a["category"] for a in articles}):
        urls.append((f"{SITE_URL}/?cat={c}", "daily", "0.6"))
    for a in articles:
        urls.append((f"{SITE_URL}/{a['url']}", "weekly", "0.8"))
    body = "\n".join(
        f"  <url><loc>{html.escape(u)}</loc><changefreq>{f}</changefreq><priority>{p}</priority></url>"
        for u, f, p in urls)
    (ROOT / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}\n</urlset>\n',
        "utf-8")
    # Google News sitemap — stories from the last 2 days (max 1000)
    cutoff = NOW - dt.timedelta(days=2)
    news = []
    for a in articles:
        d = dt.datetime.fromisoformat(a["published"].replace("Z", "+00:00"))
        if d < cutoff:
            continue
        news.append(f"""  <url>
    <loc>{SITE_URL}/{html.escape(a['url'])}</loc>
    <news:news>
      <news:publication><news:name>{SITE_NAME}</news:name><news:language>{'si' if a.get('lang') == 'si' else 'en'}</news:language></news:publication>
      <news:publication_date>{d.isoformat()}</news:publication_date>
      <news:title>{html.escape(a['title'])}</news:title>
    </news:news>
  </url>""")
    (ROOT / "news-sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
        'xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n' + "\n".join(news[:1000]) + "\n</urlset>\n", "utf-8")
    log(f"feed.xml + sitemap.xml + news-sitemap.xml ({len(news)} recent) written")


if __name__ == "__main__":
    build_rss_and_sitemap(build_articles())
    build_videos()
    log("Done ✔")
