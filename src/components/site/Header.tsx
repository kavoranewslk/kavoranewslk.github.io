"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, SOCIAL_KEYS } from "@/components/icons";
import { LOGO, MENU_CATS } from "@/lib/config";
import { fullDate } from "@/lib/format";
import { CITY_NAMES } from "@/lib/i18n";
import { getLankaToday, wxInfo, type Rates, type Weather } from "@/lib/live";
import type { Lang } from "@/lib/types";
import { useSite } from "./SiteProvider";
import { A, catStyle } from "./ui";

export type PageKind = "home" | "article" | "read" | "static" | "saved" | "settings" | "app";

export function useCategories() {
  const { pool } = useSite();
  return [...new Set<string>([...MENU_CATS, ...pool().map((i) => i.category)])];
}

export function useCurrentCat(page: PageKind, articleCat?: string) {
  const { query } = useSite();
  return page === "home" ? query.get("cat") || "" : articleCat || "";
}

export function LangSwitch({ dark = false, long = false, onPick }: { dark?: boolean; long?: boolean; onPick?: () => void }) {
  const { lang, setLang } = useSite();
  const pick = (l: Lang) => { onPick?.(); setLang(l); };
  return (
    <div className={`seg${dark ? " dark" : ""}`} role="group" aria-label="Language">
      <button lang="si" className={lang === "si" ? "on" : ""} onClick={() => pick("si")}>{long ? "සිංහල" : "සිං"}</button>
      <button className={lang === "en" ? "on" : ""} onClick={() => pick("en")}>{long ? "English" : "EN"}</button>
    </div>
  );
}

function TopbarLive() {
  const { lang } = useSite();
  const [d, setD] = useState<[Weather[] | null, Rates | null] | null>(null);
  useEffect(() => { getLankaToday().then(setD); }, []);
  const wx = d?.[0]?.[0], fx = d?.[1];
  return (
    <>
      {wx ? <span className="tb-wx">{wxInfo(wx.c)[0]} {CITY_NAMES[lang].colombo} <b>{Math.round(wx.t)}°C</b></span> : null}
      {fx ? <span className="tb-fx">USD <b>රු. {fx.lkr.toFixed(2)}</b></span> : null}
    </>
  );
}

export function Header({ page, articleCat }: { page: PageKind; articleCat?: string }) {
  const { t, lang, theme, toggleTheme, settings, videos, open, query, now } = useSite();
  const cats = useCategories();
  const cur = useCurrentCat(page, articleCat);
  const isHome = page === "home" && !cur && !query.get("q");
  const mast = useRef<HTMLElement>(null);
  const navLinks = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    if (!mast.current) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting));
    io.observe(mast.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    navLinks.current?.querySelector("a.on")?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [cur]);

  const yt = settings.social.youtube;
  const vidHref = videos.length ? "/?cat=videos" : yt || "#";
  const ext = !videos.length ? { target: "_blank", rel: "noopener" } : {};

  return (
    <>
      <a className="skip" href="#main">{t("skip")}</a>
      <div className="topbar"><div className="wrap">
        <div className="left">
          <span className="tb-date" suppressHydrationWarning>{now ? fullDate(lang, new Date(now)) : ""}</span>
          {now ? <TopbarLive /> : null}
        </div>
        <div className="right">
          <span className="tb-social hide-sm">
            {SOCIAL_KEYS.filter((k) => settings.social[k]).map((k) => { const I = Icon[k]; return <a key={k} href={settings.social[k]} target="_blank" rel="noopener" aria-label={k}><I /></a>; })}
          </span>
          <a className="tb-app hide-sm" href="/app.html"><Icon.download />{t("getApp")}</a>
          <LangSwitch />
          <button className="icon-btn" id="themeBtn" aria-label="Toggle theme" title={theme === "dark" ? t("lightMode") : t("darkMode")} onClick={toggleTheme}>
            {theme === "dark" ? <Icon.sun /> : <Icon.moon />}
          </button>
        </div>
      </div></div>

      <header className="masthead" ref={mast}><div className="wrap">
        <div className="mh-l">
          <button className="mh-btn" aria-label={t("menu")} onClick={() => open({ kind: "menu" })}><Icon.menu /><span>{t("menu")}</span></button>
          <button className="mh-btn hide-sm" aria-label={t("searchBtn")} onClick={() => open({ kind: "search" })}><Icon.search /><span>{t("searchBtn")}</span></button>
        </div>
        <A className="logo" href="/" aria-label="Kavora News home">
          <span className="logo-stack">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="logo-img lt" src={LOGO.light} alt="Kavora News" width={336} height={55} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="logo-img dk" src={LOGO.dark} alt="Kavora News" width={336} height={55} />
            <small>{t("tagline")}</small>
          </span>
        </A>
        <div className="mh-r">
          <button className="mh-btn only-sm" aria-label={t("searchBtn")} onClick={() => open({ kind: "search" })}><Icon.search /></button>
          <a className="mh-btn mh-saved hide-sm" href="/saved.html" aria-label={t("savedTitle")} title={t("savedTitle")}><Icon.bookmark /></a>
          {yt ? <a className="tv-btn" href={yt} target="_blank" rel="noopener"><span className="rec" /><Icon.youtube /><b>Kavora TV</b></a> : null}
        </div>
      </div></header>

      <nav className={`nav${stuck ? " stuck" : ""}`} aria-label="Sections"><div className="wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <A className="nav-mini" href="/" aria-label="Kavora News"><img src={LOGO.icon} alt="" width={30} height={30} /></A>
        <div className="nav-links" ref={navLinks}>
          <A href="/" className={isHome ? "on" : ""}>{t("home")}</A>
          {cats.map((c) => <A key={c} href={`/?cat=${c}`} className={cur === c ? "on" : ""} style={catStyle(c)}>{t(c)}</A>)}
          <A href={vidHref} {...ext} className={`nav-vid ${cur === "videos" ? "on" : ""}`}><Icon.play />{t("videos")}</A>
        </div>
        <button className="nav-search" aria-label={t("searchBtn")} onClick={() => open({ kind: "search" })}><Icon.search /></button>
      </div></nav>
      <Ticker />
    </>
  );
}

function Ticker() {
  const { pool, t, now } = useSite();
  const ref = now ?? 0;
  const items = pool().filter((i) => i.breaking || (ref && ref - new Date(i.published).getTime() < 7 * 86400e3)).slice(0, 10);
  if (!items.length) return null;
  return (
    <div className="ticker"><div className="wrap">
      <span className="label">{t("breaking")}</span>
      <div className="track"><div className="items" style={{ ["--dur" as string]: `${Math.max(30, items.length * 9)}s` }}>
        {items.map((i) => <a key={i.id} href={`/${i.url}`}>{i.title}</a>)}
      </div></div>
    </div></div>
  );
}
