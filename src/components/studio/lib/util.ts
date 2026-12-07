import { CATEGORIES, SITE } from "@/lib/config";
import type { Article } from "./types";

/** Asia/Colombo is UTC+5:30 all year (no DST). */
export const SL_OFF = 330 * 60000;

/** "Local · දේශීය" labels used in Studio selects. */
export const CATS: Record<string, string> = Object.fromEntries(
  Object.entries(CATEGORIES).map(([k, v]) => [k, `${v.en} · ${v.si}`]),
);
export const catLabel = (c?: string | null) => (c ? (CATS[c] || c).split(" · ")[0] : "—");

/** ISO → value for <input type="datetime-local"> in Sri Lanka time. */
export const toSL = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() + SL_OFF).toISOString().slice(0, 16) : "");
/** datetime-local value (Sri Lanka time) → ISO. */
export const fromSL = (v?: string | null) => (v ? new Date(`${v}:00+05:30`).toISOString() : null);

export function fmt(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(new Date(iso).getTime() + SL_OFF).toISOString();
  return `${d.slice(0, 10)} ${d.slice(11, 16)}`;
}

export function ago(iso?: string | null) {
  if (!iso) return "—";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 0) return "in " + (s > -3600 ? `${Math.ceil(-s / 60)}m` : s > -86400 ? `${Math.ceil(-s / 3600)}h` : `${Math.ceil(-s / 86400)}d`);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return fmt(iso).slice(0, 10);
}

/** YYYY-MM-DD in Sri Lanka, `off` days ago. */
export const slDay = (off = 0) => new Date(Date.now() + SL_OFF - off * 86400000).toISOString().slice(0, 10);

export type PubState = "draft" | "scheduled" | "published";
export const statusOf = (a: Pick<Article, "status" | "published_at">): PubState =>
  a.status === "draft" ? "draft" : a.published_at && new Date(a.published_at) > new Date() ? "scheduled" : "published";

export const slugify = (s: string) =>
  String(s)
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");

/** Sinhala titles slugify to nothing — fall back to a dated slug. */
export function autoSlug(title: string) {
  const s = slugify(title);
  if (s.length >= 6) return s;
  const d = new Date(Date.now() + SL_OFF).toISOString();
  return `news-${d.slice(0, 10).replace(/-/g, "")}-${d.slice(11, 16).replace(":", "")}${s ? "-" + s : ""}`;
}

export function ytId(input?: string | null): string | null {
  const s = String(input || "").trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/);
  return m ? m[1] : null;
}
export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const imgUrl = (u?: string | null) => (!u ? "" : u.startsWith("http") ? u : `/${u.replace(/^\//, "")}`);
export const articleUrl = (a: { slug: string }) => `${SITE.url}/news/${a.slug}.html`;

export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...a: A) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

/** Compact number: 12.3K, 1.2M. */
export function nf(n: unknown, small = 1e4) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  return v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : v >= small ? (v / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : v.toLocaleString("en-US");
}

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export async function copyText(t: string) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch {
    window.prompt("Copy this:", t);
    return false;
  }
}

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e ?? "Unknown error"));
