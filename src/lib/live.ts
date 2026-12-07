/** Browser-side data access for the public website (Supabase REST + public API). */
import { API_BASE, DEFAULT_SOCIAL, SUPABASE } from "./config";
import { ytThumb } from "./format";
import type { ArticleItem, Lang, PublicComment, PublicSettings, VideoItem } from "./types";

const sbGet = async <T,>(query: string): Promise<T> => {
  const r = await fetch(`${SUPABASE.url}/rest/v1/${query}`, { headers: { apikey: SUPABASE.key }, cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as T;
};

interface LiveRow {
  slug: string; title: string; summary: string | null; lang: Lang; category: string; image_url: string | null;
  image_caption: string | null; youtube_id: string | null; author_name: string | null; featured: boolean;
  breaking: boolean; published_at: string; views: number | null;
}

/** Latest published articles straight from Kavora Studio (newer than the last static build). */
export async function fetchLiveArticles(built: Map<string, ArticleItem>, builtSlugs: Set<string>): Promise<ArticleItem[] | null> {
  try {
    const rows = await sbGet<LiveRow[]>(
      "articles?select=slug,title,summary,lang,category,image_url,image_caption,youtube_id,author_name,featured,breaking,published_at,views&order=published_at.desc&limit=400",
    );
    return rows.map((r) => {
      const s = built.get(r.slug);
      return {
        id: `k-${r.slug}`, slug: r.slug, title: r.title, summary: r.summary || "", lang: r.lang, category: r.category,
        image: r.image_url || (r.youtube_id ? ytThumb(r.youtube_id) : ""), image_caption: r.image_caption || "",
        author: r.author_name || "Kavora News", featured: r.featured, breaking: r.breaking, published: r.published_at,
        views: r.views || 0, youtube_id: r.youtube_id || "", read_min: s?.read_min || 0,
        url: builtSlugs.has(r.slug) ? `news/${r.slug}.html` : `read.html?s=${encodeURIComponent(r.slug)}`,
      };
    });
  } catch {
    return null;
  }
}

export const fetchLiveVideos = () =>
  sbGet<VideoItem[]>("videos?select=youtube_id,title,thumbnail,lang,category,featured,published_at&order=published_at.desc&limit=60").catch(() => null);

export async function fetchLiveSettings(): Promise<PublicSettings | null> {
  try {
    const rows = await sbGet<{ key: string; value: Record<string, unknown> }[]>("settings?select=key,value&key=in.(social,site,comments)");
    const s: PublicSettings = { social: { ...DEFAULT_SOCIAL }, email: "kavoranewslkofficial@gmail.com", comments: {} };
    for (const { key, value } of rows) {
      if (key === "social") for (const [k, v] of Object.entries(value || {})) if (v && k in s.social) (s.social as Record<string, string>)[k] = String(v);
      if (key === "site" && value?.email) s.email = String(value.email);
      if (key === "comments") s.comments = value || {};
    }
    return s;
  } catch {
    return null;
  }
}

const popularCache = new Map<Lang, Promise<{ slug: string; views: number }[] | null>>();
export function fetchPopular(lang: Lang) {
  if (!popularCache.has(lang)) {
    popularCache.set(lang, fetch(`${API_BASE}/popular?lang=${lang}&limit=5&days=7`)
      .then((r) => (r.ok ? r.json() : null)).then((j) => (j?.data as { slug: string; views: number }[]) || null).catch(() => null));
  }
  return popularCache.get(lang)!;
}

export interface LiveArticle {
  slug: string; title: string; summary: string; lang: Lang; category: string; image_url: string | null; image_caption: string | null;
  youtube_id: string | null; author_name: string; published_at: string; body_html: string;
}
export const fetchArticle = (slug: string) =>
  fetch(`${API_BASE}/articles/${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : null)).then((j) => (j?.data as LiveArticle) || null).catch(() => null);

export interface CommentsResponse { enabled?: boolean; count: number; data: PublicComment[] }
export const fetchComments = (slug: string) =>
  fetch(`${API_BASE}/comments?slug=${encodeURIComponent(slug)}&t=${Math.floor(Date.now() / 20000)}`)
    .then((r) => (r.ok ? (r.json() as Promise<CommentsResponse>) : null)).catch(() => null);

export async function postComment(body: { slug: string; name: string; body: string; parent_id: string | null; website: string; t: number }) {
  const r = await fetch(`${API_BASE}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return (await r.json()) as { ok: boolean; status?: "approved" | "pending"; error?: string };
}

export function countView(slug: string) {
  try {
    if (!slug || localStorage.getItem(`kn-v-${slug}`)) return;
    localStorage.setItem(`kn-v-${slug}`, "1");
  } catch { return; }
  fetch(`${SUPABASE.url}/rest/v1/rpc/increment_view`, {
    method: "POST", keepalive: true,
    headers: { apikey: SUPABASE.key, "Content-Type": "application/json" }, body: JSON.stringify({ p_slug: slug }),
  }).catch(() => {});
}

/* ---------- Sri Lanka today: weather + exchange rates ---------- */
export const CITIES: [string, number, number][] = [["colombo", 6.93, 79.85], ["kandy", 7.29, 80.63], ["galle", 6.03, 80.22], ["jaffna", 9.66, 80.02]];
export interface Weather { t: number; c: number; hi: number; lo: number; p: number | null }
export interface Rates { lkr: number; r: Record<string, number>; at: number }

async function cached<T>(key: string, ttl: number, fn: () => Promise<T | null>): Promise<T | null> {
  try {
    const c = JSON.parse(localStorage.getItem(key) || "null");
    if (c && Date.now() - c.t < ttl) return c.v as T;
  } catch { /* ignore */ }
  const v = await fn();
  if (v) try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v })); } catch { /* quota */ }
  return v;
}

