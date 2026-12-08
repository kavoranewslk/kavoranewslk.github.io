"use client";

/**
 * Native-app chrome, shown only inside the Kavora News apps (window.KavoraApp):
 * bottom tab bar (phones) / side rail (desktop), pull-to-refresh, in-app breaking-news banner,
 * offline bar, first-run welcome. On the normal website it renders the Android "get the app" banner instead.
 */
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { detectPlatform, pingApp, resetPing, type AppNotification, type AppPrefs } from "@/lib/app";
import { LOGO } from "@/lib/config";
import type { Lang } from "@/lib/types";
import type { PageKind } from "./Header";
import { useSite } from "./SiteProvider";
import { A } from "./ui";

const TXT = {
  si: {
    breakingNow: "නවතම පුවත", read: "කියවන්න", offline: "අන්තර්ජාලය නැත", offlineLink: "සුරැකි පුවත් කියවන්න →",
    welcome: "Kavora News වෙත සාදරයෙන් පිළිගනිමු!", welcomeText: "ශ්‍රී ලංකාවේ නවතම පුවත් — වේගවත්ව, නිවැරදිව, ඔබේ භාෂාවෙන්.",
    chooseLang: "ඔබේ භාෂාව", notifyTitle: "නවතම පුවත් දැනුම්දීම්", notifyText: "වැදගත් පුවතක් පළ වූ විගස දැනුම් දෙන්නම්.",
    start: "ආරම්භ කරන්න", promo: "Kavora News Android app එක", promoText: "දැනුම්දීම් · Widget · Offline කියවීම — නොමිලේ", get: "ලබාගන්න",
  },
  en: {
    breakingNow: "Breaking news", read: "Read", offline: "You're offline", offlineLink: "Read saved stories →",
    welcome: "Welcome to Kavora News!", welcomeText: "Sri Lanka's latest news — fast, accurate, in your language.",
    chooseLang: "Your language", notifyTitle: "Breaking news alerts", notifyText: "We'll let you know the moment big news breaks.",
    start: "Get started", promo: "Kavora News Android app", promoText: "Alerts · Widget · Offline reading — free", get: "Get it",
  },
} as const;
export const useTxt = (lang: Lang) => TXT[lang];

export function AppShell({ page }: { page: PageKind }) {
  const { app } = useSite();
  if (!app) return <WebPromo page={page} />;
  return (
    <>
      <AppNav page={page} />
      <AppEffects />
      <NotificationBanner />
      <OfflineBar />
      {app.platform === "android" || matchMedia("(pointer: coarse)").matches ? <PullToRefresh /> : null}
      {page !== "settings" ? <Welcome /> : null}
    </>
  );
}

/* ------------------------------------------------------------------ tab bar / rail */

function AppNav({ page }: { page: PageKind }) {
  const { t, open, query, overlay, app } = useSite();
  const cat = query.get("cat");
  const active =
    overlay?.kind === "search" ? "search"
    : page === "saved" ? "saved"
    : page === "settings" ? "settings"
    : page === "home" && cat === "videos" ? "videos"
    : page === "home" && !cat && !query.get("q") ? "home"
    : "";
  const tap = () => app?.haptic?.();
  const homeClick = (e: React.MouseEvent) => {
    tap();
    if (active === "home") { e.preventDefault(); scrollTo({ top: 0, behavior: "smooth" }); }
  };
  return (
    <nav className="app-nav" aria-label="App navigation">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <A className="an-logo" href="/" aria-label="Kavora News"><img src={LOGO.icon} alt="" width={38} height={38} /></A>
      <A href="/" className={active === "home" ? "on" : ""} onClick={homeClick}>
        <span className="an-ic">{active === "home" ? <Icon.homeFill /> : <Icon.home />}</span><span className="an-l">{t("home")}</span>
      </A>
      <A href="/?cat=videos" className={active === "videos" ? "on" : ""} onClick={tap}>
        <span className="an-ic"><Icon.play /></span><span className="an-l">{t("videos")}</span>
      </A>
      <button className={active === "search" ? "on" : ""} onClick={() => { tap(); open({ kind: "search" }); }}>
        <span className="an-ic"><Icon.search /></span><span className="an-l">{t("searchBtn")}</span>
      </button>
      <a href="/saved.html" className={active === "saved" ? "on" : ""} onClick={tap}>
        <span className="an-ic">{active === "saved" ? <Icon.bookmarkFill /> : <Icon.bookmark />}</span><span className="an-l">{t("saved")}</span>
      </a>
      <a href="/settings.html" className={`an-set ${active === "settings" ? "on" : ""}`} onClick={tap}>
        <span className="an-ic"><Icon.settings /></span><span className="an-l">{t("settings")}</span>
      </a>
    </nav>
  );
}

