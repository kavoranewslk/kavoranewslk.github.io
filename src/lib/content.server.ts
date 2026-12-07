/**
 * Build-time content loader (runs only during `next build`).
 *
 * Sources:
 *   1. Kavora Studio — published rows in Supabase
 *   2. Markdown files in /content/articles/*.md (optional, still supported)
 *
 * Articles with a future date are skipped until then; the GitHub Action
 * rebuilds hourly, so scheduled stories go live automatically.
 */
import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { Marked } from "marked";
import { DEFAULT_SOCIAL, SUPABASE } from "./config";
import { shorten, stripHtml, ytThumb, isYtId } from "./format";
import type { ArticleFull, ArticleItem, Lang, PublicSettings, SiteData, VideoItem } from "./types";

const SB_URL = process.env.SUPABASE_URL || SUPABASE.url;
const SB_KEY = process.env.SUPABASE_KEY || SUPABASE.key;
const NOW = new Date();

const marked = new Marked({ gfm: true, breaks: false });

const BUILD_KEY = process.env.GITHUB_RUN_ID ? `${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT || 1}` : String(Date.now());

async function sbGet<T>(query: string): Promise<T> {
  const r = await fetch(`${SB_URL}/rest/v1/${query}`, {
    // Unique per build: keeps Next's persisted fetch cache (.next/cache) from serving stale rows.
    headers: { apikey: SB_KEY, Accept: "application/json", "User-Agent": "kavora-build", "X-Kavora-Build": BUILD_KEY },
  });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
  return (await r.json()) as T;
}

interface Source {
  slug: string; title: string; lang: Lang; category: string; date: string; author: string;
  image: string; image_caption: string; summary: string; featured: boolean; breaking: boolean;
  youtube_id: string; body: string; draft?: boolean; views: number;
}

interface StudioRow {
  slug: string; title: string; lang: Lang; category: string; published_at: string; author_name: string | null;
  image_url: string | null; image_caption: string | null; summary: string | null; featured: boolean | null;
  breaking: boolean | null; youtube_id: string | null; body: string | null; views: number | null;
}

async function studioArticles(): Promise<Source[]> {
  try {
    const rows = await sbGet<StudioRow[]>("articles?select=*&order=published_at.desc&limit=5000");
    console.log(`  Studio → ${rows.length} published article(s)`);
    return rows.map((r) => ({
      slug: r.slug, title: r.title, lang: r.lang, category: r.category || "local", date: r.published_at,
      author: r.author_name || "Kavora News", image: r.image_url || "", image_caption: r.image_caption || "",
      summary: r.summary || "", featured: !!r.featured, breaking: !!r.breaking, youtube_id: r.youtube_id || "",
      body: r.body || "", views: r.views || 0,
    }));
  } catch (e) {
    // Fail the build instead of publishing an empty site — the last good deploy stays live.
    console.error("  ✖ Studio (Supabase) unreachable:", e);
    if (process.env.ALLOW_OFFLINE === "1") return [];
    throw e;
  }
}

function parseFrontMatter(text: string): { meta: Record<string, string | boolean>; body: string } {
  const meta: Record<string, string | boolean> = {};
  const t = text.trimStart();
  if (!t.startsWith("---")) return { meta, body: text };
  const [, fm, ...rest] = t.split("---");
  for (const raw of fm.trim().split("\n")) {
    const line = /^\s*(title|summary|image_caption)\b/.test(raw) ? raw : raw.split(" #")[0];
    const i = line.indexOf(":");
    if (i < 0 || line.trim().startsWith("#")) continue;
    let v: string | boolean = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    if (v === "true" || v === "false") v = v === "true";
    meta[line.slice(0, i).trim()] = v;
  }
  return { meta, body: rest.join("---").trim() };
}

const slugify = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/[\s_]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "article";

async function markdownArticles(): Promise<Source[]> {
  const dir = path.join(process.cwd(), "content/articles");
  const files = await fs.readdir(dir).catch(() => [] as string[]);
  const out: Source[] = [];
  for (const f of files.sort()) {
    if (!f.endsWith(".md") || f.startsWith("_")) continue;
    const { meta, body } = parseFrontMatter(await fs.readFile(path.join(dir, f), "utf8"));
    const s = (k: string, d = "") => (typeof meta[k] === "string" ? (meta[k] as string) : d);
    out.push({
      slug: s("slug") || slugify(f.replace(/\.md$/, "").replace(/^\d{4}-\d{2}-\d{2}-/, "")),
      title: s("title", f), lang: (s("lang", "si") as Lang), category: s("category", "local"),
      date: s("date"), author: s("author", "Kavora News"), image: s("image"), image_caption: s("image_caption"),
      summary: s("summary"), featured: meta.featured === true, breaking: meta.breaking === true,
      youtube_id: s("youtube_id"), body, draft: meta.draft === true, views: 0,
    });
  }
  return out;
}