let lk: Promise<[Weather[] | null, Rates | null]> | null = null;
export function getLankaToday() {
  return (lk ??= Promise.all([
    cached<Weather[]>("kn-wx", 30 * 60e3, () =>
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${CITIES.map((c) => c[1]).join(",")}&longitude=${CITIES.map((c) => c[2]).join(",")}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=Asia%2FColombo`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && (Array.isArray(j) ? j : [j]).map((x: { current: { temperature_2m: number; weather_code: number }; daily: { temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: (number | null)[] } }) => ({
          t: x.current.temperature_2m, c: x.current.weather_code, hi: x.daily.temperature_2m_max[0], lo: x.daily.temperature_2m_min[0], p: x.daily.precipitation_probability_max[0],
        })))
        .catch(() => null)),
    cached<Rates>("kn-fx", 6 * 3600e3, () =>
      fetch("https://open.er-api.com/v6/latest/USD").then((r) => (r.ok ? r.json() : null))
        .then((j) => (j?.result === "success" ? { lkr: j.rates.LKR, r: j.rates, at: j.time_last_update_unix } : null)).catch(() => null)),
  ]));
}

export const WX: Record<number, [string, string, string]> = {
  0: ["☀️", "පැහැදිලි", "Clear"], 1: ["🌤️", "බොහෝ දුරට පැහැදිලි", "Mostly clear"], 2: ["⛅", "වලාකුළු සහිත", "Partly cloudy"], 3: ["☁️", "වලාකුළු", "Cloudy"],
  45: ["🌫️", "මීදුම", "Fog"], 48: ["🌫️", "මීදුම", "Fog"], 51: ["🌦️", "පොද වැසි", "Drizzle"], 53: ["🌦️", "පොද වැසි", "Drizzle"], 55: ["🌧️", "පොද වැසි", "Drizzle"],
  61: ["🌧️", "සුළු වැසි", "Light rain"], 63: ["🌧️", "වැසි", "Rain"], 65: ["🌧️", "තද වැසි", "Heavy rain"], 80: ["🌦️", "වැසි", "Showers"], 81: ["🌧️", "වැසි", "Showers"],
  82: ["⛈️", "තද වැසි", "Heavy showers"], 95: ["⛈️", "ගිගුරුම් සහිත වැසි", "Thunderstorm"], 96: ["⛈️", "ගිගුරුම් සහිත වැසි", "Thunderstorm"], 99: ["⛈️", "ගිගුරුම් සහිත වැසි", "Thunderstorm"],
};
export const wxInfo = (c: number) => WX[c] || WX[Math.floor(c / 10) * 10] || ["🌡️", "", ""];
