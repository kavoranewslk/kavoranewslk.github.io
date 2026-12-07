/**
 * Google Identity Services (browser OAuth token flow) + a thin YouTube Data API v3 client.
 * Tokens live in sessionStorage only — closing the tab signs Google out.
 */
import { SITE } from "@/lib/config";
import { dropServerToken, serverToken } from "./ytServer";

export const YT_UPLOAD = "https://www.googleapis.com/auth/youtube.upload";
export const YT_FULL = "https://www.googleapis.com/auth/youtube";

interface Tok {
  access_token: string;
  exp: number;
}
interface TokenResponse {
  access_token: string;
  expires_in: number;
  error?: string;
  error_description?: string;
}
interface GoogleOAuth {
  accounts: {
    oauth2: {
      initTokenClient(cfg: {
        client_id: string;
        scope: string;
        callback: (r: TokenResponse) => void;
        error_callback?: (e: { message?: string; type?: string }) => void;
      }): { requestAccessToken(o?: { prompt?: string }): void };
    };
  };
}
declare global {
  interface Window {
    google?: GoogleOAuth;
  }
}

function tokens(): Record<string, Tok> {
  try {
    return JSON.parse(sessionStorage.getItem("kv-gtok") || "{}");
  } catch {
    return {};
  }
}
function save(t: Record<string, Tok>) {
  try {
    sessionStorage.setItem("kv-gtok", JSON.stringify(t));
  } catch {
    /* private mode */
  }
}
const valid = (c?: Tok) => !!(c && c.exp > Date.now() + 60000);

export function hasToken(scope = YT_FULL) {
  const t = tokens();
  return valid(t[scope]) || valid(t[YT_FULL]);
}
export function dropTokens() {
  save({});
  dropServerToken();
}
export function forgetGoogle() {
  dropTokens();
  try {
    sessionStorage.removeItem("kv-gok");
  } catch {
    /* ignore */
  }
}

let gis: Promise<void> | null = null;
const loadGIS = () =>
  gis ||
  (gis = new Promise<void>((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.onload = () => res();
    s.onerror = () => {
      gis = null;
      rej(new Error("Couldn't load Google sign-in"));
    };
    document.head.append(s);
  }));

export async function googleToken(clientId: string, scope = YT_UPLOAD): Promise<string> {
  const t = tokens();
  const c = valid(t[scope]) ? t[scope] : valid(t[YT_FULL]) ? t[YT_FULL] : null;
  if (c) return c.access_token;
  // permanent server-side connection (Automation tab) — no Google popup needed
  const st = await serverToken();
  if (st) return st;
  await loadGIS();
  return new Promise((res, rej) => {
    const tc = window.google!.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope,
      callback: (r) => {
        if (r.error) return rej(new Error(r.error_description || r.error));
        const all = tokens();
        all[scope] = { access_token: r.access_token, exp: Date.now() + r.expires_in * 1000 };
        save(all);
        sessionStorage.setItem("kv-gok", "1");
        res(r.access_token);
      },
      error_callback: (e) => rej(new Error(e.message || e.type || "Google sign-in cancelled")),
    });
    tc.requestAccessToken({ prompt: sessionStorage.getItem("kv-gok") ? "" : "consent" });
  });
}

export class YtError extends Error {
  status?: number;
  reason?: string;
  raw?: string;
  code?: string;
}

