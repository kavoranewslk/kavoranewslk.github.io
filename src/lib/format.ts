import type { Lang } from "./types";
import { translate } from "./i18n";

const SI_M = ["ජනවාරි", "පෙබරවාරි", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි", "ජූලි", "අගෝස්තු", "සැප්තැම්බර්", "ඔක්තෝබර්", "නොවැම්බර්", "දෙසැම්බර්"];
const SI_D = ["ඉරිදා", "සඳුදා", "අඟහරුවාදා", "බදාදා", "බ්‍රහස්පතින්දා", "සිකුරාදා", "සෙනසුරාදා"];
export const SL_OFFSET_MS = 330 * 60_000; // Asia/Colombo, UTC+5:30, no DST

/** A Date shifted so its UTC getters return Sri Lanka wall-clock values. */
const slClock = (d: Date) => new Date(d.getTime() + SL_OFFSET_MS);

export interface DateOpts { weekday?: boolean; time?: boolean }

/** Full date in Sri Lanka time, e.g. "2026 දෙසැම්බර් 7, ඉරිදා" / "Sunday, 7 December 2026". */
export function fullDate(lang: Lang, input: Date | string = new Date(), opts: DateOpts = { weekday: true }): string {
  const d = typeof input === "string" ? new Date(input) : input;
  if (isNaN(d.getTime())) return "";
  if (lang === "si") {
    const c = slClock(d);
    let s = `${c.getUTCFullYear()} ${SI_M[c.getUTCMonth()]} ${c.getUTCDate()}`;
    if (opts.weekday) s += `, ${SI_D[c.getUTCDay()]}`;
    if (opts.time) {
      const h = c.getUTCHours();
      s += ` · ${h < 12 ? "පෙ.ව." : "ප.ව."} ${((h + 11) % 12) + 1}:${String(c.getUTCMinutes()).padStart(2, "0")}`;
    }
    return s;
  }
  try {
    return new Intl.DateTimeFormat("en-LK", {
      timeZone: "Asia/Colombo", year: "numeric", month: "long", day: "numeric",
      ...(opts.weekday ? { weekday: "long" } : {}), ...(opts.time ? { hour: "2-digit", minute: "2-digit" } : {}),
    }).format(d);
  } catch {
    return d.toDateString();
  }
}

/** Relative time ("3h ago"); older than a week falls back to a date. */
export function timeAgo(lang: Lang, iso: string, now = Date.now()): string {
  if (!iso) return "";
  const s = (now - new Date(iso).getTime()) / 1000;
  if (s < 60) return translate(lang, "now");
  if (s < 3600) return translate(lang, "m", Math.floor(s / 60));
  if (s < 86400) return translate(lang, "h", Math.floor(s / 3600));
  if (s < 7 * 86400) return translate(lang, "d", Math.floor(s / 86400));
  return fullDate(lang, iso, {});
}

export const ytThumb = (id: string, q: "hqdefault" | "maxresdefault" | "mqdefault" = "hqdefault") => `https://i.ytimg.com/vi/${id}/${q}.jpg`;
export const isYtId = (s: string | null | undefined): s is string => !!s && /^[\w-]{11}$/.test(s);

/** Make an image path usable from any page. */
export const imgSrc = (u: string | null | undefined) => (!u ? "" : /^https?:/.test(u) ? u : `/${u.replace(/^\//, "")}`);
export const absUrl = (u: string, site: string) => (/^https?:/.test(u) ? u : `${site}/${u.replace(/^\//, "")}`);

export const stripHtml = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
export const shorten = (s: string, n = 200) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, "").replace(/[ ,.;:-]+$/, "") + "…");

export const compactNumber = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e4 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : n.toLocaleString("en-US"));
