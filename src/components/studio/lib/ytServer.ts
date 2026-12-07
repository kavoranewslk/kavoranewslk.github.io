/**
 * Client for the `youtube` edge function — the permanent, server-side YouTube connection
 * (encrypted refresh token in Supabase, automation rules, analytics, activity log).
 */
import { SUPABASE } from "@/lib/config";
import { sb } from "./sb";

export const YT_FN = `${SUPABASE.url}/functions/v1/youtube`;

export interface YtStatus {
  ok: boolean;
  error?: string;
  configured: boolean;
  missing: string[];
  client_id: string | null;
  redirect_uri: string;
  scopes: string[];
  connected: boolean;
  connection: null | {
    channel_id: string;
    channel_title: string;
    channel_handle: string | null;
    channel_thumb: string | null;
    scopes: string;
    connected_at: string;
    last_token_at: string | null;
    last_error: string | null;
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function ytFn<T = any>(action: string, body: Record<string, unknown> = {}): Promise<T & { ok: boolean; error?: string }> {
  const {
    data: { session },
  } = await sb().auth.getSession();
  const r = await fetch(YT_FN, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}`, apikey: SUPABASE.key },
    body: JSON.stringify({ action, ...body }),
  });
  const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
  if (!r.ok && !j.error) j.error = `HTTP ${r.status}`;
  if (!r.ok) j.ok = false;
  return j;
}

let cached: { token: string; exp: number } | null = null;
let notConnectedUntil = 0;

/** Access token minted by the server from the stored refresh token, or null if the channel isn't connected server-side. */
export async function serverToken(): Promise<string | null> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  if (notConnectedUntil > Date.now()) return null;
  try {
    const r = await ytFn<{ access_token: string; expires_in: number }>("token");
    if (!r.ok || !r.access_token) {
      notConnectedUntil = Date.now() + 30_000;
      return null;
    }
    cached = { token: r.access_token, exp: Date.now() + r.expires_in * 1000 };
    return cached.token;
  } catch {
    notConnectedUntil = Date.now() + 30_000;
    return null;
  }
}

export function dropServerToken() {
  cached = null;
  notConnectedUntil = 0;
}

/** Start the one-time Google consent that stores a permanent (refreshable) connection. */
export async function connectPermanently() {
  const r = await ytFn<{ url: string }>("connect_url");
  if (!r.ok || !r.url) throw new Error(r.error || "Couldn't start Google connect");
  location.href = r.url;
}