interface YtOpts {
  method?: string;
  body?: BodyInit;
  upload?: boolean;
  headers?: Record<string, string>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function ytApi<T = any>(token: string, path: string, { method = "GET", body, upload = false, headers = {} }: YtOpts = {}): Promise<T> {
  const r = await fetch(`https://www.googleapis.com/${upload ? "upload/" : ""}youtube/v3/${path}`, {
    method,
    body,
    headers: { Authorization: `Bearer ${token}`, ...(typeof body === "string" ? { "Content-Type": "application/json" } : {}), ...headers },
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const reason: string = j.error?.errors?.[0]?.reason || "";
    const msg: string = j.error?.message || `HTTP ${r.status}`;
    const err = new YtError(reason === "accessNotConfigured" || /has not been used|is disabled/i.test(msg) ? "API_DISABLED" : msg.replace(/<[^>]+>/g, ""));
    err.raw = msg;
    err.status = r.status;
    err.reason = reason;
    if (r.status === 401) dropTokens();
    throw err;
  }
  return j as T;
}

/** multipart/related body for watermarks/set. */
export function multipart(meta: unknown, file: Blob) {
  const boundary = "kavora" + Math.random().toString(36).slice(2);
  const pre = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: ${file.type || "image/png"}\r\n\r\n`;
  return { body: new Blob([pre, file, `\r\n--${boundary}--`]), contentType: `multipart/related; boundary=${boundary}` };
}

export const KIT = "/assets/img/brand/youtube";

export const UPLOAD_FOOTER = `━━━━━━━━━━━━━━━━━━
🌐 සම්පූර්ණ පුවත / Full story: ${SITE.url}
🔔 Subscribe: https://www.youtube.com/@kavoranewstv?sub_confirmation=1
📧 පුවතක් තිබේද? ${SITE.email}

#KavoraNews #SriLankaNews #SinhalaNews`;

export const DEFAULT_TAGS = "Kavora News, කවෝරා පුවත්, Sri Lanka news, Sinhala news, ශ්‍රී ලංකා පුවත්, සිංහල පුවත්, lanka news, news sinhala, අද පුවත්";

/** Kavora channel branding kit — used by auto-setup and the channel manager. */
export const YT_KIT = {
  channelId: SITE.youtubeChannelId,
  banner: `${KIT}/kavora-youtube-banner-2560x1440.jpg`,
  bannerPng: `${KIT}/kavora-youtube-banner-2560x1440.png`,
  watermark: `${KIT}/kavora-youtube-watermark-150.png`,
  profile: `${KIT}/kavora-youtube-profile-800.png`,
  profileIcon: `${KIT}/kavora-youtube-profile-icon-800.png`,
  description: `📰 Kavora News — ශ්‍රී ලංකාවේ නවතම පුවත් සිංහලෙන් සහ English වලින්.

දේශීය පුවත්, ලෝක පුවත්, දේශපාලන, ව්‍යාපාර, ක්‍රීඩා, තාක්ෂණ සහ විනෝදාස්වාද පුවත් — නිවැරදිව, ඉක්මනින්, සරලව. පුවත් වීඩියෝ, විශේෂ වාර්තා සහ කෙටි පුවත් (Shorts) දිනපතා ඔබ වෙත.

🔔 Subscribe කරලා 🔔 Bell icon එක ඔබන්න — අලුත්ම පුවත් මුලින්ම ඔබට!

Kavora News is an independent Sri Lankan news channel bringing you the latest local and world news, politics, business, sports and technology — in Sinhala and English. Accurate. Fast. Simple.

🌐 Website: ${SITE.url}
📧 පුවතක් තිබේද? / Got a story? ${SITE.email}

#KavoraNews #SriLankaNews #SinhalaNews #LankaNews`,
  keywords: `"Kavora News" "කවෝරා පුවත්" "Sri Lanka news" "Sinhala news" "ශ්‍රී ලංකා පුවත්" "සිංහල පුවත්" "lanka news" "news sinhala" "breaking news sri lanka" "අද පුවත්" "ප්‍රවෘත්ති" "sri lanka today" "කවෝරා"`,
  playlists: [
    ["📰 දිනපතා පුවත් | Daily News", "දිනපතා ශ්‍රී ලංකාවේ වැදගත්ම පුවත්. Sri Lanka's most important news, every day."],
    ["⚡ උණුසුම් පුවත් | Breaking News", "මේ මොහොතේ සිදුවන ප්‍රධාන සිදුවීම්. Breaking news as it happens."],
    ["🌍 ලෝක පුවත් | World News", "ලොව වටා සිදුවන දේ සිංහලෙන්. World news in Sinhala."],
    ["🏏 ක්‍රීඩා | Sports", "ක්‍රිකට් සහ අනෙකුත් ක්‍රීඩා පුවත්. Cricket and sports news."],
    ["💻 තාක්ෂණ | Tech", "අලුත්ම තාක්ෂණ පුවත් සහ tips. The latest tech news and tips."],
    ["🎙️ විශේෂ වාර්තා | Special Reports", "ගැඹුරින් විග්‍රහ කරන විශේෂ වාර්තා. In-depth special reports."],
  ] as [string, string][],
};

export const API_ENABLE_URL = "https://console.cloud.google.com/apis/library/youtube.googleapis.com?project=770679527086";
export const ANALYTICS_ENABLE_URL = "https://console.cloud.google.com/apis/library/youtubeanalytics.googleapis.com?project=770679527086";
