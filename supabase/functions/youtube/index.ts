// Kavora News — YouTube Manager (server-side OAuth + automation)
// Base: https://vsxrvnhqafnvxsxaovuv.supabase.co/functions/v1/youtube
//
//   GET  /oauth/callback?code&state       Google redirects here after "Allow" (public)
//   POST /cron            x-cron-secret    run due automation rules (pg_cron, every 5 min)
//   POST /                Authorization: Bearer <staff user JWT | service-role key>
//        { action: "status" }                         connection + config state
//        { action: "connect_url" }        (admin)     Google consent URL
//        { action: "disconnect" }         (admin)     revoke + forget the refresh token
//        { action: "token" }                          short-lived access token (Studio / scripts)
//        { action: "run_rules", id? }                 run due rules now (or one rule)
//        { action: "analytics", days? }               YouTube Analytics summary
//        { action: "log", entry }                     write an activity-log row
//
// Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, YT_TOKEN_KEY (64 hex), CRON_SECRET, APP_URL
// Refresh tokens are AES-256-GCM encrypted at rest; the table has RLS with no policies.
import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CID = Deno.env.get("GOOGLE_CLIENT_ID") ?? "";
const CSECRET = Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "";
const KEYHEX = Deno.env.get("YT_TOKEN_KEY") ?? "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const APP_URL = (Deno.env.get("APP_URL") ?? "https://kavoranewslk.github.io").replace(/\/$/, "");
const REDIRECT = `${SB_URL}/functions/v1/youtube/oauth/callback`;
const SCOPES = [
  "https://www.googleapis.com/auth/youtube.force-ssl",
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
];

const db = createClient(SB_URL, SERVICE, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const configured = () => !!(CID && CSECRET && /^[0-9a-f]{64}$/i.test(KEYHEX));

/* ---------------- crypto ---------------- */
const enc = new TextEncoder();
const dec = new TextDecoder();
const hex = (h: string) => new Uint8Array(h.match(/../g)!.map((b) => parseInt(b, 16)));
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const ub64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
let aesKey: CryptoKey | null = null;
let hmacKey: CryptoKey | null = null;
async function aes() {
  return aesKey ??= await crypto.subtle.importKey("raw", hex(KEYHEX), "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function hmac() {
  return hmacKey ??= await crypto.subtle.importKey("raw", hex(KEYHEX), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function seal(text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(), enc.encode(text)));
  return `v1.${b64u(iv)}.${b64u(ct)}`;
}
async function open(sealed: string) {
  const [, iv, ct] = sealed.split(".");
  return dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64u(iv) }, await aes(), ub64u(ct)));
}
async function signState(payload: Record<string, unknown>) {
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const sig = b64u(new Uint8Array(await crypto.subtle.sign("HMAC", await hmac(), enc.encode(body))));
  return `${body}.${sig}`;
}
async function readState(state: string): Promise<Record<string, any> | null> {
  const [body, sig] = state.split(".");
  if (!body || !sig) return null;
  const ok = await crypto.subtle.verify("HMAC", await hmac(), ub64u(sig), enc.encode(body));
  if (!ok) return null;
  const p = JSON.parse(dec.decode(ub64u(body)));
  return p.e > Date.now() ? p : null;
}

/* ---------------- Google helpers ---------------- */
class GErr extends Error {
  constructor(msg: string, public status = 500, public reason = "") { super(msg); }
}
async function gfetch(url: string, token: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.body && typeof init.body === "string" ? { "Content-Type": "application/json" } : {}), ...(init.headers ?? {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const reason = j.error?.errors?.[0]?.reason ?? j.error?.status ?? "";
    let msg: string = j.error?.message ?? `HTTP ${r.status}`;
    if (reason === "accessNotConfigured" || /has not been used|is disabled/i.test(msg)) msg = `API_DISABLED: ${msg}`;
    throw new GErr(msg.replace(/<[^>]+>/g, ""), r.status, reason);
  }
  return j;
}
const YT = "https://www.googleapis.com/youtube/v3";

async function getConn() {
  const { data } = await db.from("yt_connection").select("*").eq("id", 1).maybeSingle();
  return data as Record<string, any> | null;
}

