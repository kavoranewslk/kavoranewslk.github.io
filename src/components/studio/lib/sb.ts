import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE } from "@/lib/config";
import { slugify, SL_OFF } from "./util";
import type { FnResult } from "./types";

let client: SupabaseClient | null = null;

/** Browser-only Supabase client (session persisted in localStorage, auto-refreshed). */
export function sb(): SupabaseClient {
  if (!client) {
    client = createClient(SUPABASE.url, SUPABASE.key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}

/** Calls the privileged `studio` edge function with the signed-in user's token. */
export async function fn<T = Record<string, unknown>>(action: string, body: Record<string, unknown> = {}): Promise<FnResult<T>> {
  try {
    const {
      data: { session },
    } = await sb().auth.getSession();
    const r = await fetch(`${SUPABASE.url}/functions/v1/studio`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}`, apikey: SUPABASE.key },
      body: JSON.stringify({ action, ...body }),
    });
    const j = (await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }))) as FnResult<T>;
    if (!r.ok && j.ok !== false) return { ok: false, error: `HTTP ${r.status}` };
    if (!r.ok && !("error" in j && j.error)) return { ok: false, error: `HTTP ${r.status}` };
    return j;
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Network error" };
  }
}

/* ---------- media: auto-resize → WebP, upload to the public bucket ---------- */

async function compress(file: File, max = 1600, q = 0.85): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < 400 * 1024) return file;
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", q));
  return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" }) : file;
}

export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file");
  const f = await compress(file);
  if (f.size > 10 * 1024 * 1024) throw new Error("Image is larger than 10 MB");
  const ext = (f.name.match(/\.(\w+)$/)?.[1] || "jpg").toLowerCase();
  const base = slugify(f.name.replace(/\.\w+$/, "")).slice(0, 40) || "image";
  const d = new Date(Date.now() + SL_OFF).toISOString();
  const path = `uploads/${d.slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 7)}-${base}.${ext}`;
  const { error } = await sb().storage.from(SUPABASE.bucket).upload(path, f, { contentType: f.type, cacheControl: "31536000", upsert: false });
  if (error) throw error;
  return sb().storage.from(SUPABASE.bucket).getPublicUrl(path).data.publicUrl;
}
