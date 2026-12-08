/**
 * Bridge to the Kavora News native apps (Android / Windows / Linux).
 * The app injects `window.KavoraApp` before any page script runs (see kavora-news-app/src-tauri/inject.js).
 * On the normal website it is absent and every helper falls back to web behaviour.
 */
import { SUPABASE } from "./config";

export type AppPlatform = "android" | "windows" | "linux" | "macos";
export type NotifyLang = "all" | "si" | "en";

export interface AppPrefs {
  notify: boolean;
  notifyLang: NotifyLang;
  /** OS permission for notifications */
  permission: "granted" | "denied" | "default" | "unsupported";
}

export interface AppNotification {
  id: number;
  title: string;
  body?: string;
  url: string;
  image?: string | null;
  kind?: string;
}

export interface KavoraBridge {
  platform: AppPlatform;
  version: string;
  /** e.g. "share", "notify", "widget", "update", "haptic" */
  features: string[];
  getPrefs(): Promise<AppPrefs>;
  setPrefs(p: Partial<Pick<AppPrefs, "notify" | "notifyLang">>): Promise<AppPrefs>;
  /** Native share sheet. Resolves false when the platform has none (the site then shows its own sheet). */
  share(d: { title: string; text?: string; url: string }): Promise<boolean>;
  testNotification(): void;
  pinWidget?(): Promise<boolean>;
  checkUpdates?(): void;
  haptic?(): void;
  /** Site language — used by the Android widget and notification defaults. */
  setLang?(lang: string): void;
  on(ev: "prefs" | "notification", cb: (d: unknown) => void): () => void;
}

declare global {
  interface Window {
    KavoraApp?: KavoraBridge;
    __kavoraBack?: () => boolean;
  }
}

export const APP_REPO = "kavoranewslk/kavora-news-app";
export const RELEASES_URL = `https://github.com/${APP_REPO}/releases/latest`;
const DL = `https://github.com/${APP_REPO}/releases/latest/download`;

/** Version-less file names that every release also publishes (stable download links). */
export const DOWNLOADS = {
  android: `${DL}/Kavora-News-Android.apk`,
  windowsExe: `${DL}/Kavora-News-Windows-Setup.exe`,
  windowsZip: `${DL}/Kavora-News-Windows-Portable.zip`,
  linuxDeb: `${DL}/Kavora-News-Linux-amd64.deb`,
  linuxRpm: `${DL}/Kavora-News-Linux-x86_64.rpm`,
  linuxAppImage: `${DL}/Kavora-News-Linux-x86_64.AppImage`,
  linuxDebArm: `${DL}/Kavora-News-Linux-arm64.deb`,
  linuxAppImageArm: `${DL}/Kavora-News-Linux-aarch64.AppImage`,
  linuxRpmArm: `${DL}/Kavora-News-Linux-aarch64.rpm`,
} as const;

/** Linux one-command install (adds the signed APT/RPM repo → updates with the system). */
export const LINUX_INSTALL = "curl -fsSL https://kavoranewslk.github.io/kavora-news-app/install.sh | sudo sh";
export const LINUX_REPO_PAGE = "https://kavoranewslk.github.io/kavora-news-app/";

/* ------------------------------------------------------------------ preview mode
 * /?app=preview shows the app UI in a normal browser (for testing and screenshots).
 */
function previewBridge(): KavoraBridge {
  const subs: Record<string, ((d: unknown) => void)[]> = {};
  let prefs: AppPrefs = { notify: false, notifyLang: "all", permission: "default" };
  try { prefs = { ...prefs, ...JSON.parse(sessionStorage.getItem("kn-preview-prefs") || "{}") }; } catch { /* */ }
  const emit = (ev: string, d: unknown) => (subs[ev] || []).forEach((f) => f(d));
  return {
    platform: "android",
    version: "preview",
    features: ["share", "notify", "widget"],
    getPrefs: async () => prefs,
    setPrefs: async (p) => {
      prefs = { ...prefs, ...p, permission: p.notify ? "granted" : prefs.permission };
      try { sessionStorage.setItem("kn-preview-prefs", JSON.stringify(prefs)); } catch { /* */ }
      emit("prefs", prefs);
      return prefs;
    },
    share: async () => false,
    testNotification: () => emit("notification", { id: 0, title: "පරීක්ෂණ දැනුම්දීමක් — Kavora News", url: "/", kind: "manual" }),
    pinWidget: async () => true,
    on: (ev, cb) => { (subs[ev] ||= []).push(cb); return () => { subs[ev] = (subs[ev] || []).filter((f) => f !== cb); }; },
  };
}

let preview: KavoraBridge | null = null;

/** The native bridge, or null on the website / during prerender. */
export function getApp(): KavoraBridge | null {
  if (typeof window === "undefined") return null;
  if (window.KavoraApp) return window.KavoraApp;
  try {
    const q = new URLSearchParams(location.search).get("app");
    if (q === "preview") sessionStorage.setItem("kn-app-preview", "1");
    if (q === "off") sessionStorage.removeItem("kn-app-preview");
    if (sessionStorage.getItem("kn-app-preview") === "1") {
      preview ||= previewBridge();
      document.documentElement.classList.add("kavora-app", "kavora-android");
      return preview;
    }
  } catch { /* */ }
  return null;
}

/** Visitor's device, for the download page. */
export function detectPlatform(): "android" | "ios" | "windows" | "linux" | "mac" | "other" {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Windows/i.test(ua)) return "windows";
  if (/Mac OS X/i.test(ua)) return "mac";
  if (/Linux|X11|CrOS/i.test(ua)) return "linux";
  return "other";
}

/* ------------------------------------------------------------------ anonymous usage ping */
const uuid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (Math.random() * 16) >> (+c / 4)).toString(16));

export async function pingApp(app: KavoraBridge, lang: string) {
  if (app.version === "preview") return;
  try {
    const last = Number(localStorage.getItem("kn-app-ping") || 0);
    if (Date.now() - last < 6 * 3600e3) return;
    let id = localStorage.getItem("kn-device");
    if (!id) { id = uuid(); localStorage.setItem("kn-device", id); }
    const prefs = await app.getPrefs().catch(() => null);
    await fetch(`${SUPABASE.url}/rest/v1/rpc/app_ping`, {
      method: "POST",
      headers: { apikey: SUPABASE.key, "Content-Type": "application/json" },
      body: JSON.stringify({ p_device: id, p_platform: app.platform, p_version: app.version, p_lang: lang, p_notify: !!prefs?.notify }),
    });
    localStorage.setItem("kn-app-ping", String(Date.now()));
  } catch { /* offline */ }
}

/** Force the next ping (e.g. after notification settings change). */
export const resetPing = () => { try { localStorage.removeItem("kn-app-ping"); } catch { /* */ } };
