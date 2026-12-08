"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { fullDate, imgSrc } from "@/lib/format";
import { translate } from "@/lib/i18n";
import { useSaved, type SavedItem } from "@/lib/saved";
import { useSite } from "./SiteProvider";
import { A, Thumb, TimeAgo, catStyle } from "./ui";

const TXT = {
  si: {
    sub: "පසුව කියවීමට ඔබ සුරැකි පුවත් — අන්තර්ජාලය නැතිවද කියවිය හැක.",
    all: "සියල්ල", emptyT: "තවම සුරැකි පුවත් නැත", emptyD: "ඕනෑම පුවතක ඇති 🔖 \"සුරකින්න\" බොත්තම ඔබන්න. එය මෙහි පෙන්වන අතර offline ද කියවිය හැක.",
    browse: "නවතම පුවත් බලන්න", clear: "සියල්ල ඉවත් කරන්න", confirm: "සුරැකි පුවත් සියල්ල ඉවත් කරන්නද?", remove: "ඉවත් කරන්න",
    offlineReady: "Offline කියවිය හැක", savedOn: "සුරැකුවේ", offlineCopy: "සුරැකි පිටපත", openFull: "සම්පූර්ණ පිටුව විවෘත කරන්න",
    back: "සුරැකි පුවත් වෙත", gone: "මෙම සුරැකි පුවත හමු නොවීය.", undo: "ආපසු",
  },
  en: {
    sub: "Stories you saved for later — readable even without internet.",
    all: "All", emptyT: "No saved stories yet", emptyD: "Tap the 🔖 \"Save\" button on any story. It will appear here and you can read it offline.",
    browse: "Browse latest news", clear: "Clear all", confirm: "Remove all saved stories?", remove: "Remove",
    offlineReady: "Available offline", savedOn: "Saved", offlineCopy: "Saved copy", openFull: "Open full page",
    back: "Back to saved", gone: "This saved story could not be found.", undo: "Undo",
  },
} as const;

export function SavedView() {
  const { lang, query } = useSite();
  const slug = query.get("s");
  return slug ? <SavedReader slug={slug} /> : <SavedList key={lang} />;
}

