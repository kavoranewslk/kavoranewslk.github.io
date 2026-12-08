// Kavora News — reader accounts (own CAPTCHA, no third parties)
// Base URL: https://vsxrvnhqafnvxsxaovuv.supabase.co/functions/v1/account
//
//   POST {action:"challenge"}                                   → proof-of-work puzzle (HMAC-signed, 5 min)
//   POST {action:"signup", email, password, captcha, website}   → creates the account, returns a session
//   POST {action:"delete", confirm:"DELETE"}  (Bearer user JWT) → permanently deletes the caller's account
//   POST {action:"reset_request", email, captcha}               → emails an 8-digit code (if SMTP is configured)
//   POST {action:"reset_confirm", email, code, password}        → sets the new password, returns a session
//
// CAPTCHA: the client must find `nonce` so that SHA-256(salt + nonce) starts with `difficulty` zero bits.
// Costs a phone ~1 s, makes mass sign-ups expensive. Each solved puzzle works once (captcha_used),
// and every IP is rate-limited (signup_attempts). Public GoTrue sign-up is disabled, so this is the only door.
import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SECRET = Deno.env.get("CAPTCHA_SECRET") ?? "";
const OWNER = "kavoranewslkofficial@gmail.com";
const SMTP_USER = Deno.env.get("SMTP_USER") ?? "";
const SMTP_PASS = Deno.env.get("SMTP_PASS") ?? "";

const admin = createClient(SB_URL, SERVICE, { auth: { persistSession: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const fail = (code: string, status = 400) => json({ ok: false, error: code }, status);

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function sha256(s: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}
async function hmac(s: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(s)));
}
function zeroBits(b: Uint8Array) {
  let n = 0;
  for (const x of b) {
    if (x === 0) { n += 8; continue; }
    return n + Math.clz32(x) - 24;
  }
  return n;
}
function safeEq(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function ipHash(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? req.headers.get("cf-connecting-ip") ?? "").split(",")[0].trim();
  return hex((await sha256(`${ip}|${SECRET}`)).buffer).slice(0, 32);
}
async function attempts(ip: string, prefix: string, minutes: number) {
  const since = new Date(Date.now() - minutes * 60000).toISOString();
  const { count } = await admin.from("signup_attempts").select("id", { count: "exact", head: true }).eq("ip_hash", prefix + ip).gte("created_at", since);
  return count ?? 0;
}
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

async function challenge(req: Request) {
  const ip = await ipHash(req);
  const recent = await attempts(ip, "", 60);
  const difficulty = 18 + Math.min(4, Math.floor(recent / 3) * 2); // gets harder for busy IPs
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const expires = Date.now() + 5 * 60000;
  const sig = await hmac(`${salt}.${difficulty}.${expires}`);
  return json({ ok: true, salt, difficulty, expires, sig });
}

async function checkCaptcha(c: Record<string, unknown> | undefined): Promise<string | null> {
  if (!c || !SECRET) return "captcha_required";
  const salt = String(c.salt ?? ""), difficulty = Number(c.difficulty), expires = Number(c.expires), sig = String(c.sig ?? ""), nonce = String(c.nonce ?? "");
  if (!/^[0-9a-f]{32}$/.test(salt) || !/^[0-9]{1,12}$/.test(nonce) || !(difficulty >= 18 && difficulty <= 26)) return "captcha_invalid";
  if (!safeEq(sig, await hmac(`${salt}.${difficulty}.${expires}`))) return "captcha_invalid";
  if (Date.now() > expires) return "captcha_expired";
  if (zeroBits(await sha256(salt + nonce)) < difficulty) return "captcha_invalid";
  const { error } = await admin.from("captcha_used").insert({ sig });
  if (error) return "captcha_used";
  return null;
}

async function passwordSession(email: string, password: string) {
  const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return r.ok ? await r.json() : null;
}

async function signup(req: Request, b: Record<string, unknown>) {
  if (b.website) return json({ ok: true }); // honeypot
  const ip = await ipHash(req);
  if ((await attempts(ip, "", 60)) >= 5 || (await attempts(ip, "", 1440)) >= 20) return fail("rate_limited", 429);
  const cap = await checkCaptcha(b.captcha as Record<string, unknown>);
  await admin.from("signup_attempts").insert({ ip_hash: ip, ok: cap === null });
  if (cap) return fail(cap, 400);
  const email = String(b.email ?? "").trim().toLowerCase();
  const password = String(b.password ?? "");
  if (!EMAIL_RE.test(email) || email.length > 254) return fail("email_invalid");
  if (password.length < 8 || password.length > 72) return fail("weak_password");
  if (/^(.)\1+$/.test(password) || ["password", "12345678", "123456789", "qwertyui"].includes(password.toLowerCase())) return fail("weak_password");
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { source: "app", lang: String(b.lang ?? "si").slice(0, 2) } });
  if (error) {
    const m = (error.message ?? "").toLowerCase();
    if (m.includes("already") || (error as { code?: string }).code === "email_exists") return fail("user_already_exists", 409);
    return fail("signup_failed", 500);
  }
  const session = await passwordSession(email, password);
  if (!session) return fail("signup_failed", 500);
  return json({ ok: true, session });
}

