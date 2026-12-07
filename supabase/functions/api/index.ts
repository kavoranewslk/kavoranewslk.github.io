// Kavora News — Public API
// Base URL: https://vsxrvnhqafnvxsxaovuv.supabase.co/functions/v1/api
//
//   GET  /                      API info
//   GET  /articles              ?lang=si|en &category= &q= &featured=true &limit=20 &offset=0
//   GET  /articles/:slug        one article (markdown + html)
//   GET  /videos                ?lang= &limit=20 &offset=0
//   GET  /categories            ?lang=
//   GET  /settings              public site settings (social links …)
//   GET  /popular               most-read articles ?lang= &days=7 &limit=5
//   GET  /comments?slug=        approved comments for an article
//   POST /comments              { slug, name, body, parent_id?, website(honeypot), t }
//   POST /youtube-sync          (cron only, header x-cron-secret)
import { createClient } from "npm:@supabase/supabase-js@2";
import { marked } from "npm:marked@12";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";

const db = createClient(SB_URL, ANON, { auth: { persistSession: false } });
const admin = createClient(SB_URL, SERVICE, { auth: { persistSession: false } });

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
const clean = (s: unknown, max: number) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
const COMMENT_COLS = "id,parent_id,name,body,is_staff,created_at";

async function postComment(req: Request) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ ok: false, error: "bad json" }, 400); }
  const { data: cfgRow } = await admin.from("settings").select("value").eq("key", "comments").maybeSingle();
  const cfg = (cfgRow?.value ?? { enabled: true, moderation: "manual" }) as Record<string, unknown>;
  if (cfg.enabled === false) return json({ ok: false, error: "Comments are closed" }, 403);
  if (b.website) return json({ ok: true, status: "pending" }, 200, 0);            // honeypot → silently drop
  const t = Number(b.t || 0);
  if (!t || Date.now() - t < 3000) return json({ ok: false, error: "Please wait a moment and try again" }, 429);
  const slug = String(b.slug ?? ""), name = clean(b.name, 60), body = clean(b.body, 2000);
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return json({ ok: false, error: "bad article" }, 400);
  if (name.length < 2) return json({ ok: false, error: "Name is too short" }, 400);
  if (body.length < 2) return json({ ok: false, error: "Comment is too short" }, 400);
  const { data: art } = await admin.from("articles").select("slug").eq("slug", slug).eq("status", "published").lte("published_at", new Date().toISOString()).maybeSingle();
  if (!art) return json({ ok: false, error: "Article not found" }, 404);
  let parent_id: string | null = null;
  if (b.parent_id) {
    const { data: par } = await admin.from("comments").select("id,article_slug,status").eq("id", String(b.parent_id)).maybeSingle();
    if (!par || par.article_slug !== slug || par.status !== "approved") return json({ ok: false, error: "bad reply" }, 400);
    parent_id = par.id;
  }
  const ip = (req.headers.get("x-forwarded-for") ?? req.headers.get("cf-connecting-ip") ?? "").split(",")[0].trim();
  const ip_hash = await sha(`${ip}|${CRON_SECRET}`);
  const since = new Date(Date.now() - 10 * 60000).toISOString();
  const { count } = await admin.from("comments").select("id", { count: "exact", head: true }).eq("ip_hash", ip_hash).gte("created_at", since);
  if ((count ?? 0) >= 4) return json({ ok: false, error: "Too many comments — try again in a few minutes" }, 429);
  const { count: dup } = await admin.from("comments").select("id", { count: "exact", head: true }).eq("article_slug", slug).eq("body", body);
  if (dup) return json({ ok: false, error: "This comment was already posted" }, 409);
  const links = (body.match(/https?:\/\/|www\./gi) ?? []).length;
  const status = links > 2 ? "spam" : cfg.moderation === "auto" && links === 0 ? "approved" : "pending";
  const { data, error } = await admin.from("comments").insert({ article_slug: slug, parent_id, name, body, status, ip_hash }).select(COMMENT_COLS).single();
  if (error) return json({ ok: false, error: error.message }, 500);
  return json({ ok: true, status: status === "spam" ? "pending" : status, comment: status === "approved" ? data : null }, 200, 0);
}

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
    if (path === "/comments" && req.method === "POST") return await postComment(req);
    if (req.method !== "GET") return json({ error: "method not allowed" }, 405);

    if (path === "/") {
      return json({
        name: "Kavora News API", version: "1.0",
        docs: `${SITE}/studio/api.html`,
        endpoints: ["/articles", "/articles/{slug}", "/videos", "/categories", "/settings", "/popular", "/comments?slug="],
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

    if (path === "/popular") {
      const days = int(q.get("days"), 7, 90), limit = int(q.get("limit"), 5, 20), lang = q.get("lang");
      const since = new Date(Date.now() + 330 * 60000 - days * 86400000).toISOString().slice(0, 10);
      const { data: rows } = await admin.from("article_views_daily").select("slug,views").gte("day", since).limit(5000);
      const tally: Record<string, number> = {};
      (rows ?? []).forEach((r) => (tally[r.slug] = (tally[r.slug] ?? 0) + r.views));
      let qb = db.from("articles").select(LIST_COLS).order("views", { ascending: false }).limit(60);
      if (lang) qb = qb.eq("lang", lang);
      const { data, error } = await qb;
      if (error) throw error;
      const list = (data ?? []).map((a) => ({ ...shape(a), recent_views: tally[a.slug] ?? 0 }))
        .sort((a, b) => b.recent_views - a.recent_views || (b.views ?? 0) - (a.views ?? 0) || +new Date(b.published_at) - +new Date(a.published_at))
        .slice(0, limit);
      return json({ days, data: list }, 200, 300);
    }

    if (path === "/comments") {
      const slug = q.get("slug") ?? "";
      if (!/^[a-z0-9-]{1,120}$/.test(slug)) return json({ error: "slug required" }, 400);
      const { data, error } = await admin.from("comments").select(COMMENT_COLS).eq("article_slug", slug).eq("status", "approved").order("created_at", { ascending: true }).limit(300);
      if (error) throw error;
      const { data: cfg } = await admin.from("settings").select("value").eq("key", "comments").maybeSingle();
      return json({ enabled: (cfg?.value as any)?.enabled !== false, count: data?.length ?? 0, data: data ?? [] }, 200, 20);
    }

    if (path === "/settings") {
      const { data, error } = await db.from("settings").select("key,value").in("key", ["social", "site", "comments"]);
      if (error) throw error;
      return json({ data: Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) }, 200, 300);
    }

    return json({ error: "not found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message ?? "server error" }, 500);
  }
});
