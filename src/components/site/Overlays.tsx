"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { LOGO } from "@/lib/config";
import { isYtId } from "@/lib/format";
import { detectPlatform } from "@/lib/app";
import type { ArticleItem } from "@/lib/types";
import { LangSwitch, useCategories } from "./Header";
import { useSite } from "./SiteProvider";
import { A, SocialLinks, Thumb, TimeAgo, articleHref, catStyle } from "./ui";

/** Shared behaviour for modal layers: body scroll lock, Escape to close, fade in/out. */
function useLayer(onClose: () => void, delay = 200) {
  const [shown, setShown] = useState(false);
  const closing = useRef(false);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    setShown(false);
    setTimeout(onClose, delay);
  };
  useEffect(() => {
    document.body.style.overflow = "hidden";
    const id = requestAnimationFrame(() => setShown(true));
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", key);
    return () => { cancelAnimationFrame(id); document.body.style.overflow = ""; removeEventListener("keydown", key); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { shown, close };
}

/** Case-insensitive all-words match. */
export function searchArticles(items: ArticleItem[], q: string, label: (c: string) => string) {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter((i) => {
    const s = `${i.title} ${i.summary} ${i.author} ${label(i.category)} ${i.category}`.toLowerCase();
    return words.every((w) => s.includes(w));
  });
}

function SearchOverlay({ onClose }: { onClose: () => void }) {
  const { t, lang, articles, query, navigate } = useSite();
  const { shown, close } = useLayer(onClose);
  const [q, setQ] = useState(query.get("q") || "");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { const id = setTimeout(() => input.current?.focus(), 60); return () => clearTimeout(id); }, []);

  const list = useMemo(() => {
    const items = [...articles].sort((a, b) => b.published.localeCompare(a.published));
    return q.trim() ? searchArticles(items, q, t).slice(0, 7) : items.filter((i) => i.lang === lang).slice(0, 5);
  }, [articles, q, lang, t]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    close();
    navigate(`/?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div className={`search-ov${shown ? " show" : ""}`} role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="so-box">
        <form className="so-form" role="search" action="/" onSubmit={submit}>
          <Icon.search />
          <input ref={input} name="q" type="search" placeholder={t("typeToSearch")} autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("search")} />
          <button type="button" className="so-x" aria-label={t("close")} onClick={close}><Icon.close /></button>
        </form>
        <div className="so-res">
          {!q.trim() ? <div className="so-h">{t("latest")}</div> : null}
          {list.length ? list.map((i) => (
            <a key={i.id} className="so-item" href={articleHref(i)}>
              <span className="so-th"><Thumb item={i} /></span>
              <span><small style={catStyle(i.category)}>{t(i.category)} · <TimeAgo iso={i.published} /></small><b>{i.title}</b></span>
            </a>
          )) : <p className="so-empty">{t("noResults")} — {t("tryOther")}</p>}
          {q.trim() && list.length ? <A className="so-all" href={`/?q=${encodeURIComponent(q.trim())}`} onClick={() => close()}>{t("seeAll")}</A> : null}
        </div>
      </div>
    </div>
  );
}

function Drawer({ onClose }: { onClose: () => void }) {
  const { t, theme, toggleTheme, videos, settings, open } = useSite();
  const cats = useCategories();
  const { shown, close } = useLayer(onClose, 260);
  const vidHref = videos.length ? "/?cat=videos" : settings.social.youtube || "#";
  return (
    <div className={`drawer${shown ? " show" : ""}`} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="dr-panel" role="dialog" aria-modal="true" aria-label={t("menu")}>
        <div className="dr-head">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO.dark} alt="Kavora News" height={34} />
          <button className="dr-x" aria-label={t("close")} onClick={close}><Icon.close /></button>
        </div>
        <button className="dr-search" onClick={() => { close(); setTimeout(() => open({ kind: "search" }), 280); }}><Icon.search /><span>{t("search")}</span></button>
        <div className="dr-h">{t("sections")}</div>
        <nav className="dr-nav">
          <A href="/" onClick={close}>{t("home")}<Icon.arrow /></A>
          {cats.map((c) => <A key={c} href={`/?cat=${c}`} style={catStyle(c)} onClick={close}><i />{t(c)}<Icon.arrow /></A>)}
          <A href={vidHref} onClick={close}><i style={{ background: "#ff0033" }} />{t("videos")}<Icon.arrow /></A>
        </nav>
        <nav className="dr-nav sm dr-app">
          <a href="/saved.html"><Icon.bookmark />{t("savedTitle")}</a>
          <a href="/settings.html"><Icon.settings />{t("settings")}</a>
          <a href="/app.html"><Icon.download />{t("getApp")}</a>
        </nav>
        <div className="dr-h">{t("pages")}</div>
        <nav className="dr-nav sm">
          <a href="/about.html">{t("about")}</a><a href="/contact.html">{t("contact")}</a><a href="/privacy.html">{t("privacy")}</a><a href="/terms.html">{t("terms")}</a>
        </nav>
        <div className="dr-row">
          <div><div className="dr-h">{t("language")}</div><LangSwitch dark long onPick={close} /></div>
          <div><div className="dr-h">{t("appearance")}</div><button className="dr-theme" onClick={toggleTheme} aria-label="Toggle theme">{theme === "dark" ? <Icon.sun /> : <Icon.moon />}</button></div>
        </div>
        <div className="dr-h">{t("followUs")}</div>
        <SocialLinks />
      </div>
    </div>
  );
}

function VideoModal({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const { t, settings } = useSite();
  const { close } = useLayer(onClose, 0);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => btn.current?.focus(), []);
  if (!isYtId(id)) return null;
  return (
    <div className="vmodal" role="dialog" aria-modal="true" aria-label={title || "Video"} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="vbox">
        <div className="vhead"><b>{title}</b><button ref={btn} className="vclose" aria-label={t("close")} onClick={close}>✕</button></div>
        <div className="yt-frame">
          <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
        </div>
        <div className="vfoot">
          <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener"><Icon.youtube /> YouTube</a>
          {settings.social.youtube ? <a className="sub" href={settings.social.youtube} target="_blank" rel="noopener">{t("ytSub")}</a> : null}
        </div>
      </div>
    </div>
  );
}

function ShareSheet({ title, url, onClose }: { title: string; url: string; onClose: () => void }) {
  const { t, toast } = useSite();
  const { shown, close } = useLayer(onClose, 240);
  const [coarse, setCoarse] = useState(false);
  const [native, setNative] = useState(false);
  useEffect(() => { setCoarse(matchMedia("(pointer: coarse)").matches); setNative(typeof navigator.share === "function"); }, []);
  const e = encodeURIComponent;
  const targets: { k: string; label: string; href: string; icon: ReactNode; bg: string; mobile?: boolean }[] = [
    { k: "wa", label: "WhatsApp", href: `https://wa.me/?text=${e(title)}%20${e(url)}`, icon: <Icon.whatsapp />, bg: "#25D366" },
    { k: "fb", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`, icon: <Icon.facebook />, bg: "#1877F2" },
    { k: "ms", label: "Messenger", href: `fb-messenger://share/?link=${e(url)}`, icon: <Icon.messenger />, bg: "linear-gradient(135deg,#0099FF,#A033FF 60%,#FF5280)", mobile: true },
    { k: "vb", label: "Viber", href: `viber://forward?text=${e(title + " " + url)}`, icon: <Icon.viber />, bg: "#7360F2" },
    { k: "tg", label: "Telegram", href: `https://t.me/share/url?url=${e(url)}&text=${e(title)}`, icon: <Icon.telegram />, bg: "#229ED9" },
    { k: "x", label: "X", href: `https://twitter.com/intent/tweet?url=${e(url)}&text=${e(title)}`, icon: <Icon.x />, bg: "#0f1419" },
    { k: "em", label: "Email", href: `mailto:?subject=${e(title)}&body=${e(title + "\n\n" + url)}`, icon: <Icon.mail />, bg: "#5b6474" },
  ];
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); toast(t("copied")); } catch { prompt("Copy:", url); }
    close();
  };
  const more = async () => { try { await navigator.share({ title, url }); } catch { /* cancelled */ } close(); };
  return (
    <div className={`sheet-ov${shown ? " show" : ""}`} role="dialog" aria-modal="true" aria-label={t("shareVia")} onClick={(ev) => ev.target === ev.currentTarget && close()}>
      <div className="sheet">
        <div className="sh-grip" />
        <div className="sh-head">
          <div><small>{t("shareVia")}</small><b>{title}</b></div>
          <button className="sh-x" aria-label={t("close")} onClick={close}><Icon.close /></button>
        </div>
        <div className="sh-grid">
          {targets.filter((x) => !x.mobile || coarse).map((x) => (
            <a key={x.k} href={x.href} target="_blank" rel="noopener" onClick={() => setTimeout(close, 150)}>
              <span className="sh-ic" style={{ background: x.bg }}>{x.icon}</span><span>{x.label}</span>
            </a>
          ))}
          <button onClick={copy}><span className="sh-ic" style={{ background: "var(--brand)" }}><Icon.link /></span><span>{t("copyLink")}</span></button>
          {native ? <button onClick={more}><span className="sh-ic" style={{ background: "var(--chip)", color: "var(--ink)" }}><Icon.share /></span><span>{t("moreOpts")}</span></button> : null}
        </div>
        <div className="sh-url"><span>{url.replace(/^https?:\/\//, "")}</span><button onClick={copy}>{t("copyLink")}</button></div>
      </div>
    </div>
  );
}

function InstallBar() {
  const { t, canInstall, install, app } = useSite();
  const [show, setShow] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    // the native apps replace the PWA install prompt (Android gets the app banner instead)
    if (!canInstall || app || detectPlatform() === "android") return;
    try {
      const no = Number(localStorage.getItem("kn-noinstall") || 0);
      if (no && Date.now() - no < 14 * 86400e3) return;
    } catch { /* ignore */ }
    const id = setTimeout(() => setShow(true), 25_000);
    return () => clearTimeout(id);
  }, [canInstall, app]);
  if (!show || gone || !canInstall || app) return null;
  return (
    <div className="install-bar show">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/img/apple-touch-icon.png" alt="" />
      <span>{t("install")}</span>
      <button className="btn sm" onClick={() => { setGone(true); install(); }}>{t("installBtn")}</button>
      <button className="x" aria-label={t("notNow")} onClick={() => { try { localStorage.setItem("kn-noinstall", String(Date.now())); } catch { /* */ } setGone(true); }}>✕</button>
    </div>
  );
}

/** All floating UI: overlays, toast, "new stories" pill, install prompt. */
export function Overlays({ children }: { children?: ReactNode }) {
  const { overlay, open, toastMsg, hasUpdate, applyUpdate, t } = useSite();
  const closeAll = () => open(null);
  return (
    <>
      {overlay?.kind === "search" ? <SearchOverlay onClose={closeAll} /> : null}
      {overlay?.kind === "menu" ? <Drawer onClose={closeAll} /> : null}
      {overlay?.kind === "video" ? <VideoModal id={overlay.id} title={overlay.title} onClose={closeAll} /> : null}
      {overlay?.kind === "share" ? <ShareSheet title={overlay.title} url={overlay.url} onClose={closeAll} /> : null}
      <div className={`toast${toastMsg ? " show" : ""}`} role="status" aria-live="polite">{toastMsg}</div>
      {hasUpdate ? <button className="new-pill show" onClick={applyUpdate}>{t("newStories")}</button> : null}
      <InstallBar />
      {children}
    </>
  );
}
