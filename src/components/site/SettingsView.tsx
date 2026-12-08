"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { RELEASES_URL, type AppPrefs, type NotifyLang } from "@/lib/app";
import { useSaved } from "@/lib/saved";
import { useSite, type ThemeMode } from "./SiteProvider";
import { LangSwitch } from "./Header";

const TXT = {
  si: {
    sub: "ඔබේ කියවීමේ අත්දැකීම ඔබට ගැළපෙන ලෙස සකසන්න.",
    appearance: "පෙනුම", theme: "තේමාව", light: "Light", dark: "Dark", system: "Auto",
    textSize: "අකුරු ප්‍රමාණය", textSizeD: "පුවත් පිටු සහ ලැයිස්තු සියල්ලේම අකුරු", sample: "ශ්‍රී ලංකාවේ නවතම පුවත් — වේගවත්ව, නිවැරදිව.",
    language: "භාෂාව", languageD: "පුවත් සහ මෙනු පෙන්වන භාෂාව",
    notif: "දැනුම්දීම්", notifOn: "නවතම පුවත් දැනුම්දීම්", notifD: "වැදගත් පුවතක් පළ වූ විගස දැනුම් දෙයි",
    notifLang: "දැනුම්දීම් භාෂාව", both: "දෙකම", test: "පරීක්ෂණ දැනුම්දීමක් යවන්න", testSent: "පරීක්ෂණ දැනුම්දීම යැව්වා ✓",
    denied: "දැනුම්දීම් අවහිර කර ඇත. Phone එකේ Settings → Apps → Kavora News → Notifications වෙතින් සක්‍රීය කරන්න.",
    notifWeb: "දැනුම්දීම් ලැබීමට Kavora News app එක install කරන්න.",
    widget: "Home screen widget", widgetD: "නවතම සිරස්තල ඔබේ home screen එකේම", addWidget: "Widget එක එක් කරන්න",
    widgetHow: "හෝ: Home screen එකේ හිස් තැනක දිගු ඔබන්න → Widgets → Kavora News",
    widgetAdded: "Widget එක එක් කිරීමට ඉල්ලීම යැව්වා",
    storage: "Offline සහ දත්ත", savedN: (n: number) => `සුරැකි පුවත් ${n}ක්`, clearCache: "Cache හිස් කරන්න", clearCacheD: "ගැටලුවක් ඇත්නම් පමණක් — පිටු නැවත download වේ",
    cacheCleared: "Cache හිස් කළා ✓",
    about: "පිළිබඳ", version: "App version", platform: "Platform", updates: "Update සඳහා පරීක්ෂා කරන්න", website: "Website",
    getApp: "Kavora News app එක ලබාගන්න", getAppD: "Android · Windows · Linux — නොමිලේ", privacy: "රහස්‍යතා ප්‍රතිපත්තිය", terms: "නියම සහ කොන්දේසි",
    contact: "අප අමතන්න",
  },
  en: {
    sub: "Make Kavora News work the way you like to read.",
    appearance: "Appearance", theme: "Theme", light: "Light", dark: "Dark", system: "Auto",
    textSize: "Text size", textSizeD: "Applies to stories and lists everywhere", sample: "Sri Lanka's latest news — fast and accurate.",
    language: "Language", languageD: "Language for news and menus",
    notif: "Notifications", notifOn: "Breaking news alerts", notifD: "Get notified the moment big news breaks",
    notifLang: "Alert language", both: "Both", test: "Send a test notification", testSent: "Test notification sent ✓",
    denied: "Notifications are blocked. Enable them in Settings → Apps → Kavora News → Notifications.",
    notifWeb: "Install the Kavora News app to get breaking news alerts.",
    widget: "Home screen widget", widgetD: "Latest headlines right on your home screen", addWidget: "Add widget",
    widgetHow: "Or: long-press an empty spot on your home screen → Widgets → Kavora News",
    widgetAdded: "Widget request sent",
    storage: "Offline & data", savedN: (n: number) => `${n} saved stories`, clearCache: "Clear cache", clearCacheD: "Only if something looks wrong — pages will download again",
    cacheCleared: "Cache cleared ✓",
    about: "About", version: "App version", platform: "Platform", updates: "Check for updates", website: "Website",
    getApp: "Get the Kavora News app", getAppD: "Android · Windows · Linux — free", privacy: "Privacy policy", terms: "Terms",
    contact: "Contact us",
  },
} as const;