async function userFrom(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error ? null : data.user;
}

async function deleteAccount(req: Request, b: Record<string, unknown>) {
  const u = await userFrom(req);
  if (!u) return fail("not_signed_in", 401);
  if (b.confirm !== "DELETE") return fail("confirm_required");
  if ((u.email ?? "").toLowerCase() === OWNER) return fail("owner_protected", 403);
  const { data: staff } = await admin.from("profiles").select("id").eq("id", u.id).maybeSingle();
  if (staff) return fail("staff_protected", 403); // staff accounts are managed in Studio
  const { error } = await admin.auth.admin.deleteUser(u.id);
  if (error) return fail("delete_failed", 500);
  return json({ ok: true });
}

// ---- password reset (needs SMTP_USER / SMTP_PASS secrets, e.g. a Gmail app password)
async function sendMail(to: string, subject: string, text: string, html: string) {
  const nodemailer = (await import("npm:nodemailer@6")).default;
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: SMTP_USER, pass: SMTP_PASS } });
  await t.sendMail({ from: `"Kavora News" <${SMTP_USER}>`, to, subject, text, html });
}

async function resetRequest(req: Request, b: Record<string, unknown>) {
  if (!SMTP_USER || !SMTP_PASS) return fail("email_unavailable", 503);
  const ip = await ipHash(req);
  if ((await attempts(ip, "r:", 60)) >= 5) return fail("rate_limited", 429);
  const cap = await checkCaptcha(b.captcha as Record<string, unknown>);
  await admin.from("signup_attempts").insert({ ip_hash: "r:" + ip, ok: cap === null });
  if (cap) return fail(cap, 400);
  const email = String(b.email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return fail("email_invalid");
  const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
  const code = data?.properties?.email_otp;
  if (!error && code) {
    const si = String(b.lang ?? "si") !== "en";
    const subject = si ? `Kavora News මුරපද කේතය: ${code}` : `Your Kavora News reset code: ${code}`;
    const text = si
      ? `ඔබේ Kavora News මුරපදය යළි සැකසීමේ කේතය: ${code}\nමෙය විනාඩි 60ක් වලංගුයි. ඔබ මෙය ඉල්ලුවේ නැත්නම් නොසලකා හරින්න.`
      : `Your Kavora News password reset code is: ${code}\nIt expires in 60 minutes. If you didn't ask for this, ignore this email.`;
    const html = `<div style="font-family:sans-serif;max-width:480px"><h2 style="color:#C8102E">Kavora News</h2><p>${text.split("\n")[0].replace(code, "")}</p><p style="font-size:32px;letter-spacing:6px;font-weight:800">${code}</p><p style="color:#666">${text.split("\n")[1]}</p></div>`;
    try { await sendMail(email, subject, text, html); } catch (_) { return fail("email_failed", 502); }
  }
  return json({ ok: true }); // same answer whether or not the account exists
}

async function resetConfirm(req: Request, b: Record<string, unknown>) {
  const ip = await ipHash(req);
  if ((await attempts(ip, "c:", 15)) >= 10) return fail("rate_limited", 429);
  await admin.from("signup_attempts").insert({ ip_hash: "c:" + ip });
  const email = String(b.email ?? "").trim().toLowerCase();
  const code = String(b.code ?? "").replace(/\s/g, "");
  const password = String(b.password ?? "");
  if (!EMAIL_RE.test(email) || !/^[0-9]{6,10}$/.test(code)) return fail("code_invalid");
  if (password.length < 8 || password.length > 72) return fail("weak_password");
  const r = await fetch(`${SB_URL}/auth/v1/verify`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "recovery", email, token: code }),
  });
  if (!r.ok) return fail("code_invalid");
  const s = await r.json();
  const uid = s?.user?.id;
  if (!uid) return fail("code_invalid");
  const { error } = await admin.auth.admin.updateUserById(uid, { password });
  if (error) return fail("reset_failed", 500);
  const session = await passwordSession(email, password);
  return json({ ok: true, session });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ ok: true, service: "kavora-account", actions: ["challenge", "signup", "delete", "reset_request", "reset_confirm"] });
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return fail("bad_json"); }
  try {
    switch (b.action) {
      case "challenge": return await challenge(req);
      case "signup": return await signup(req, b);
      case "delete": return await deleteAccount(req, b);
      case "reset_request": return await resetRequest(req, b);
      case "reset_confirm": return await resetConfirm(req, b);
      default: return fail("unknown_action");
    }
  } catch (e) {
    console.error(e);
    return fail("server_error", 500);
  }
});