const parseDate = (v: string) => {
  if (!v) return NOW;
  let s = v.trim().replace(" ", "T");
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += "T00:00:00";
  if (!/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) s += "+05:30"; // naive dates are Sri Lanka time
  const d = new Date(s);
  return isNaN(d.getTime()) ? NOW : d;
};

let cache: Promise<ArticleFull[]> | null = null;

/** All published articles, newest first, with rendered HTML bodies. */
export function getArticles(): Promise<ArticleFull[]> {
  return (cache ??= (async () => {
    const studio = await studioArticles();
    const seen = new Set(studio.map((a) => a.slug));
    const sources = [...studio, ...(await markdownArticles()).filter((a) => !seen.has(a.slug))];
    const out: ArticleFull[] = [];
    let scheduled = 0;
    for (const a of sources) {
      if (a.draft) continue;
      const d = parseDate(a.date);
      if (d > NOW) { scheduled++; continue; }
      const html = await marked.parse(a.body);
      const words = stripHtml(html).split(/\s+/).filter(Boolean).length;
      const yt = isYtId(a.youtube_id) ? a.youtube_id : "";
      out.push({
        id: `k-${a.slug}`, slug: a.slug, title: a.title, summary: a.summary || shorten(stripHtml(html)),
        lang: a.lang === "en" ? "en" : "si", category: a.category, image: a.image || (yt ? ytThumb(yt) : ""),
        image_caption: a.image_caption, author: a.author, featured: a.featured, breaking: a.breaking,
        published: d.toISOString().replace(/\.\d{3}Z$/, "Z"), views: a.views, youtube_id: yt,
        read_min: Math.max(1, Math.round(words / 200)), url: `news/${a.slug}.html`, body_html: html,
      });
    }
    out.sort((x, y) => y.published.localeCompare(x.published));
    console.log(`  articles → ${out.length} published, ${scheduled} scheduled`);
    await dump("kavora-articles.json", { items: out.map(toItem) });
    return out;
  })());
}

export async function getArticle(slug: string) {
  return (await getArticles()).find((a) => a.slug === slug) ?? null;
}

export const toItem = ({ body_html: _b, ...item }: ArticleFull): ArticleItem => item;

let vcache: Promise<VideoItem[]> | null = null;
export function getVideos(): Promise<VideoItem[]> {
  return (vcache ??= sbGet<VideoItem[]>(
    "videos?select=youtube_id,title,description,thumbnail,lang,category,source,featured,published_at&order=published_at.desc&limit=60",
  ).catch((e) => { console.warn("  ⚠ videos unavailable:", e); return [] as VideoItem[]; })
    .then(async (v) => { await dump("kavora-videos.json", { items: v }); return v; }));
}

/** Hand data to scripts/postbuild.mjs (feeds, sitemaps, JSON API files). */
async function dump(name: string, data: unknown) {
  if (process.env.NEXT_PHASE !== "phase-production-build" && process.env.NODE_ENV !== "production") return;
  await fs.mkdir(path.join(process.cwd(), ".next"), { recursive: true });
  await fs.writeFile(path.join(process.cwd(), ".next", name), JSON.stringify(data));
}

let scache: Promise<PublicSettings> | null = null;
export function getSettings(): Promise<PublicSettings> {
  return (scache ??= (async () => {
    const base: PublicSettings = { social: { ...DEFAULT_SOCIAL }, email: "kavoranewslkofficial@gmail.com", comments: {} };
    try {
      const rows = await sbGet<{ key: string; value: Record<string, unknown> }[]>("settings?select=key,value&key=in.(social,site,comments)");
      for (const { key, value } of rows) {
        if (key === "social" && value) for (const [k, v] of Object.entries(value)) if (v && k in base.social) (base.social as Record<string, string>)[k] = String(v);
        if (key === "site" && value?.email) base.email = String(value.email);
        if (key === "comments") base.comments = value || {};
      }
    } catch (e) { console.warn("  ⚠ settings unavailable:", e); }
    return base;
  })());
}

/** The compact data set embedded in every page (keeps HTML small). */
export async function getSiteData(): Promise<SiteData> {
  const [arts, videos, settings] = await Promise.all([getArticles(), getVideos(), getSettings()]);
  return {
    articles: arts.slice(0, 120).map((a) => ({ ...toItem(a), summary: shorten(a.summary, 220) })),
    videos: videos.slice(0, 24).map((v) => ({ ...v, description: undefined })),
    settings,
    builtSlugs: arts.map((a) => a.slug),
    builtAt: NOW.toISOString(),
  };
}
