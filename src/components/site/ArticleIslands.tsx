"use client";

/**
 * Interactive pieces of an article page. The article itself is static HTML
 * (rendered at build time); these small client "islands" add behaviour.
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { translate } from "@/lib/i18n";
import { countView, fetchComments, postComment, type CommentsResponse } from "@/lib/live";
import { fullDate, timeAgo } from "@/lib/format";
import type { Lang, PublicComment } from "@/lib/types";
import { useSaved } from "@/lib/saved";
import { useSite } from "./SiteProvider";
import { MostRead, FollowWidget, RelatedWidget } from "./Widgets";
import { Card, gridCls } from "./ui";

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* */ } },
};

/* ---------------------------------------------------------------- copy / share */

export function CopyLink() {
  const { t, toast } = useSite();
  const onClick = async () => {
    try { await navigator.clipboard.writeText(location.href); toast(t("copied")); } catch { prompt("Copy:", location.href); }
  };
  return <button className="cp" aria-label={t("copyLink")} title={t("copyLink")} onClick={onClick}><Icon.link /></button>;
}

/** Big "Share" + "Save" buttons under the byline. */
export function StoryActions({ a }: { a: { slug: string; title: string; summary: string; image: string; category: string; lang: Lang; published: string; author?: string } }) {
  const { share, toast, app } = useSite();
  const L = (k: string) => translate(a.lang, k);
  const { has, save, remove, ready } = useSaved();
  const saved = ready && has(a.slug);
  const [pop, setPop] = useState(false);
  const toggle = () => {
    app?.haptic?.();
    if (saved) { remove(a.slug); toast(L("unsavedOk")); return; }
    const body = document.querySelector<HTMLElement>(".article .prose")?.innerHTML || "";
    save({
      slug: a.slug, title: a.title, summary: a.summary, image: a.image, category: a.category, lang: a.lang,
      published: a.published, author: a.author, url: location.pathname + location.search, body_html: body,
    });
    // keep the page + its image in the offline cache
    try {
      if ("caches" in window) caches.open("kavora-saved").then((c) => c.addAll([location.pathname + location.search, ...(a.image ? [a.image] : [])]).catch(() => {}));
    } catch { /* */ }
    setPop(true); setTimeout(() => setPop(false), 600);
    toast(L("savedOk"));
  };
  return (
    <div className="story-actions">
      <button className={`sa-btn${saved ? " on" : ""}${pop ? " pop" : ""}`} onClick={toggle} aria-pressed={saved}>
        {saved ? <Icon.bookmarkFill /> : <Icon.bookmark />}<span>{saved ? L("saved") : L("save")}</span>
      </button>
      <button className="sa-btn primary" onClick={() => share(a.title, location.href)}>
        <Icon.share /><span>{L("share")}</span>
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------- tools: text size, listen, progress, views */

export function ArticleTools({ lang, slug }: { lang: Lang; slug: string }) {
  const L = (k: string) => translate(lang, k);
  const [fs, setFs] = useState(0);
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [speaking, setSpeaking] = useState(false);

  // text size
  useEffect(() => { setFs(Number(store.get("kn-fs") || 0)); }, []);
  useEffect(() => { document.documentElement.style.setProperty("--prose-scale", String(1 + fs * 0.1)); }, [fs]);
  const size = (d: number) => {
    const n = d === 0 ? 0 : Math.max(-1, Math.min(3, fs + d));
    store.set("kn-fs", String(n));
    document.documentElement.style.setProperty("--ui-scale", String(1 + n * 0.04));
    setFs(n);
  };

  // count the view once per browser
  useEffect(() => { countView(slug); }, [slug]);

  // reading progress bar
  useEffect(() => {
    const bar = document.createElement("div");
    bar.className = "progress";
    document.body.append(bar);
    const art = document.querySelector<HTMLElement>(".article");
    const on = () => {
      if (!art) return;
      const r = art.getBoundingClientRect(), h = r.height - innerHeight;
      bar.style.width = `${Math.min(100, Math.max(0, (-r.top / (h > 0 ? h : 1)) * 100))}%`;
    };
    addEventListener("scroll", on, { passive: true });
    return () => { removeEventListener("scroll", on); bar.remove(); };
  }, []);

  // text-to-speech (only when the device has a voice for the article language)
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const pick = () => setVoice(speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang)) || null);
    pick();
    speechSynthesis.addEventListener?.("voiceschanged", pick);
    const stop = () => speechSynthesis.cancel();
    addEventListener("pagehide", stop);
    return () => { speechSynthesis.removeEventListener?.("voiceschanged", pick); removeEventListener("pagehide", stop); speechSynthesis.cancel(); };
  }, [lang]);

  const listen = () => {
    if (speaking) { speechSynthesis.cancel(); setSpeaking(false); return; }
    if (!voice) return;
    const parts = [...document.querySelectorAll(".article h1, .article .lede, .article .prose > p, .article .prose > h2, .article .prose li")]
      .map((e) => e.textContent?.trim() || "").filter(Boolean);
    speechSynthesis.cancel();
    parts.forEach((chunk, i) => {
      const u = new SpeechSynthesisUtterance(chunk);
      u.voice = voice; u.lang = voice.lang; u.rate = 0.98;
      if (i === parts.length - 1) u.onend = () => setSpeaking(false);
      speechSynthesis.speak(u);
    });
    setSpeaking(true);
  };

  const jump = (e: React.MouseEvent) => {
    const c = document.getElementById("comments");
    if (c) { e.preventDefault(); c.scrollIntoView({ behavior: "smooth" }); }
  };

  return (
    <div className="a-tools">
      <div className="fs" role="group" aria-label={L("textSize")}>
        <button aria-label="A-" className={fs === -1 ? "on" : ""} onClick={() => size(-1)}>A−</button>
        <button aria-label="A" onClick={() => size(0)}>A</button>
        <button aria-label="A+" className={fs > 0 ? "on" : ""} onClick={() => size(1)}>A+</button>
      </div>
      {voice ? <button className={`tts${speaking ? " on" : ""}`} onClick={listen}>🔊 <span>{speaking ? L("stop") : L("listen")}</span></button> : null}
      <a className="cm-jump" href="#comments" onClick={jump}>💬 {L("comments")}</a>
    </div>
  );
}