async function accessToken(force = false): Promise<{ access_token: string; expires_in: number }> {
  const c = await getConn();
  if (!c) throw new GErr("NOT_CONNECTED: YouTube channel is not connected yet", 409);
  if (!force && c.access_enc && c.access_exp && new Date(c.access_exp).getTime() > Date.now() + 120_000) {
    return { access_token: await open(c.access_enc), expires_in: Math.floor((new Date(c.access_exp).getTime() - Date.now()) / 1000) };
  }
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CID, client_secret: CSECRET, refresh_token: await open(c.refresh_enc), grant_type: "refresh_token" }),
  });
  const t = await r.json();
  if (!r.ok) {
    const msg = t.error === "invalid_grant" ? "RECONNECT: Google access expired or was revoked — reconnect the channel" : `${t.error}: ${t.error_description ?? ""}`;
    await db.from("yt_connection").update({ last_error: msg }).eq("id", 1);
    throw new GErr(msg, 409);
  }
  const exp = new Date(Date.now() + (t.expires_in - 60) * 1000).toISOString();
  await db.from("yt_connection").update({ access_enc: await seal(t.access_token), access_exp: exp, last_token_at: new Date().toISOString(), last_error: null }).eq("id", 1);
  return { access_token: t.access_token, expires_in: t.expires_in - 60 };
}

async function log(actor: string, action: string, video_id: string | null, ok: boolean, details: Record<string, unknown> = {}) {
  await db.from("yt_activity").insert({ actor, action, video_id, ok, details });
}

/* ---------------- automation runner ---------------- */
type Rule = {
  id: string; name: string; video_id: string; action: string; patch: Record<string, any>;
  run_at: string; repeat_minutes: number | null; enabled: boolean; runs: number;
};

