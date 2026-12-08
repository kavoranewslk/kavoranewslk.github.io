"use client";

import { marked } from "marked";
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { SITE } from "@/lib/config";
import { useStudio } from "../StudioContext";
import { fn, sb, uploadImage } from "../lib/sb";
import type { Article, Lang } from "../lib/types";
import { ago, articleUrl, autoSlug, CATS, errMsg, fmt, fromSL, imgUrl, slugify, statusOf, toSL, ytId, ytThumb } from "../lib/util";
import { Loading, Modal, Spin, useUI } from "../ui/UI";
import { UploadDialog } from "./VideoDialogs";

interface Form {
  title: string;
  slug: string;
  summary: string;
  body: string;
  lang: Lang;
  category: string;
  author_name: string;
  image_url: string;
  image_caption: string;
  yt: string;
  featured: boolean;
  breaking: boolean;
}

/** The persisted shape (what autosave stores and the DB receives). */
const collect = (f: Form) => ({
  title: f.title.trim(),
  slug: f.slug.trim(),
  summary: f.summary.trim(),
  body: f.body,
  lang: f.lang,
  category: f.category,
  author_name: f.author_name.trim() || "Kavora News",
  image_url: f.image_url.trim(),
  image_caption: f.image_caption.trim(),
  youtube_id: ytId(f.yt) || null,
  featured: f.featured,
  breaking: f.breaking,
});
type Collected = ReturnType<typeof collect>;

type Loose = { [K in keyof Collected | keyof Article]?: unknown };
const str = (v: unknown) => (typeof v === "string" ? v : "");
const fromData = (d: Loose, fallbackAuthor: string): Form => ({
  title: str(d.title) || "",
  slug: str(d.slug) || "",
  summary: str(d.summary) || "",
  body: str(d.body) || "",
  lang: (d.lang as Lang) || "si",
  category: str(d.category) || "local",
  author_name: str(d.author_name) || fallbackAuthor,
  image_url: str(d.image_url) || "",
  image_caption: str(d.image_caption) || "",
  yt: d.youtube_id ? `https://youtu.be/${d.youtube_id}` : "",
  featured: !!d.featured,
  breaking: !!d.breaking,
});

const md = (s: string) => marked.parse(s, { async: false }) as string;