/* ------------------------------------------------------------------ effects: ping, back button */

function AppEffects() {
  const { app, lang, overlay, open } = useSite();
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;

  useEffect(() => {
    if (!app) return;
    document.documentElement.classList.add("kavora-app", `kavora-${app.platform}`);
    pingApp(app, lang);
    app.setLang?.(lang);
    const off = app.on("prefs", () => { resetPing(); pingApp(app, lang); });
    // Android back button: close an open layer first (the app asks before going back in history)
    window.__kavoraBack = () => {
      if (overlayRef.current) { open(null); return true; }
      return false;
    };
    return () => { off(); window.__kavoraBack = undefined; };
  }, [app, lang, open]);
  return null;
}

/* ------------------------------------------------------------------ in-app breaking news banner */

function NotificationBanner() {
  const { app, lang } = useSite();
  const L = useTxt(lang);
  const [n, setN] = useState<AppNotification | null>(null);
  const [show, setShow] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!app) return;
    return app.on("notification", (d) => {
      setN(d as AppNotification);
      setShow(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setShow(false), 12000);
    });
  }, [app]);
  if (!n) return null;
  return (
    <div className={`app-banner${show ? " show" : ""}`} role="alert">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/img/icon-192.png" alt="" width={40} height={40} />
      <a className="ab-txt" href={n.url} onClick={() => setShow(false)}>
        <small><i />{L.breakingNow}</small>
        <b>{n.title}</b>
      </a>
      <a className="ab-go" href={n.url} onClick={() => setShow(false)}>{L.read}</a>
      <button className="ab-x" aria-label="Close" onClick={() => setShow(false)}><Icon.close /></button>
    </div>
  );
}

/* ------------------------------------------------------------------ offline bar */

function OfflineBar() {
  const { lang } = useSite();
  const L = useTxt(lang);
  const [off, setOff] = useState(false);
  useEffect(() => {
    const on = () => setOff(!navigator.onLine);
    on();
    addEventListener("online", on);
    addEventListener("offline", on);
    return () => { removeEventListener("online", on); removeEventListener("offline", on); };
  }, []);
  return (
    <div className={`app-offline${off ? " show" : ""}`} role="status">
      <Icon.wifiOff /><span>{L.offline}</span><a href="/saved.html">{L.offlineLink}</a>
    </div>
  );
}

/* ------------------------------------------------------------------ pull to refresh (touch) */