/* ---------------------------------------------------------------- end of story */

export function EndOfStory({ lang }: { lang: Lang }) {
  const { settings } = useSite();
  const L = (k: string) => translate(lang, k);
  const yt = settings.social.youtube;
  return (
    <>
      <div className="end-mark"><span>{L("endOfStory")}</span></div>
      {yt ? (
        <a className="end-card" href={yt} target="_blank" rel="noopener">
          <span className="ec-ic"><Icon.youtube /></span><span><b>{L("tv")}</b><small>{L("tvText")}</small></span><span className="tv-btn">{L("subscribe")}</span>
        </a>
      ) : null}
    </>
  );
}

/* ---------------------------------------------------------------- comments */

function CommentForm({ lang, slug, parent, opened, onDone, onCancel }: { lang: Lang; slug: string; parent?: string; opened: number; onDone: (approved: boolean) => void; onCancel?: () => void }) {
  const L = (k: string) => translate(lang, k);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [hp, setHp] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const nameRef = useRef<HTMLInputElement>(null), bodyRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { setName(store.get("kn-cname") || ""); if (parent) bodyRef.current?.focus(); }, [parent]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return nameRef.current?.focus();
    if (body.trim().length < 2) return bodyRef.current?.focus();
    store.set("kn-cname", name.trim());
    setBusy(true); setMsg(null);
    // the API rejects comments posted < 3 s after the page opened (bot protection)
    await new Promise((r) => setTimeout(r, Math.max(0, 3200 - (Date.now() - opened))));
    try {
      const j = await postComment({ slug, name: name.trim(), body: body.trim(), parent_id: parent || null, website: hp, t: opened });
      if (!j.ok) throw new Error(j.error || "Error");
      setBody("");
      const approved = j.status === "approved";
      setMsg({ ok: true, text: approved ? L("postedMsg") : L("pendingMsg") });
      onDone(approved);
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
    setBusy(false);
  };

  return (
    <form className="cm-form" noValidate onSubmit={submit}>
      <input ref={nameRef} type="text" name="name" maxLength={60} placeholder={L("yourName")} autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
      <textarea ref={bodyRef} name="body" maxLength={2000} rows={parent ? 2 : 3} placeholder={L("yourComment")} required value={body} onChange={(e) => setBody(e.target.value)} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} />
      <div className="cm-row">
        <small className="muted">{parent ? "" : L("commentRules")}</small>
        <span>
          {onCancel ? <button type="button" className="btn ghost sm cm-cancel" onClick={onCancel}>{L("cancel")}</button> : null}
          <button className="btn sm" type="submit" disabled={busy}>{busy ? L("sending") : L("post")}</button>
        </span>
      </div>
      <div className={`cm-msg${msg ? (msg.ok ? " ok" : " bad") : ""}`} role="status">{msg?.text}</div>
    </form>
  );
}

