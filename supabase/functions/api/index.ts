// Kavora News — Public API
// Base URL: https://vsxrvnhqafnvxsxaovuv.supabase.co/functions/v1/api
//
//   GET  /                      API info
//   GET  /articles              ?lang=si|en &category= &q= &featured=true &limit=20 &offset=0
//   GET  /articles/:slug        one article (markdown + html)
//   GET  /videos                ?lang= &limit=20 &offset=0
//   GET  /categories            ?lang=
//   GET  /settings              public site settings (social links …)
//   POST /youtube-sync          (cron only, header x-cron-secret)
import { createClient } from "npm:@supabase/supabase-js@2";
import { marked } from "npm:marked@12";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";

const db = createClient(SB_URL, ANON, { auth: { persistSession: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};
const json = (data: unknown, status = 200, cache = 60) =>
  new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": status === 200 ? `public, max-age=${cache}` : "no-store" },
  });

const LIST_COLS = "slug,title,summary,lang,category,image_url,image_caption,youtube_id,author_name,featured,breaking,published_at,views";
const SITE = "https://kavoranewslk.github.io";
const absImg = (u: string) => (!u ? "" : u.startsWith("http") ? u : `${SITE}/${u.replace(/^\//, "")}`);
const shape = (a: Record<string, any>) => ({
  ...a,
  image_url: absImg(a.image_url),
  url: `${SITE}/news/${a.slug}.html`,
  youtube_url: a.youtube_id ? `https://www.youtube.com/watch?v=${a.youtube_id}` : null,
});
const int = (v: string | null, d: number, max: number) => Math.min(max, Math.max(0, parseInt(v ?? "") || d));

// ---------- YouTube channel sync (shared with studio function) ----------
async function youtubeSync() {
  const admin = createClient(SB_URL, SERVICE, { auth: { persistSession: false } });
  const { data: row } = await admin.from("settings").select("value").eq("key", "youtube").single();
  const cfg = (row?.value ?? {}) as Record<string, any>;
  const channelId = cfg.channel_id;
  if (!channelId) return { ok: false, error: "YouTube channel ID not set (Studio → Settings)" };
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
  if (!res.ok) return { ok: false, error: `YouTube feed HTTP ${res.status}` };
  const xml = await res.text();
  const pick = (s: string, re: RegExp) => (s.match(re)?.[1] ?? "").trim();
  const unesc = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const entries = xml.split("<entry>").slice(1).map((e) => {
    const id = pick(e, /<yt:videoId>([^<]+)<\/yt:videoId>/);
    return {
      youtube_id: id,
      title: unesc(pick(e, /<title>([^<]*)<\/title>/)),
      description: unesc(pick(e, /<media:description>([\s\S]*?)<\/media:description>/)).slice(0, 2000),
      thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      published_at: pick(e, /<published>([^<]+)<\/published>/),
      lang: cfg.default_lang === "en" ? "en" : "si",
      source: "channel",
    };
  }).filter((v) => /^[\w-]{11}$/.test(v.youtube_id));
  if (!entries.length) return { ok: true, added: 0, found: 0 };
  const { data, error } = await admin.from("videos").upsert(entries, { onConflict: "youtube_id", ignoreDuplicates: true }).select("youtube_id");
  if (error) return { ok: false, error: error.message };
  await admin.from("settings").upsert({ key: "youtube_last_sync", value: { at: new Date().toISOString(), found: entries.length, added: data?.length ?? 0 } });
  return { ok: true, found: entries.length, added: data?.length ?? 0 };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  const path = url.pathname.replace(/^.*\/api/, "").replace(/\/+$/, "") || "/";
  const q = url.searchParams;

  try {
    // ---- cron ----
    if (path === "/youtube-sync" && req.method === "POST") {
      if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ error: "forbidden" }, 403);
      return json(await youtubeSync(), 200, 0);
    }
    if (req.method !== "GET") return json({ error: "method not allowed" }, 405);

    if (path === "/") {
      return json({
        name: "Kavora News API", version: "1.0",
        docs: `${SITE}/studio/api.html`,
        endpoints: ["/articles", "/articles/{slug}", "/videos", "/categories", "/settings"],
      }, 200, 300);
    }

    if (path === "/articles") {
      let qb = db.from("articles").select(LIST_COLS, { count: "exact" }).order("published_at", { ascending: false });
      const lang = q.get("lang"), cat = q.get("category"), s = q.get("q");
      if (lang) qb = qb.eq("lang", lang);
      if (cat) qb = qb.eq("category", cat);
      if (q.get("featured") === "true") qb = qb.eq("featured", true);
      if (s) qb = qb.or(`title.ilike.%${s.replace(/[%,()]/g, " ")}%,summary.ilike.%${s.replace(/[%,()]/g, " ")}%`);
      const limit = int(q.get("limit"), 20, 100), offset = int(q.get("offset"), 0, 100000);
      const { data, error, count } = await qb.range(offset, offset + limit - 1);
      if (error) throw error;
      return json({ count, limit, offset, data: (data ?? []).map(shape) });
    }

    const m = path.match(/^\/articles\/([a-z0-9-]+)$/);
    if (m) {
      const { data, error } = await db.from("articles").select(LIST_COLS + ",body").eq("slug", m[1]).maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "not found" }, 404);
      return json({ data: { ...shape(data), body_html: await marked.parse(data.body ?? "") } });
    }

    if (path === "/videos") {
      let qb = db.from("videos").select("youtube_id,title,description,thumbnail,lang,category,source,featured,published_at", { count: "exact" })
        .order("published_at", { ascending: false });
      if (q.get("lang")) qb = qb.eq("lang", q.get("lang")!);
      const limit = int(q.get("limit"), 20, 100), offset = int(q.get("offset"), 0, 100000);
      const { data, error, count } = await qb.range(offset, offset + limit - 1);
      if (error) throw error;
      return json({ count, data: (data ?? []).map((v) => ({ ...v, url: `https://www.youtube.com/watch?v=${v.youtube_id}`, embed: `https://www.youtube-nocookie.com/embed/${v.youtube_id}` })) });
    }

    if (path === "/categories") {
      let qb = db.from("articles").select("category,lang");
      if (q.get("lang")) qb = qb.eq("lang", q.get("lang")!);
      const { data, error } = await qb;
      if (error) throw error;
      const counts: Record<string, number> = {};
      (data ?? []).forEach((r) => (counts[r.category] = (counts[r.category] ?? 0) + 1));
      return json({ data: Object.entries(counts).map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count) });
    }

    if (path === "/settings") {
      const { data, error } = await db.from("settings").select("key,value").in("key", ["social", "site"]);
      if (error) throw error;
      return json({ data: Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) }, 200, 300);
    }

    return json({ error: "not found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message ?? "server error" }, 500);
  }
});
