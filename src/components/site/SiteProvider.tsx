"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { makeT, type Translator } from "@/lib/i18n";
import { fetchLiveArticles, fetchLiveSettings, fetchLiveVideos } from "@/lib/live";
import type { ArticleItem, Lang, PublicSettings, SiteData, VideoItem } from "@/lib/types";
import { SITE } from "@/lib/config";
import { getApp, type KavoraBridge } from "@/lib/app";

type Theme = "light" | "dark";
export type ThemeMode = Theme | "system";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

export type Overlay =
  | { kind: "search" }
  | { kind: "menu" }
  | { kind: "video"; id: string; title: string }
  | { kind: "share"; title: string; url: string }
  | null;

interface SiteState {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Translator;
  theme: Theme;
  toggleTheme: () => void;
  themeMode: ThemeMode;
  setThemeMode: (m: ThemeMode) => void;
  /** Native app bridge (null on the website). */
  app: KavoraBridge | null;
  /** Share a link: native app sheet → Web Share (phones) → Kavora share sheet. */
  share: (title: string, url: string) => Promise<void>;
  articles: ArticleItem[];
  videos: VideoItem[];
  settings: PublicSettings;
  builtAt: string;
  /** Wall-clock time; null during prerender/hydration so server and client HTML match. */
  now: number | null;
  /** Language-filtered, newest-first article pool. */
  pool: (l?: Lang) => ArticleItem[];
  vpool: () => VideoItem[];
  overlay: Overlay;
  open: (o: Overlay) => void;
  toast: (msg: string) => void;
  toastMsg: string | null;
  hasUpdate: boolean;
  applyUpdate: () => void;
  canInstall: boolean;
  install: () => Promise<void>;
  /** Current query (?cat=, ?q=, ?s=) — client only. */
  query: URLSearchParams;
  navigate: (href: string) => void;
}

const Ctx = createContext<SiteState | null>(null);

export function useSite(): SiteState {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSite must be used inside <SiteProvider>");
  return c;
}

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

const signature = (a: ArticleItem[]) => a.map((i) => i.id).join();
const POLL_MS = 3 * 60 * 1000;