export function Editor({ id }: { id: string | null }) {
  const { me, settings, rebuild, setDirty } = useStudio();
  const { toast, confirm, dialog } = useUI();
  const [orig, setOrig] = useState<Article | null>(null);
  const [state, setState] = useState<"loading" | "missing" | "ready">("loading");
  const [f, setF] = useState<Form | null>(null);
  const [date, setDate] = useState("");
  const [slugTouched, setSlugTouched] = useState(!!id);
  const [restore, setRestore] = useState<{ savedAt: number; data: Collected } | null>(null);
  const [tab, setTab] = useState<"w" | "p">("w");
  const [savedNote, setSavedNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const [over, setOver] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const autosaveT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastVid = useRef<string | null>(null);
  const draftKey = `kv-draft-${id || "new"}`;

  // load
  useEffect(() => {
    let live = true;
    (async () => {
      let a: Article | null = null;
      let form: Form;
      const author = me.display_name || "Kavora News";
      if (id) {
        const { data, error } = await sb().from("articles").select("*").eq("id", id).single();
        if (!live) return;
        if (error || !data) return setState("missing");
        a = data as Article;
        form = fromData(a, author);
      } else {
        form = fromData({ lang: settings.youtube?.default_lang || "si", category: "local", author_name: author }, author);
        const pre = sessionStorage.getItem("kv-prefill");
        if (pre) {
          try {
            form = fromData({ ...collect(form), ...JSON.parse(pre) }, author);
          } catch {
            /* ignore bad prefill */
          }
          sessionStorage.removeItem("kv-prefill");
        }
      }
      lastVid.current = ytId(form.yt);
      setOrig(a);
      setF(form);
      setDate(toSL(a?.published_at));
      try {
        const local = JSON.parse(localStorage.getItem(draftKey) || "null");
        if (local && local.savedAt > new Date(a?.updated_at || 0).getTime() && JSON.stringify(local.data) !== JSON.stringify(collect(form))) setRestore(local);
      } catch {
        /* ignore */
      }
      setState("ready");
      if (!id) setTimeout(() => titleRef.current?.focus(), 0);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const scheduleAutosave = useCallback(
    (next: Form) => {
      if (autosaveT.current) clearTimeout(autosaveT.current);
      autosaveT.current = setTimeout(() => {
        try {
          localStorage.setItem(draftKey, JSON.stringify({ savedAt: Date.now(), data: collect(next) }));
          setSavedNote("Autosaved on this device ✓");
        } catch {
          /* storage full */
        }
      }, 1200);
    },
    [draftKey],
  );
  useEffect(() => () => void (autosaveT.current && clearTimeout(autosaveT.current)), []);

  const update = (patch: Partial<Form>, opts: { slugEdit?: boolean } = {}) => {
    setF((cur) => {
      if (!cur) return cur;
      const next = { ...cur, ...patch };
      if (patch.title !== undefined && !slugTouched && !opts.slugEdit) next.slug = autoSlug(patch.title);
      scheduleAutosave(next);
      return next;
    });
    if (opts.slugEdit) setSlugTouched(true);
    setDirty(true);
  };

  // YouTube link → suggest the title
  const onYt = async (v: string) => {
    update({ yt: v });
    const vid = ytId(v);
    if (!vid || vid === lastVid.current) return;
    lastVid.current = vid;
    const o = await fn<{ title: string }>("oembed", { url: `https://www.youtube.com/watch?v=${vid}` });
    if (o.ok) setF((cur) => (cur && !cur.title.trim() ? { ...cur, title: o.title, slug: slugTouched ? cur.slug : autoSlug(o.title) } : cur));
  };

  /* ---------- markdown toolbar (operates on the textarea selection) ---------- */
  const syncBody = () => bodyRef.current && update({ body: bodyRef.current.value });
  const wrap = (pre: string, post = pre, ph = "text") => {
    const el = bodyRef.current;
    if (!el) return;
    const s = el.selectionStart;
    const e = el.selectionEnd;
    const sel = el.value.slice(s, e) || ph;
    el.setRangeText(pre + sel + post, s, e, "select");
    el.selectionStart = s + pre.length;
    el.selectionEnd = s + pre.length + sel.length;
    el.focus();
    syncBody();
  };
  const linePrefix = (p: string | ((i: number) => string)) => {
    const el = bodyRef.current;
    if (!el) return;
    const s = el.value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const e = el.selectionEnd;
    const chunk = el.value.slice(s, e) || "text";
    const out = chunk
      .split("\n")
      .map((l, i) => (typeof p === "function" ? p(i) : p) + l)
      .join("\n");
    el.setRangeText(out, s, e, "end");
    el.focus();
    syncBody();
  };
  const insertImage = () => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.onchange = async () => {
      const file = inp.files?.[0];
      if (!file) return;
      toast("Uploading image…");
      try {
        const u = await uploadImage(file);
        wrap(`\n![`, `](${u})\n`, "photo description");
      } catch (err) {
        toast(errMsg(err), "bad");
      }
    };
    inp.click();
  };
  const mdAction = (m: string) => {
    if (m === "b") wrap("**");
    else if (m === "i") wrap("*");
    else if (m === "h2") linePrefix("## ");
    else if (m === "h3") linePrefix("### ");
    else if (m === "q") linePrefix("> ");
    else if (m === "ul") linePrefix("- ");
    else if (m === "ol") linePrefix((i) => `${i + 1}. `);
    else if (m === "hr") wrap("\n\n---\n\n", "", "");
    else if (m === "a") {
      const u = prompt("Link URL:", "https://");
      if (u) wrap("[", `](${u})`, "link text");
    } else if (m === "img") insertImage();
  };

  /* ---------- cover image ---------- */
  async function setCover(file: File) {
    setCoverBusy(true);
    try {
      const u = await uploadImage(file);
      update({ image_url: u });
      toast("Image uploaded ✓", "ok");
    } catch (err) {
      toast("Upload failed: " + errMsg(err), "bad");
    }
    setCoverBusy(false);
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const file = e.dataTransfer.files[0];
    if (file) setCover(file);
  };

  /* ---------- save ---------- */
  async function save(status: "published" | "draft") {
    if (!f) return;
    const d = collect(f);
    if (d.title.length < 3) {
      toast("Please write a headline first", "bad");
      titleRef.current?.focus();
      return;
    }
    d.slug = slugify(d.slug || autoSlug(d.title)) || autoSlug(d.title);
    setF((cur) => (cur ? { ...cur, slug: d.slug } : cur));
    if (f.yt.trim() && !d.youtube_id) return toast("YouTube link is not valid", "bad");
    if (status === "published" && !d.summary)
      d.summary = d.body
        .replace(/[#*>\[\]()!_`-]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 180);
    const when = fromSL(date);
    const keepOld = orig?.status === "published" && orig.published_at && new Date(orig.published_at) <= new Date() ? orig.published_at : null;
    const payload = { ...d, status, published_at: status === "published" ? when || keepOld || new Date().toISOString() : when };
    setSaving(true);
    const res = id
      ? await sb().from("articles").update(payload).eq("id", id).select().single()
      : await sb()
          .from("articles")
          .insert({ ...payload, author_id: me.id })
          .select()
          .single();
    setSaving(false);
    if (res.error) {
      toast(res.error.code === "23505" ? "This link (slug) is already used by another article — change it." : res.error.message, "bad");
      return;
    }
    const saved = res.data as Article;
    setDirty(false);
    if (autosaveT.current) clearTimeout(autosaveT.current);
    localStorage.removeItem(draftKey);
    setRestore(null);
    const s = statusOf(saved);
    toast(s === "published" ? "Published! It's live on the website now ✓" : s === "scheduled" ? `Scheduled for ${fmt(saved.published_at)} ⏰` : "Draft saved ✓", "ok");
    if (status === "published" || orig?.status === "published") rebuild(true);
    if (!id) {
      location.hash = `#/edit/${saved.id}`;
      return;
    }
    setOrig(saved);
    setDate(toSL(saved.published_at));
    setSavedNote(`Saved ${fmt(new Date().toISOString())}`);
  }
  const saveRef = useRef(save);
  saveRef.current = save;

  // Ctrl/⌘ S
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current(orig?.status === "published" ? "published" : "draft");
      }
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [orig?.status]);

  if (state === "loading" || !f) {
    if (state === "missing")
      return (
        <div className="card">
          Article not found. <a href="#/articles">Back</a>
        </div>
      );
    return <Loading />;
  }

  const words = f.body.trim() ? f.body.trim().split(/\s+/).length : 0;
  const sumLen = f.summary.length;
  const vid = ytId(f.yt);
  const future = !!date && new Date(fromSL(date)!) > new Date();
  const st = orig ? statusOf(orig) : null;

  const preview = () => {
    const d = collect(f);
    dialog((close) => (
      <Modal title="Preview" onClose={close} width={820}>
        <div className="preview" style={{ border: 0, padding: 0, minHeight: 0 }}>
          {d.youtube_id ? (
            <div style={{ position: "relative", aspectRatio: "16/9", marginBottom: 14 }}>
              <iframe
                title="Video"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, borderRadius: 10 }}
                src={`https://www.youtube-nocookie.com/embed/${d.youtube_id}`}
                allowFullScreen
              />
            </div>
          ) : d.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imgUrl(d.image_url)} alt="" />
          ) : null}
          <h1 style={{ fontSize: 26, lineHeight: 1.35 }}>{d.title}</h1>
          <p className="muted" style={{ fontSize: 17 }}>
            {d.summary}
          </p>
          <div dangerouslySetInnerHTML={{ __html: md(d.body) }} />
        </div>
      </Modal>
    ));
  };

  const del = async () => {
    if (!(await confirm("Delete article?", "This removes the story from the website permanently."))) return;
    const { error } = await sb().from("articles").delete().eq("id", id!);
    if (error) return toast(error.message, "bad");
    setDirty(false);
    localStorage.removeItem(draftKey);
    toast("Deleted", "ok");
    rebuild(true);
    location.hash = "#/articles";
  };

  return (
    <>
      {restore && (
        <div className="note info">
          💾 An unsaved version from {ago(new Date(restore.savedAt).toISOString())} was found on this device.{" "}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              setF(fromData(restore.data, f.author_name));
              setSlugTouched(true);
              setRestore(null);
              setDirty(true);
            }}
          >
            Restore it
          </a>{" "}
          ·{" "}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              localStorage.removeItem(draftKey);
              setRestore(null);
            }}
          >
            Discard
          </a>
        </div>
      )}
      <div className="editor">
        <div>
          <div className="card">
            <input ref={titleRef} className="ed-title" type="text" placeholder="Headline · සිරස්තලය…" value={f.title} maxLength={300} onChange={(e) => update({ title: e.target.value })} />
            <div className="slug-row" style={{ marginTop: 8 }}>
              🔗 {SITE.url}/news/
              <input value={f.slug} spellCheck={false} onChange={(e) => update({ slug: e.target.value }, { slugEdit: true })} />
              .html
            </div>
            <label>
              Summary · සාරාංශය{" "}
              <span className="hint" style={{ display: "inline" }}>
                (shown on cards &amp; Google — ~160 chars)
              </span>
              <textarea rows={2} maxLength={400} placeholder="One or two sentences that sum up the story" value={f.summary} onChange={(e) => update({ summary: e.target.value })} />
            </label>
            <div className="wc" style={{ margin: "-8px 0 12px" }}>
              <span />
              <span style={{ color: sumLen > 200 ? "var(--warn)" : undefined }}>{sumLen} chars</span>
            </div>
            <div className="mdbar">
              {(
                [
                  ["b", <b key="b">B</b>, "Bold (Ctrl+B)"],
                  ["i", <i key="i">I</i>, "Italic (Ctrl+I)"],
                  ["h2", "H2", "Heading"],
                  ["h3", "H3", "Sub-heading"],
                  ["q", "❝", "Quote"],
                  ["ul", "•", "Bullet list"],
                  ["ol", "1.", "Numbered list"],
                  ["a", "🔗", "Link"],
                  ["img", "🖼", "Insert image"],
                  ["hr", "―", "Divider"],
                ] as const
              ).map(([k, label, title]) => (
                <button key={k} type="button" title={title} onClick={() => mdAction(k)} disabled={tab === "p"}>
                  {label}
                </button>
              ))}
              <span className="sp" />
              <button type="button" className={`tab ${tab === "w" ? "on" : ""}`} onClick={() => setTab("w")}>
                Write
              </button>
              <button type="button" className={`tab ${tab === "p" ? "on" : ""}`} onClick={() => setTab("p")}>
                Preview
              </button>
            </div>
            <textarea
              ref={bodyRef}
              className="md"
              hidden={tab === "p"}
              placeholder="Write the story here… (Markdown: **bold**, ## heading, - list)"
              value={f.body}
              onChange={(e) => update({ body: e.target.value })}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "b") {
                  e.preventDefault();
                  wrap("**");
                }
                if ((e.ctrlKey || e.metaKey) && e.key === "i") {
                  e.preventDefault();
                  wrap("*");
                }
              }}
            />
            {tab === "p" && <div className="preview" dangerouslySetInnerHTML={{ __html: md(f.body || "*Nothing to preview yet.*") }} />}
            <div className="wc">
              <span>
                {words} words · ~{Math.max(1, Math.round(words / 200))} min read
              </span>
              <span className="saved-note">{savedNote}</span>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="card">
            <h3>Publish</h3>
            <div className="status-line">
              Status: <span className={`pill ${st || "draft"}`}>{st || "new"}</span>{" "}
              {orig && st === "published" && (
                <a className="small" href={articleUrl(orig)} target="_blank" rel="noopener">
                  View ↗
                </a>
              )}
            </div>
            <label>
              Publish time (Sri Lanka)
              <input
                type="datetime-local"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setDirty(true);
                }}
              />
              <span className="hint">Empty = now. Future time = auto-scheduled ⏰</span>
            </label>
            <div className="pub-btns">
              <button className="btn primary" disabled={saving} onClick={() => save("published")}>
                {future ? "⏰ Schedule" : orig?.status === "published" ? "Update" : "Publish now"}
              </button>
              <button className="btn" disabled={saving} onClick={() => save("draft")}>
                Save draft
              </button>
              <button className="btn ghost" disabled={saving} onClick={preview}>
                Preview
              </button>
            </div>
            {id && me.role !== "writer" && (
              <button className="linkbtn" style={{ color: "var(--red)", marginTop: 8 }} onClick={del}>
                🗑 Delete article
              </button>
            )}
          </div>

          <div className="card">
            <h3>Details</h3>
            <div className="grid2">
              <label>
                Language
                <select value={f.lang} onChange={(e) => update({ lang: e.target.value as Lang })}>
                  <option value="si">සිංහල</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label>
                Category
                <select value={f.category} onChange={(e) => update({ category: e.target.value })}>
                  {Object.entries(CATS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.split(" · ")[0]}
                    </option>
                  ))}
                  {!CATS[f.category] && <option value={f.category}>{f.category}</option>}
                </select>
              </label>
            </div>
            <label>
              Author
              <input type="text" value={f.author_name} onChange={(e) => update({ author_name: e.target.value })} />
            </label>
            <label className="check">
              <input type="checkbox" checked={f.featured} onChange={(e) => update({ featured: e.target.checked })} /> ⭐ Featured (top story)
            </label>
            <label className="check">
              <input type="checkbox" checked={f.breaking} onChange={(e) => update({ breaking: e.target.checked })} /> ⚡ Breaking (ticker + 📣 app alert)
            </label>
          </div>

          <div className="card">
            <h3>Cover image</h3>
            <div
              className={`drop ${f.image_url ? "has" : ""} ${over ? "over" : ""}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={onDrop}
            >
              {coverBusy ? (
                <>
                  <Spin /> Uploading…
                </>
              ) : f.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imgUrl(f.image_url)} alt="" />
              ) : (
                <>
                  📷 Click or drop an image here
                  <br />
                  <span className="hint">JPG / PNG / WebP — auto-resized</span>
                </>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setCover(file);
                e.target.value = "";
              }}
            />
            <div className="img-acts">
              <input type="url" placeholder="…or paste image URL" value={f.image_url} onChange={(e) => update({ image_url: e.target.value })} />
            </div>
            <label style={{ margin: "8px 0 0" }}>
              Caption
              <input type="text" placeholder="Photo: …" value={f.image_caption} onChange={(e) => update({ image_caption: e.target.value })} />
            </label>
          </div>

          <div className="card">
            <h3>
              YouTube video <span className="pill yt">▶</span>
            </h3>
            <input type="url" placeholder="Paste YouTube link" value={f.yt} onChange={(e) => onYt(e.target.value)} />
            {vid ? (
              <div className="yt-prev">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ytThumb(vid)} alt="" />
                <span>
                  Video ID: <code>{vid}</code>
                  <br />
                  <a href={`https://youtu.be/${vid}`} target="_blank" rel="noopener">
                    Open ↗
                  </a>
                </span>
              </div>
            ) : f.yt.trim() ? (
              <p className="err">Not a valid YouTube link</p>
            ) : null}
            <span className="hint">The video plays at the top of the article.</span>
            <button
              className="btn yt sm block"
              style={{ marginTop: 10 }}
              onClick={() =>
                dialog((close) => (
                  <UploadDialog
                    onClose={close}
                    title={f.title}
                    description={f.summary}
                    onDone={(v) => {
                      lastVid.current = v;
                      update({ yt: `https://youtu.be/${v}` });
                    }}
                  />
                ))
              }
            >
              ⬆ Upload a new video to YouTube
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