function SavedList() {
  const { lang, t, toast } = useSite();
  const L = TXT[lang];
  const { items, ready, remove, clear, save } = useSaved();
  const [filter, setFilter] = useState<"all" | "si" | "en">("all");
  const [online, setOnline] = useState(true);
  useEffect(() => { setOnline(navigator.onLine); const f = () => setOnline(navigator.onLine); addEventListener("online", f); addEventListener("offline", f); return () => { removeEventListener("online", f); removeEventListener("offline", f); }; }, []);
  const list = useMemo(() => items.filter((i) => filter === "all" || i.lang === filter), [items, filter]);
  const counts = { all: items.length, si: items.filter((i) => i.lang === "si").length, en: items.filter((i) => i.lang === "en").length };

  const [last, setLast] = useState<SavedItem | null>(null);
  useEffect(() => { if (!last) return; const id = setTimeout(() => setLast(null), 8000); return () => clearTimeout(id); }, [last]);
  const drop = (it: SavedItem) => { remove(it.slug); setLast(it); toast(translate(lang, "unsavedOk")); };
  const undo = () => { if (last) { save(last); setLast(null); } };

  return (
    <div className="wrap kx-page">
      <header className="kx-hero">
        <span className="kx-hero-ic"><Icon.bookmarkFill /></span>
        <div>
          <h1>{t("savedTitle")}</h1>
          <p>{L.sub}</p>
        </div>
      </header>

      {!ready ? <div className="saved-grid">{[0, 1, 2].map((i) => <div key={i} className="skel" style={{ height: 120 }} />)}</div>
      : !items.length ? (
        <div className="kx-empty">
          <div className="kx-empty-art" aria-hidden="true">
            <span className="b1" /><span className="b2" /><span className="b3"><Icon.bookmark /></span>
          </div>
          <h2>{L.emptyT}</h2>
          <p>{L.emptyD}</p>
          <A className="kx-btn primary" href="/">{L.browse} <Icon.arrow /></A>
        </div>
      ) : (
        <>
          <div className="saved-bar">
            <div className="kx-seg">
              {(["all", "si", "en"] as const).map((k) => (
                <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>
                  {k === "all" ? L.all : k === "si" ? "සිංහල" : "English"}<em>{counts[k]}</em>
                </button>
              ))}
            </div>
            <span className="saved-tools">
              {last ? <button className="kx-btn ghost sm" onClick={undo}>↶ {L.undo}</button> : null}
              <button className="kx-btn ghost sm danger" onClick={() => { if (confirm(L.confirm)) clear(); }}>{L.clear}</button>
            </span>
          </div>
          <div className="saved-grid">
            {list.map((it) => (
              <article key={it.slug} className="saved-card" style={catStyle(it.category)}>
                <a className="sc-img" href={online ? it.url : `/saved.html?s=${encodeURIComponent(it.slug)}`}>
                  <Thumb item={{ category: it.category, image: it.image, youtube_id: "" }} />
                </a>
                <div className="sc-body">
                  <span className="sc-cat">{translate(it.lang, it.category)}</span>
                  <h3><a href={online ? it.url : `/saved.html?s=${encodeURIComponent(it.slug)}`}>{it.title}</a></h3>
                  <div className="sc-meta">
                    <TimeAgo iso={it.published} />
                    {it.body_html ? <span className="sc-off" title={L.offlineReady}><Icon.check />{L.offlineReady}</span> : null}
                  </div>
                </div>
                <div className="sc-acts">
                  {it.body_html ? <a href={`/saved.html?s=${encodeURIComponent(it.slug)}`} aria-label={L.offlineCopy} title={L.offlineCopy}><Icon.wifiOff /></a> : null}
                  <button onClick={() => drop(it)} aria-label={L.remove} title={L.remove}><Icon.bookmarkFill /></button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function SavedReader({ slug }: { slug: string }) {
  const { lang: uiLang } = useSite();
  const { items, ready } = useSaved();
  const it = items.find((x) => x.slug === slug);
  const L = TXT[it?.lang || uiLang];
  useEffect(() => { if (it) document.title = `${it.title} — Kavora News`; }, [it]);
  if (!ready) return <div className="wrap kx-page"><div className="skel" style={{ height: 300 }} /></div>;
  if (!it) return (
    <div className="wrap kx-page"><div className="kx-empty"><h2>{L.gone}</h2><a className="kx-btn primary" href="/saved.html">{L.back}</a></div></div>
  );
  return (
    <div className="wrap kx-page">
      <article className="article saved-reader" style={catStyle(it.category)} lang={it.lang}>
        <a className="sr-back" href="/saved.html"><span>←</span>{L.back}</a>
        <div className="sr-note"><Icon.bookmarkFill />{L.offlineCopy} · {L.savedOn} {fullDate(it.lang, new Date(it.savedAt).toISOString(), {})}</div>
        <span className="cat-tag">{translate(it.lang, it.category)}</span>
        <h1>{it.title}</h1>
        {it.summary ? <p className="lede">{it.summary}</p> : null}
        <div className="sr-by">{it.author ? <b>{it.author}</b> : null}<time dateTime={it.published}>{fullDate(it.lang, it.published, { time: true })}</time></div>
        {it.image ? (
          <figure className="article-hero">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imgSrc(it.image)} alt="" onError={(e) => e.currentTarget.parentElement?.remove()} />
          </figure>
        ) : null}
        <div className="prose" dangerouslySetInnerHTML={{ __html: it.body_html || `<p>${it.summary}</p>` }} />
        <a className="kx-btn primary sr-full" href={it.url}>{L.openFull} <Icon.arrow /></a>
      </article>
    </div>
  );
}