export function SiteProvider({ data, children, watchUpdates = false }: { data: SiteData; children: ReactNode; watchUpdates?: boolean }) {
  const [lang, setLangState] = useState<Lang>("si");
  const [theme, setTheme] = useState<Theme>("light");
  const [themeMode, setThemeModeState] = useState<ThemeMode>("system");
  const [app, setApp] = useState<KavoraBridge | null>(null);
  const [articles, setArticles] = useState<ArticleItem[]>(data.articles);
  const [videos, setVideos] = useState<VideoItem[]>(data.videos);
  const [settings, setSettings] = useState<PublicSettings>(data.settings);
  const [now, setNow] = useState<number | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<{ a: ArticleItem[]; v: VideoItem[] } | null>(null);
  const [query, setQuery] = useState<URLSearchParams>(() => new URLSearchParams());
  const installEvt = useRef<BeforeInstallPromptEvent | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const built = useMemo(() => ({ map: new Map(data.articles.map((a) => [a.slug, a])), slugs: new Set(data.builtSlugs) }), [data]);

  /* ---- boot: preferences, query, clock ---- */
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const l = (p.get("lang") || store.get("kn-lang") || "si") as Lang;
    setLangState(l === "en" ? "en" : "si");
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    const saved = store.get("kn-theme");
    setThemeModeState(saved === "dark" || saved === "light" ? saved : "system");
    setApp(getApp());
    setQuery(p);
    setNow(Date.now());
    const clock = setInterval(() => setNow(Date.now()), 60_000);
    const onPop = () => setQuery(new URLSearchParams(location.search));
    addEventListener("popstate", onPop);
    // reveal the page once the client state is in place (see the inline head script)
    requestAnimationFrame(() => document.documentElement.classList.remove("kn-wait"));
    return () => { clearInterval(clock); removeEventListener("popstate", onPop); };
  }, []);

  /* ---- live data from Kavora Studio ---- */
  const loadLive = useCallback(async () => {
    const [a, v, s] = await Promise.all([fetchLiveArticles(built.map, built.slugs), fetchLiveVideos(), fetchLiveSettings()]);
    return { a, v, s };
  }, [built]);

  useEffect(() => {
    let alive = true;
    loadLive().then(({ a, v, s }) => {
      if (!alive) return;
      if (a) setArticles(a);
      if (v) setVideos(v);
      if (s) setSettings(s);
    });
    return () => { alive = false; };
  }, [loadLive]);

  /* ---- poll for newly published stories (home page shows a pill) ---- */
  const articlesRef = useRef(articles);
  articlesRef.current = articles;
  useEffect(() => {
    if (!watchUpdates) return;
    const id = setInterval(async () => {
      if (document.hidden) return;
      const { a, v } = await loadLive();
      if (a && signature(a) !== signature(articlesRef.current)) setPending({ a, v: v || [] });
    }, POLL_MS);
    return () => clearInterval(id);
  }, [watchUpdates, loadLive]);

  const applyUpdate = useCallback(() => {
    if (!pending) return;
    setArticles(pending.a);
    if (pending.v.length) setVideos(pending.v);
    setPending(null);
    scrollTo({ top: 0, behavior: "smooth" });
  }, [pending]);

  /* ---- theme + language ---- */
  const applyTheme = useCallback((next: Theme) => {
    document.documentElement.dataset.theme = next;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? SITE.themeColorDark : SITE.themeColor);
    setTheme(next);
  }, []);
  const toggleTheme = useCallback(() => {
    const next: Theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    store.set("kn-theme", next);
    setThemeModeState(next);
    applyTheme(next);
  }, [applyTheme]);
  const setThemeMode = useCallback((m: ThemeMode) => {
    setThemeModeState(m);
    if (m === "system") {
      try { localStorage.removeItem("kn-theme"); } catch { /* */ }
      applyTheme(matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    } else {
      store.set("kn-theme", m);
      applyTheme(m);
    }
  }, [applyTheme]);
  // follow the OS theme while in "system" mode
  useEffect(() => {
    if (themeMode !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyTheme(mq.matches ? "dark" : "light");
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, [themeMode, applyTheme]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    store.set("kn-lang", l);
    const u = new URL(location.href);
    if (u.searchParams.has("lang")) { u.searchParams.delete("lang"); history.replaceState(history.state, "", u); }
  }, []);

  /* ---- PWA install ---- */
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); installEvt.current = e as BeforeInstallPromptEvent; setCanInstall(true); };
    addEventListener("beforeinstallprompt", on);
    return () => removeEventListener("beforeinstallprompt", on);
  }, []);
  const install = useCallback(async () => {
    const e = installEvt.current;
    if (!e) return;
    await e.prompt();
    await e.userChoice.catch(() => null);
    installEvt.current = null;
    setCanInstall(false);
  }, []);

  /* ---- service worker ---- */
  useEffect(() => {
    if ("serviceWorker" in navigator && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2200);
  }, []);

  /** Same-page navigation for the home route (/?cat=…, /?q=…) without a full reload. */
  const navigate = useCallback((href: string) => {
    const u = new URL(href, location.href);
    if (u.pathname === location.pathname && u.origin === location.origin) {
      history.pushState(history.state, "", u.pathname + u.search + u.hash);
      setQuery(new URLSearchParams(u.search));
      scrollTo({ top: 0 });
    } else {
      location.href = u.href;
    }
  }, []);

  const t = useMemo(() => makeT(lang), [lang]);

  const share = useCallback(async (title: string, url: string) => {
    const abs = new URL(url, location.href).href;
    if (app && (await app.share({ title, url: abs }).catch(() => false))) return;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ title, url: abs }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    setOverlay({ kind: "share", title, url: abs });
  }, [app]);

  const value = useMemo<SiteState>(() => {
    const pool = (l: Lang = lang) => articles.filter((i) => i.lang === l).sort((a, b) => b.published.localeCompare(a.published));
    const vpool = () => { const v = videos.filter((x) => x.lang === lang); return v.length ? v : videos; };
    return {
      lang, setLang, t, theme, toggleTheme, themeMode, setThemeMode, app, share, articles, videos, settings, builtAt: data.builtAt, now, pool, vpool,
      overlay, open: setOverlay, toast, toastMsg, hasUpdate: !!pending, applyUpdate, canInstall, install, query, navigate,
    };
  }, [lang, setLang, t, theme, toggleTheme, themeMode, setThemeMode, app, share, articles, videos, settings, data.builtAt, now, overlay, toast, toastMsg, pending, applyUpdate, canInstall, install, query, navigate]);

  useEffect(() => {
    if (!navigator.onLine) toast(t("offline"));
  }, [toast, t]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