const SIZES = [-1, 0, 1, 2, 3];
const PLATFORM: Record<string, string> = { android: "Android", windows: "Windows", linux: "Linux", macos: "macOS" };

function Row({ icon, title, desc, children, tone }: { icon: ReactNode; title: ReactNode; desc?: ReactNode; children?: ReactNode; tone?: string }) {
  return (
    <div className="kx-row">
      <span className="kx-row-ic" style={tone ? { background: tone } : undefined}>{icon}</span>
      <span className="kx-row-txt"><b>{title}</b>{desc ? <small>{desc}</small> : null}</span>
      {children ? <span className="kx-row-ctl">{children}</span> : null}
    </div>
  );
}

export function SettingsView() {
  const { lang, t, themeMode, setThemeMode, app, toast } = useSite();
  const L = TXT[lang];
  const { items } = useSaved();
  const [fs, setFs] = useState(0);
  const [prefs, setPrefs] = useState<AppPrefs | null>(null);

  useEffect(() => { try { setFs(Number(localStorage.getItem("kn-fs") || 0)); } catch { /* */ } }, []);
  useEffect(() => {
    if (!app) return;
    app.getPrefs().then(setPrefs).catch(() => null);
    return app.on("prefs", (p) => setPrefs(p as AppPrefs));
  }, [app]);

  const setSize = (n: number) => {
    setFs(n);
    try { localStorage.setItem("kn-fs", String(n)); } catch { /* */ }
    const d = document.documentElement.style;
    d.setProperty("--prose-scale", String(1 + n * 0.1));
    d.setProperty("--ui-scale", String(1 + n * 0.04));
    app?.haptic?.();
  };
  const upd = async (p: Partial<Pick<AppPrefs, "notify" | "notifyLang">>) => {
    if (!app) return;
    const r = await app.setPrefs(p).catch(() => null);
    if (r) setPrefs(r);
  };
  const clearCache = async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== "kavora-saved").map((k) => caches.delete(k)));
    } catch { /* */ }
    toast(L.cacheCleared);
  };

  const canNotify = !!app?.features.includes("notify");
  const canWidget = !!app?.features.includes("widget");
  const modes: [ThemeMode, string, ReactNode][] = [["light", L.light, <Icon.sun key="s" />], ["dark", L.dark, <Icon.moon key="m" />], ["system", L.system, <Icon.palette key="p" />]];

  return (
    <div className="wrap kx-page kx-narrow">
      <header className="kx-hero">
        <span className="kx-hero-ic"><Icon.settings /></span>
        <div><h1>{t("settings")}</h1><p>{L.sub}</p></div>
      </header>

      <section className="kx-card">
        <h2>{L.appearance}</h2>
        <Row icon={<Icon.palette />} title={L.theme} tone="#7c3aed">
          <div className="kx-seg">
            {modes.map(([m, label, ic]) => <button key={m} className={themeMode === m ? "on" : ""} onClick={() => setThemeMode(m)}>{ic}{label}</button>)}
          </div>
        </Row>
        <Row icon={<Icon.text />} title={L.textSize} desc={L.textSizeD} tone="#0891b2" />
        <div className="kx-size">
          <span className="a-sm">A</span>
          <div className="kx-steps" role="radiogroup" aria-label={L.textSize}>
            {SIZES.map((n) => (
              <button key={n} role="radio" aria-checked={fs === n} className={fs === n ? "on" : fs > n ? "past" : ""} onClick={() => setSize(n)} aria-label={`${Math.round((1 + n * 0.1) * 100)}%`}><i /></button>
            ))}
          </div>
          <span className="a-lg">A</span>
        </div>
        <p className="kx-sample" style={{ fontSize: `calc(17px * ${1 + fs * 0.1})` }}>{L.sample}</p>
        <Row icon={<Icon.globe />} title={L.language} desc={L.languageD} tone="#16a34a"><LangSwitch long /></Row>
      </section>

      <section className="kx-card">
        <h2>{L.notif}</h2>
        {canNotify ? (
          <>
            <label className="kx-row clickable">
              <span className="kx-row-ic" style={{ background: "var(--brand)" }}><Icon.bell /></span>
              <span className="kx-row-txt"><b>{L.notifOn}</b><small>{L.notifD}</small></span>
              <span className="kx-row-ctl"><input type="checkbox" className="kx-switch" checked={!!prefs?.notify} onChange={(e) => upd({ notify: e.target.checked })} /></span>
            </label>
            {prefs?.notify && prefs.permission === "denied" ? <div className="kx-warn"><Icon.info />{L.denied}</div> : null}
            <div className={`kx-sub${prefs?.notify ? "" : " off"}`}>
              <Row icon={<Icon.globe />} title={L.notifLang}>
                <div className="kx-seg">
                  {(["all", "si", "en"] as NotifyLang[]).map((k) => (
                    <button key={k} disabled={!prefs?.notify} className={prefs?.notifyLang === k ? "on" : ""} onClick={() => upd({ notifyLang: k })}>
                      {k === "all" ? L.both : k === "si" ? "සිං" : "EN"}
                    </button>
                  ))}
                </div>
              </Row>
              <button className="kx-link" disabled={!prefs?.notify} onClick={() => { app?.testNotification(); toast(L.testSent); }}><Icon.bell />{L.test}</button>
            </div>
          </>
        ) : (
          <Row icon={<Icon.bell />} title={L.notifOn} desc={L.notifWeb} tone="var(--brand)">
            <a className="kx-btn primary sm" href="/app.html">{t("getApp")}</a>
          </Row>
        )}
      </section>

      {canWidget ? (
        <section className="kx-card">
          <h2>{L.widget}</h2>
          <div className="kx-widget-demo" aria-hidden="true">
            <div className="wd-head">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/assets/img/icon-192.png" alt="" /><b>Kavora News</b><span /></div>
            <div className="wd-line w1" /><div className="wd-line w2" /><div className="wd-line w3" />
          </div>
          <Row icon={<Icon.widget />} title={L.widget} desc={L.widgetD} tone="#ea580c">
            <button className="kx-btn primary sm" onClick={async () => { const ok = await app?.pinWidget?.(); toast(ok ? L.widgetAdded : L.widgetHow); }}>{L.addWidget}</button>
          </Row>
          <p className="kx-hint">{L.widgetHow}</p>
        </section>
      ) : null}

      <section className="kx-card">
        <h2>{L.storage}</h2>
        <a className="kx-row clickable" href="/saved.html">
          <span className="kx-row-ic" style={{ background: "#ca8a04" }}><Icon.bookmark /></span>
          <span className="kx-row-txt"><b>{t("savedTitle")}</b><small>{L.savedN(items.length)}</small></span>
          <span className="kx-row-ctl"><Icon.chevron className="kx-chev" /></span>
        </a>
        <Row icon={<Icon.refresh />} title={L.clearCache} desc={L.clearCacheD} tone="#64748b">
          <button className="kx-btn ghost sm" onClick={clearCache}>{L.clearCache}</button>
        </Row>
      </section>

      <section className="kx-card">
        <h2>{L.about}</h2>
        {app ? (
          <>
            <Row icon={<Icon.info />} title={L.version} tone="var(--navy, #0B1F3A)"><code className="kx-ver">v{app.version} · {PLATFORM[app.platform] || app.platform}</code></Row>
            {app.checkUpdates ? (
              <button className="kx-link" onClick={() => app.checkUpdates?.()}><Icon.download />{L.updates}</button>
            ) : (
              <a className="kx-link" href={RELEASES_URL} target="_blank" rel="noopener"><Icon.download />{L.updates}</a>
            )}
          </>
        ) : (
          <a className="kx-row clickable kx-getapp" href="/app.html">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/img/icon-192.png" alt="" width={44} height={44} />
            <span className="kx-row-txt"><b>{L.getApp}</b><small>{L.getAppD}</small></span>
            <span className="kx-row-ctl"><Icon.chevron className="kx-chev" /></span>
          </a>
        )}
        <nav className="kx-links">
          <a href="/about.html">{t("about")}</a><a href="/contact.html">{L.contact}</a><a href="/privacy.html">{L.privacy}</a><a href="/terms.html">{L.terms}</a>
        </nav>
      </section>
    </div>
  );
}