function PullToRefresh() {
  const { app } = useSite();
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let y0 = 0, x0 = 0, active = false, dist = 0;
    const locked = () => document.body.style.overflow === "hidden";
    const start = (e: TouchEvent) => {
      if (scrollY > 0 || locked() || e.touches.length !== 1) return;
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; active = true; dist = 0;
    };
    const move = (e: TouchEvent) => {
      if (!active) return;
      const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
      if (dy <= 0 || scrollY > 0 || Math.abs(dx) > Math.abs(dy)) { active = false; setPull(0); return; }
      dist = Math.min(130, dy * 0.45);
      setPull(dist);
      if (dy > 6 && e.cancelable) e.preventDefault();
    };
    const end = () => {
      if (!active) return;
      active = false;
      if (dist >= 72) {
        setBusy(true); setPull(72); app?.haptic?.();
        setTimeout(() => location.reload(), 300);
      } else setPull(0);
    };
    addEventListener("touchstart", start, { passive: true });
    addEventListener("touchmove", move, { passive: false });
    addEventListener("touchend", end);
    addEventListener("touchcancel", end);
    return () => {
      removeEventListener("touchstart", start); removeEventListener("touchmove", move);
      removeEventListener("touchend", end); removeEventListener("touchcancel", end);
    };
  }, [app]);
  const ready = pull >= 72;
  return (
    <div className={`ptr${busy ? " busy" : ""}${ready ? " ready" : ""}${pull ? " on" : ""}`} style={{ transform: `translate(-50%, ${pull - 60}px)`, opacity: Math.min(1, pull / 50) }} aria-hidden="true">
      <span style={busy ? undefined : { transform: `rotate(${pull * 3.2}deg)` }}><Icon.refresh /></span>
    </div>
  );
}

/* ------------------------------------------------------------------ first-run welcome */

function Welcome() {
  const { app, lang, setLang } = useSite();
  const L = useTxt(lang);
  const [show, setShow] = useState(false);
  const [visible, setVisible] = useState(false);
  const [notify, setNotify] = useState(true);
  const canNotify = !!app?.features.includes("notify");

  useEffect(() => {
    try { if (localStorage.getItem("kn-onboarded")) return; } catch { return; }
    const id = setTimeout(() => { setShow(true); requestAnimationFrame(() => setVisible(true)); }, 900);
    return () => clearTimeout(id);
  }, []);

  if (!show || !app) return null;
  const finish = async () => {
    try { localStorage.setItem("kn-onboarded", String(Date.now())); } catch { /* */ }
    setVisible(false);
    setTimeout(() => setShow(false), 300);
    if (canNotify && notify) {
      const p: Partial<AppPrefs> = { notify: true, notifyLang: "all" };
      await app.setPrefs(p).catch(() => null);
    }
  };
  return (
    <div className={`welcome${visible ? " show" : ""}`} role="dialog" aria-modal="true" aria-label={L.welcome}>
      <div className="wl-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="wl-icon" src="/assets/img/icon-192.png" alt="" width={84} height={84} />
        <h2>{L.welcome}</h2>
        <p>{L.welcomeText}</p>
        <div className="wl-h">{L.chooseLang}</div>
        <div className="kx-seg big">
          <button lang="si" className={lang === "si" ? "on" : ""} onClick={() => setLang("si")}>සිංහල</button>
          <button className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>English</button>
        </div>
        {canNotify ? (
          <label className="wl-notify">
            <span className="wl-bell"><Icon.bell /></span>
            <span><b>{L.notifyTitle}</b><small>{L.notifyText}</small></span>
            <input type="checkbox" className="kx-switch" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          </label>
        ) : null}
        <button className="kx-btn primary block" onClick={finish}>{L.start} <Icon.arrow /></button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ website: Android app banner */

function WebPromo({ page }: { page: PageKind }) {
  const { lang } = useSite();
  const L = useTxt(lang);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (page === "app" || detectPlatform() !== "android") return;
    try {
      const no = Number(localStorage.getItem("kn-nopromo") || 0);
      if (no && Date.now() - no < 10 * 86400e3) return;
    } catch { return; }
    const id = setTimeout(() => setShow(true), 6000);
    return () => clearTimeout(id);
  }, [page]);
  if (!show) return null;
  const dismiss = () => { try { localStorage.setItem("kn-nopromo", String(Date.now())); } catch { /* */ } setShow(false); };
  return (
    <div className="app-promo" role="complementary">
      <button className="ap-x" aria-label="Close" onClick={dismiss}><Icon.close /></button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/img/icon-192.png" alt="" width={46} height={46} />
      <span><b>{L.promo}</b><small>{L.promoText}</small></span>
      <a className="kx-btn primary sm" href="/app.html">{L.get}</a>
    </div>
  );
}