function CommentItem({ c, kids, lang, slug, opened, reload }: { c: PublicComment; kids: PublicComment[]; lang: Lang; slug: string; opened: number; reload: () => void }) {
  const { now } = useSite();
  const [replying, setReplying] = useState(false);
  const L = (k: string) => translate(lang, k);
  return (
    <li className={`cm ${c.is_staff ? "staff" : ""}`} id={`c-${c.id}`}>
      <div className="av">{(c.name[0] || "?").toUpperCase()}</div>
      <div className="cm-main">
        <div className="cm-h"><b>{c.name}</b>{c.is_staff ? <span className="badge">{L("team")}</span> : null}
          <time dateTime={c.created_at}>{now ? timeAgo(lang, c.created_at, now) : fullDate(lang, c.created_at, {})}</time></div>
        <p>{c.body.split("\n").map((line, i) => <span key={i}>{i ? <br /> : null}{line}</span>)}</p>
        {!c.parent_id ? <button className="cm-reply" onClick={() => setReplying(true)}>↩ {L("reply")}</button> : null}
        {replying ? <CommentForm lang={lang} slug={slug} parent={c.id} opened={opened} onCancel={() => setReplying(false)} onDone={(ok) => ok && setTimeout(reload, 800)} /> : null}
        {kids.length ? <ul className="cm-kids">{kids.map((k) => <CommentItem key={k.id} c={k} kids={[]} lang={lang} slug={slug} opened={opened} reload={reload} />)}</ul> : null}
      </div>
    </li>
  );
}

export function Comments({ slug, lang }: { slug: string; lang: Lang }) {
  const L = (k: string, ...a: (string | number)[]) => translate(lang, k, ...a);
  const ref = useRef<HTMLElement>(null);
  const [data, setData] = useState<CommentsResponse | null | undefined>(undefined);
  const [opened] = useState(() => Date.now());

  const load = useCallback(async () => setData(await fetchComments(slug)), [slug]);

  // load when the reader gets near the end of the story (or arrives via #comments)
  useEffect(() => {
    if (!ref.current) return;
    if (location.hash === "#comments") { load().then(() => ref.current?.scrollIntoView()); return; }
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "600px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [load]);

  if (data === null) return null; // API unavailable — hide the section
  const top = data?.data.filter((c) => !c.parent_id) || [];
  const kids = (id: string) => data?.data.filter((c) => c.parent_id === id) || [];
  return (
    <section id="comments" className={data ? "comments" : undefined} ref={ref}>
      {data ? (
        <>
          <h2 className="rn-title">💬 {data.count ? L("commentsN", data.count) : L("comments")}</h2>
          {data.enabled === false ? <p className="muted">{L("commentsClosed")}</p> : <CommentForm lang={lang} slug={slug} opened={opened} onDone={(ok) => ok && setTimeout(load, 800)} />}
          {top.length ? (
            <ul className="cm-list">{top.map((c) => <CommentItem key={c.id} c={c} kids={kids(c.id)} lang={lang} slug={slug} opened={opened} reload={load} />)}</ul>
          ) : data.enabled !== false ? <p className="muted cm-empty">{L("beFirst")}</p> : null}
        </>
      ) : null}
    </section>
  );
}

/* ---------------------------------------------------------------- related */

function useRelated(slug: string, lang: Lang, cat: string) {
  const { pool } = useSite();
  const others = pool(lang).filter((i) => i.slug !== slug);
  return [...others.filter((i) => i.category === cat), ...others.filter((i) => i.category !== cat)].slice(0, 5);
}

export function ReadNext({ slug, lang, cat }: { slug: string; lang: Lang; cat: string }) {
  const { t } = useSite();
  const rel = useRelated(slug, lang, cat);
  if (!rel.length) return <section id="readNext" />;
  return (
    <section id="readNext">
      <h2 className="rn-title">{t("related")}</h2>
      <div className={`grid ${gridCls(Math.min(rel.length, 3))}`}>{rel.slice(0, 3).map((i) => <Card key={i.id} item={i} />)}</div>
    </section>
  );
}

export function ArticleSide({ slug, lang, cat }: { slug: string; lang: Lang; cat: string }) {
  const rel = useRelated(slug, lang, cat);
  return (
    <aside className="sidebar" id="articleSide">
      <RelatedWidget items={rel} />
      <MostRead lang={lang} exclude={slug} />
      <FollowWidget />
    </aside>
  );
}
