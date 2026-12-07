// Kavora News — Studio (staff-only) actions
// POST https://vsxrvnhqafnvxsxaovuv.supabase.co/functions/v1/studio
// Headers: Authorization: Bearer <user access token>
// Body: { "action": "...", ... }
//   rebuild                         → trigger GitHub Pages build (static pages / SEO)
//   youtube_sync                    → import latest videos from the channel
//   resolve_channel { input }       → @handle / URL → channel ID (saves it)
//   oembed { url }                  → YouTube video info (title, thumbnail)
//   stats                           → dashboard numbers
//   build_status                    → latest GitHub Actions run
//   list_users | create_user | delete_user | set_role   (admin only)
import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GH_TOKEN = Deno.env.get("GH_TOKEN") ?? "";
const GH_REPO = Deno.env.get("GH_REPO") ?? "kavoranewslk/kavoranewslk.github.io";

const admin = createClient(SB_URL, SERVICE, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

async function gh(path: string, init: RequestInit = {}) {
  if (!GH_TOKEN) throw new Error("GH_TOKEN secret is not set");
  return fetch(`https://api.github.com/repos/${GH_REPO}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${GH_TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "kavora-studio", ...(init.headers ?? {}) },
  });
}

async function resolveChannel(input: string): Promise<string | null> {
  input = input.trim();
  const direct = input.match(/(UC[\w-]{22})/);
  if (direct) return direct[1];
  let url = input;
  if (input.startsWith("@")) url = `https://www.youtube.com/${input}`;
  else if (!input.startsWith("http")) url = `https://www.youtube.com/@${input.replace(/^@/, "")}`;
  const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en", Cookie: "CONSENT=YES+1; SOCS=CAI" } });
  if (!r.ok) return null;
  const html = await r.text();
  return html.match(/"externalId":"(UC[\w-]{22})"/)?.[1]
    ?? html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/)?.[1]
    ?? html.match(/"channelId":"(UC[\w-]{22})"/)?.[1] ?? null;
}

async function youtubeSync() {
  const { data: row } = await admin.from("settings").select("value").eq("key", "youtube").single();
  const cfg = (row?.value ?? {}) as Record<string, any>;
  if (!cfg.channel_id) return { ok: false, error: "YouTube channel ID not set" };
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${cfg.channel_id}`);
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
  if (!entries.length) return { ok: true, found: 0, added: 0 };
  const { data, error } = await admin.from("videos").upsert(entries, { onConflict: "youtube_id", ignoreDuplicates: true }).select("youtube_id");
  if (error) return { ok: false, error: error.message };
  await admin.from("settings").upsert({ key: "youtube_last_sync", value: { at: new Date().toISOString(), found: entries.length, added: data?.length ?? 0 } });
  return { ok: true, found: entries.length, added: data?.length ?? 0 };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  // ---- auth: must be a logged-in staff member ----
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u, error: uerr } = await admin.auth.getUser(token);
  if (uerr || !u?.user) return json({ error: "not logged in" }, 401);
  const { data: me } = await admin.from("profiles").select("role,display_name").eq("id", u.user.id).maybeSingle();
  if (!me) return json({ error: "not a staff member" }, 403);
  const isAdmin = me.role === "admin";

  let body: Record<string, any> = {};
  try { body = await req.json(); } catch { /* empty */ }

  try {
    switch (body.action) {
      case "rebuild": {
        const r = await gh("/actions/workflows/deploy.yml/dispatches", { method: "POST", body: JSON.stringify({ ref: "main" }) });
        if (r.status !== 204) return json({ ok: false, error: `GitHub ${r.status}: ${await r.text()}` }, 502);
        return json({ ok: true });
      }
      case "build_status": {
        const r = await gh("/actions/runs?per_page=1");
        const run = (await r.json()).workflow_runs?.[0];
        return json({ ok: true, run: run ? { status: run.status, conclusion: run.conclusion, created_at: run.created_at, url: run.html_url, event: run.event } : null });
      }
      case "youtube_sync":
        return json(await youtubeSync());
      case "resolve_channel": {
        const id = await resolveChannel(String(body.input ?? ""));
        if (!id) return json({ ok: false, error: "Channel not found" });
        const { data: row } = await admin.from("settings").select("value").eq("key", "youtube").single();
        await admin.from("settings").upsert({ key: "youtube", value: { ...(row?.value ?? {}), channel: body.input, channel_id: id }, updated_at: new Date().toISOString() });
        return json({ ok: true, channel_id: id });
      }
      case "oembed": {
        const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(String(body.url ?? ""))}`);
        if (!r.ok) return json({ ok: false, error: "Video not found / private" });
        const o = await r.json();
        return json({ ok: true, title: o.title, author: o.author_name, thumbnail: o.thumbnail_url });
      }
      case "stats": {
        const c = async (t: string, f?: (q: any) => any) => {
          let q = admin.from(t).select("*", { count: "exact", head: true });
          if (f) q = f(q);
          return (await q).count ?? 0;
        };
        const now = new Date().toISOString();
        const { data: top } = await admin.from("articles").select("slug,title,views,lang").eq("status", "published").order("views", { ascending: false }).limit(5);
        const { data: v } = await admin.from("articles").select("views");
        return json({
          ok: true,
          published: await c("articles", (q) => q.eq("status", "published").lte("published_at", now)),
          scheduled: await c("articles", (q) => q.eq("status", "published").gt("published_at", now)),
          drafts: await c("articles", (q) => q.eq("status", "draft")),
          videos: await c("videos"),
          views: (v ?? []).reduce((s, r) => s + (r.views ?? 0), 0),
          top: top ?? [],
          me: { role: me.role, name: me.display_name, email: u.user.email },
        });
      }
      // ---------- team (admin only) ----------
      case "list_users": {
        if (!isAdmin) return json({ error: "admin only" }, 403);
        const { data } = await admin.from("profiles").select("id,email,display_name,role,created_at").order("created_at");
        return json({ ok: true, users: data ?? [] });
      }
      case "create_user": {
        if (!isAdmin) return json({ error: "admin only" }, 403);
        const { email, password, role = "writer", display_name = "" } = body;
        if (!email || !password || String(password).length < 8) return json({ ok: false, error: "email + password (min 8) required" });
        if (!["admin", "editor", "writer"].includes(role)) return json({ ok: false, error: "bad role" });
        const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name } });
        if (error) return json({ ok: false, error: error.message });
        await admin.from("profiles").insert({ id: data.user.id, email, display_name: display_name || email.split("@")[0], role });
        return json({ ok: true });
      }
      case "set_role": {
        if (!isAdmin) return json({ error: "admin only" }, 403);
        if (body.id === u.user.id) return json({ ok: false, error: "You can't change your own role" });
        if (!["admin", "editor", "writer"].includes(body.role)) return json({ ok: false, error: "bad role" });
        await admin.from("profiles").update({ role: body.role }).eq("id", body.id);
        return json({ ok: true });
      }
      case "delete_user": {
        if (!isAdmin) return json({ error: "admin only" }, 403);
        if (body.id === u.user.id) return json({ ok: false, error: "You can't delete yourself" });
        const { error } = await admin.auth.admin.deleteUser(body.id);
        return json(error ? { ok: false, error: error.message } : { ok: true });
      }
      default:
        return json({ error: "unknown action" }, 400);
    }
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: (e as Error).message }, 500);
  }
});