async function applyRule(rule: Rule, token: string) {
  const p = rule.patch ?? {};
  const got = await gfetch(`${YT}/videos?part=snippet,status&id=${encodeURIComponent(rule.video_id)}`, token);
  const v = got.items?.[0];
  if (!v) throw new GErr("Video not found on the connected channel", 404);
  if (rule.action === "update") {
    const sn = { ...v.snippet };
    delete sn.thumbnails; delete sn.localized; delete sn.channelTitle; delete sn.publishedAt; delete sn.channelId; delete sn.liveBroadcastContent;
    if (p.title) sn.title = String(p.title).slice(0, 100);
    if (typeof p.description === "string") {
      const mode = p.description_mode ?? "replace";
      sn.description = (mode === "append" ? `${sn.description ?? ""}\n\n${p.description}` : mode === "prepend" ? `${p.description}\n\n${sn.description ?? ""}` : p.description).slice(0, 5000);
    }
    if (Array.isArray(p.tags)) sn.tags = p.tags.map(String).filter(Boolean).slice(0, 60);
    if (p.categoryId) sn.categoryId = String(p.categoryId);
    if (p.defaultLanguage) { sn.defaultLanguage = p.defaultLanguage; sn.defaultAudioLanguage = p.defaultLanguage; }
    await gfetch(`${YT}/videos?part=snippet`, token, { method: "PUT", body: JSON.stringify({ id: v.id, snippet: sn }) });
    return { title: sn.title };
  }
  if (rule.action === "privacy" || rule.action === "publish") {
    const privacy = rule.action === "publish" ? "public" : String(p.privacyStatus ?? "public");
    if (!["public", "private", "unlisted"].includes(privacy)) throw new GErr("Bad privacyStatus", 400);
    const s = v.status ?? {};
    const status: Record<string, unknown> = {
      privacyStatus: privacy, embeddable: s.embeddable ?? true, license: s.license ?? "youtube",
      publicStatsViewable: s.publicStatsViewable ?? true, selfDeclaredMadeForKids: s.madeForKids ?? false,
    };
    if (s.containsSyntheticMedia !== undefined) status.containsSyntheticMedia = s.containsSyntheticMedia;
    await gfetch(`${YT}/videos?part=status`, token, { method: "PUT", body: JSON.stringify({ id: v.id, status }) });
    return { privacy };
  }
  if (rule.action === "thumbnail") {
    if (!p.image_url) throw new GErr("image_url missing", 400);
    const img = await fetch(p.image_url);
    if (!img.ok) throw new GErr(`Image HTTP ${img.status}`, 400);
    const blob = await img.blob();
    await gfetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${v.id}`, token, { method: "POST", body: blob, headers: { "Content-Type": blob.type || "image/jpeg" } });
    return { thumbnail: p.image_url };
  }
  throw new GErr(`Unknown action ${rule.action}`, 400);
}

async function runRules(actor: string, onlyId?: string) {
  let q = db.from("yt_rules").select("*").eq("enabled", true);
  q = onlyId ? q.eq("id", onlyId) : q.lte("run_at", new Date().toISOString());
  const { data: rules } = await q.order("run_at").limit(25);
  if (!rules?.length) return { ok: true, ran: 0, results: [] };
  const { access_token } = await accessToken();
  const results = [];
  for (const r of rules as Rule[]) {
    const now = new Date();
    try {
      const out = await applyRule(r, access_token);
      const next = r.repeat_minutes ? new Date(now.getTime() + r.repeat_minutes * 60_000).toISOString() : r.run_at;
      await db.from("yt_rules").update({ last_run_at: now.toISOString(), last_status: "ok", last_error: null, runs: (r.runs ?? 0) + 1, run_at: next, enabled: !!r.repeat_minutes }).eq("id", r.id);
      await log(actor, `rule:${r.action}`, r.video_id, true, { rule: r.name, ...out });
      results.push({ id: r.id, ok: true });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await db.from("yt_rules").update({ last_run_at: now.toISOString(), last_status: "error", last_error: msg.slice(0, 500), runs: (r.runs ?? 0) + 1 }).eq("id", r.id);
      await log(actor, `rule:${r.action}`, r.video_id, false, { rule: r.name, error: msg });
      results.push({ id: r.id, ok: false, error: msg });
    }
  }
  return { ok: true, ran: results.length, results };
}

/* ---------------- analytics ---------------- */
async function analytics(days: number) {
  const { access_token } = await accessToken();
  const end = new Date(Date.now() + 5.5 * 3600_000);
  const start = new Date(end.getTime() - days * 86400_000);
  const d = (x: Date) => x.toISOString().slice(0, 10);
  const base = `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${d(start)}&endDate=${d(end)}`;
  const [daily, top, ch] = await Promise.all([
    gfetch(`${base}&metrics=views,estimatedMinutesWatched,subscribersGained,subscribersLost,likes&dimensions=day&sort=day`, access_token),
    gfetch(`${base}&metrics=views,estimatedMinutesWatched,averageViewDuration&dimensions=video&sort=-views&maxResults=10`, access_token),
    gfetch(`${YT}/channels?part=statistics,snippet&mine=true`, access_token),
  ]);
  const ids = (top.rows ?? []).map((r: unknown[]) => r[0]).join(",");
  const titles: Record<string, string> = {};
  if (ids) {
    const v = await gfetch(`${YT}/videos?part=snippet&id=${ids}`, access_token);
    for (const it of v.items ?? []) titles[it.id] = it.snippet.title;
  }
  return {
    ok: true, days, start: d(start), end: d(end),
    channel: ch.items?.[0]?.statistics ?? {},
    daily: (daily.rows ?? []).map((r: any[]) => ({ day: r[0], views: r[1], minutes: r[2], subs: r[3] - r[4], likes: r[5] })),
    top: (top.rows ?? []).map((r: any[]) => ({ id: r[0], title: titles[r[0]] ?? r[0], views: r[1], minutes: r[2], avg: r[3] })),
  };
}

/* ---------------- OAuth callback ---------------- */
const back = (q: string) => Response.redirect(`${APP_URL}/studio/?${q}#/channel/automation`, 302);

async function callback(url: URL) {
  if (!configured()) return back("yt_error=" + encodeURIComponent("Server is not configured (Google client secret missing)"));
  const err = url.searchParams.get("error");
  if (err) return back("yt_error=" + encodeURIComponent(err));
  const st = await readState(url.searchParams.get("state") ?? "");
  if (!st) return back("yt_error=" + encodeURIComponent("Link expired — click Connect again"));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: url.searchParams.get("code") ?? "", client_id: CID, client_secret: CSECRET, redirect_uri: REDIRECT, grant_type: "authorization_code" }),
  });
  const t = await r.json();
  if (!r.ok) return back("yt_error=" + encodeURIComponent(`${t.error}: ${t.error_description ?? ""}`));
  if (!t.refresh_token) return back("yt_error=" + encodeURIComponent("Google didn't return a refresh token — remove the app at myaccount.google.com/permissions and connect again"));
  let ch: any = null;
  try {
    ch = (await gfetch(`${YT}/channels?part=snippet&mine=true`, t.access_token)).items?.[0] ?? null;
  } catch (e) {
    return back("yt_error=" + encodeURIComponent(e instanceof Error ? e.message : String(e)));
  }
  if (!ch) return back("yt_error=" + encodeURIComponent("This Google account has no YouTube channel — pick the Kavora News channel"));
  const { data: s } = await db.from("settings").select("value").eq("key", "youtube").maybeSingle();
  const want = (s?.value as any)?.channel_id;
  if (want && want !== ch.id) {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${t.refresh_token}`, { method: "POST" });
    return back("yt_error=" + encodeURIComponent(`Wrong channel (${ch.snippet.title}). Choose @kavoranewstv`));
  }
  await db.from("yt_connection").upsert({
    id: 1, channel_id: ch.id, channel_title: ch.snippet.title, channel_handle: ch.snippet.customUrl ?? null,
    channel_thumb: ch.snippet.thumbnails?.default?.url ?? null, scopes: t.scope ?? SCOPES.join(" "),
    refresh_enc: await seal(t.refresh_token), access_enc: await seal(t.access_token),
    access_exp: new Date(Date.now() + (t.expires_in - 60) * 1000).toISOString(),
    connected_by: st.u ?? null, connected_at: new Date().toISOString(), last_error: null,
  });
  await log(st.m ?? "studio", "connect", null, true, { channel: ch.snippet.title, channel_id: ch.id });
  return back("yt=connected");
}

/** True when the key is any valid service-role / secret key of this project (legacy JWT or sb_secret_). */
async function isServiceKey(k: string) {
  if (!/^(eyJ|sb_secret_)/.test(k)) return false;
  if (k.startsWith("eyJ")) {
    try { if (JSON.parse(atob(k.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role !== "service_role") return false; } catch { return false; }
  }
  const r = await fetch(`${SB_URL}/auth/v1/admin/users?per_page=1`, { headers: { apikey: k, Authorization: `Bearer ${k}` } });
  await r.body?.cancel();
  return r.ok;
}

/* ---------------- router ---------------- */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  const path = url.pathname.replace(/^.*\/youtube/, "") || "/";
  try {
    if (path.startsWith("/oauth/callback")) return await callback(url);

    if (path.startsWith("/cron")) {
      if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ error: "forbidden" }, 403);
      if (!configured() || !(await getConn())) return json({ ok: true, skipped: "not connected" });
      return json(await runRules("automation"));
    }

    if (req.method !== "POST") return json({ error: "POST only" }, 405);
    const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    let actor = "system", isAdmin = false, uid: string | null = null;
    if (bearer && (bearer === SERVICE || await isServiceKey(bearer))) {
      isAdmin = true;
    } else {
      const { data: u, error } = await db.auth.getUser(bearer);
      if (error || !u?.user) return json({ ok: false, error: "not logged in" }, 401);
      const { data: me } = await db.from("profiles").select("role").eq("id", u.user.id).maybeSingle();
      if (!me) return json({ ok: false, error: "not a staff member" }, 403);
      isAdmin = me.role === "admin"; actor = u.user.email ?? u.user.id; uid = u.user.id;
    }
    let body: Record<string, any> = {};
    try { body = await req.json(); } catch { /* empty */ }

    switch (body.action) {
      case "status": {
        const c = await getConn();
        return json({
          ok: true, configured: configured(), client_id: CID || null, redirect_uri: REDIRECT, scopes: SCOPES,
          missing: [!CID && "GOOGLE_CLIENT_ID", !CSECRET && "GOOGLE_CLIENT_SECRET", !/^[0-9a-f]{64}$/i.test(KEYHEX) && "YT_TOKEN_KEY"].filter(Boolean),
          connected: !!c,
          connection: c ? { channel_id: c.channel_id, channel_title: c.channel_title, channel_handle: c.channel_handle, channel_thumb: c.channel_thumb, scopes: c.scopes, connected_at: c.connected_at, last_token_at: c.last_token_at, last_error: c.last_error } : null,
        });
      }
      case "connect_url": {
        if (!isAdmin) return json({ ok: false, error: "admin only" }, 403);
        if (!configured()) return json({ ok: false, error: "NOT_CONFIGURED: add the Google client ID/secret first" }, 409);
        const state = await signState({ u: uid, m: actor, n: crypto.randomUUID(), e: Date.now() + 15 * 60_000 });
        const q = new URLSearchParams({
          client_id: CID, redirect_uri: REDIRECT, response_type: "code", scope: SCOPES.join(" "),
          access_type: "offline", prompt: "consent", include_granted_scopes: "true", state,
          login_hint: String(body.login_hint ?? "kavoranewslkofficial@gmail.com"),
        });
        return json({ ok: true, url: `https://accounts.google.com/o/oauth2/v2/auth?${q}` });
      }
      case "disconnect": {
        if (!isAdmin) return json({ ok: false, error: "admin only" }, 403);
        const c = await getConn();
        if (c) {
          try { await fetch(`https://oauth2.googleapis.com/revoke?token=${await open(c.refresh_enc)}`, { method: "POST" }); } catch { /* ignore */ }
          await db.from("yt_connection").delete().eq("id", 1);
          await log(actor, "disconnect", null, true, { channel: c.channel_title });
        }
        return json({ ok: true });
      }
      case "token":
        return json({ ok: true, ...(await accessToken(!!body.force)) });
      case "run_rules":
        return json(await runRules(actor, body.id ? String(body.id) : undefined));
      case "analytics":
        return json(await analytics(Math.min(365, Math.max(7, Number(body.days) || 28))));
      case "log": {
        const e = body.entry ?? {};
        await log(actor, String(e.action ?? "studio").slice(0, 60), e.video_id ? String(e.video_id).slice(0, 20) : null, e.ok !== false, typeof e.details === "object" ? e.details : {});
        return json({ ok: true });
      }
      default:
        return json({ ok: false, error: "unknown action" }, 400);
    }
  } catch (e) {
    const status = e instanceof GErr ? e.status : 500;
    return json({ ok: false, error: e instanceof Error ? e.message : String(e) }, status >= 400 && status < 600 ? status : 500);
  }
});
