"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SITE } from "@/lib/config";
import { useStudio } from "../StudioContext";
import { API_ENABLE_URL, dropTokens, googleToken, multipart, UPLOAD_FOOTER, YT_FULL, YT_KIT, ytApi, type YtError } from "../lib/google";
import { fn, sb } from "../lib/sb";
import type { Lang } from "../lib/types";
import { CATS, errMsg, ytId, ytThumb } from "../lib/util";
import { Modal, Spin, useUI } from "../ui/UI";

/* =====================================================
   Add a YouTube video to the website by link
   ===================================================== */
export function AddVideoDialog({ onClose, onDone }: { onClose(): void; onDone?(): void }) {
  const { settings } = useStudio();
  const { toast } = useUI();
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [lang, setLang] = useState<Lang>(settings.youtube?.default_lang || "si");
  const [cat, setCat] = useState("local");
  const [feat, setFeat] = useState(false);
  const [info, setInfo] = useState<{ loading?: boolean; ok?: boolean; title?: string; author?: string; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const id = ytId(url);

  useEffect(() => {
    if (!id) {
      setInfo(null);
      return;
    }
    setInfo({ loading: true });
    let live = true;
    const t = setTimeout(async () => {
      const r = await fn<{ title: string; author: string }>("oembed", { url: `https://www.youtube.com/watch?v=${id}` });
      if (!live) return;
      setInfo(r.ok ? { ok: true, title: r.title, author: r.author } : { ok: false, error: r.error });
      if (r.ok) setTitle((t0) => t0 || r.title);
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [id]);

  async function add() {
    if (!id) return toast("Paste a valid YouTube link", "bad");
    setBusy(true);
    const { error } = await sb()
      .from("videos")
      .upsert(
        {
          youtube_id: id,
          title: title.trim() || info?.title || "Video",
          thumbnail: ytThumb(id),
          lang,
          category: cat,
          featured: feat,
          source: "manual",
          visible: true,
          published_at: new Date().toISOString(),
        },
        { onConflict: "youtube_id" },
      );
    setBusy(false);
    if (error) return toast(error.message, "bad");
    onClose();
    toast("Video added — it's on the website now ✓", "ok");
    onDone?.();
  }

  return (
    <Modal
      title="Add YouTube video"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" onClick={add} disabled={busy}>
            Add to website
          </button>
        </>
      }
    >
      <label>
        YouTube link
        <input type="url" autoFocus placeholder="https://www.youtube.com/watch?v=…" value={url} onChange={(e) => setUrl(e.target.value)} />
      </label>
      {id ? (
        <div className="yt-prev">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ytThumb(id)} alt="" />
          {info?.loading ? (
            <Spin />
          ) : info?.ok ? (
            <span>
              {info.title}
              <br />
              <span className="muted">{info.author}</span>
            </span>
          ) : (
            <span>⚠ {info?.error}</span>
          )}
        </div>
      ) : url ? (
        <p className="err">Not a valid YouTube link</p>
      ) : null}
      <label>
        Title
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <div className="grid2">
        <label>
          Language
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            <option value="si">සිංහල</option>
            <option value="en">English</option>
          </select>
        </label>
        <label>
          Category
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            {Object.entries(CATS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.split(" · ")[0]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={feat} onChange={(e) => setFeat(e.target.checked)} /> ⭐ Featured
      </label>
    </Modal>
  );
}

/* =====================================================
   Upload a video to YouTube (Google OAuth, resumable upload)
   ===================================================== */
interface UploadedVideo {
  id: string;
  status?: { uploadStatus?: string; privacyStatus?: string };
}

export function UploadDialog({ onClose, title = "", description = "", onDone }: { onClose(): void; title?: string; description?: string; onDone?(videoId: string): void }) {
  const { settings } = useStudio();
  const { toast, dialog } = useUI();
  const clientId = settings.youtube?.google_client_id;
  const [file, setFile] = useState<File | null>(null);
  const [t, setT] = useState(title ? (title.length > 84 ? title.slice(0, 84) : title) + " | Kavora News" : "");
  const [desc, setDesc] = useState(`${description ? "📰 " + description + "\n\n" : ""}${UPLOAD_FOOTER}`);
  const [priv, setPriv] = useState("public");
  const [tags, setTags] = useState(
    "Kavora News, කවෝරා පුවත්, Sri Lanka news, Sinhala news, ශ්‍රී ලංකා පුවත්, සිංහල පුවත්, lanka news, news sinhala, අද පුවත්",
  );
  const [toSite, setToSite] = useState(true);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState<{ p: number; txt: string } | null>(null);

  if (!clientId)
    return (
      <Modal
        title="Upload to YouTube — setup needed"
        onClose={onClose}
        footer={
          <>
            <button className="btn" onClick={onClose}>
              Close
            </button>
            <a className="btn primary" href="#/settings" onClick={onClose}>
              Open Settings
            </a>
          </>
        }
      >
        <div className="note">
          To upload videos straight from Studio, YouTube needs a <b>Google OAuth Client ID</b> (free). It takes about 10 minutes, one time only.
        </div>
        <p>
          Go to <b>Settings → YouTube</b> and paste your <b>Google OAuth Client ID</b>. The step-by-step guide is right there.
        </p>
        <p className="muted small">Until then you can upload on youtube.com / YouTube Studio as usual — new channel videos are imported automatically, or use “Add video by link”.</p>
      </Modal>
    );

  async function go() {
    if (!file) return toast("Choose a video file", "bad");
    if (!t.trim()) return toast("Write a title", "bad");
    let token: string;
    try {
      token = await googleToken(clientId!);
    } catch (e) {
      return toast(errMsg(e), "bad");
    }
    setBusy(true);
    setProg({ p: 0, txt: "Starting upload…" });
    const lang = settings.youtube?.default_lang || "si";
    const meta = {
      snippet: { title: t.trim(), description: desc, tags: tags.split(",").map((x) => x.trim()).filter(Boolean), categoryId: "25", defaultLanguage: lang },
      status: { privacyStatus: priv, selfDeclaredMadeForKids: false, embeddable: true },
    };
    try {
      const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": file.type || "video/*",
          "X-Upload-Content-Length": String(file.size),
        },
        body: JSON.stringify(meta),
      });
      if (!init.ok) {
        const j = await init.json().catch(() => ({}));
        throw new Error(j.error?.message || `YouTube error ${init.status}`);
      }
      const loc = init.headers.get("Location");
      if (!loc) throw new Error("YouTube did not return an upload URL");
      const video = await new Promise<UploadedVideo>((res, rej) => {
        const x = new XMLHttpRequest();
        x.open("PUT", loc);
        x.setRequestHeader("Authorization", `Bearer ${token}`);
        x.setRequestHeader("Content-Type", file.type || "video/*");
        const t0 = Date.now();
        x.upload.onprogress = (e) => {
          if (!e.lengthComputable) return;
          const p = e.loaded / e.total;
          const sp = e.loaded / ((Date.now() - t0) / 1000);
          setProg({
            p,
            txt: `${(p * 100).toFixed(0)}% · ${(e.loaded / 1048576).toFixed(1)} / ${(e.total / 1048576).toFixed(1)} MB · ${sp > 0 ? Math.ceil((e.total - e.loaded) / sp / 60) : "?"} min left`,
          });
        };
        x.onload = () => (x.status >= 200 && x.status < 300 ? res(JSON.parse(x.responseText)) : rej(new Error(`Upload failed (${x.status}): ${x.responseText.slice(0, 200)}`)));
        x.onerror = () => rej(new Error("Network error during upload"));
        x.send(file);
      });
      setProg({ p: 1, txt: "✓ Uploaded! YouTube is now processing the video." });
      if (toSite) {
        await sb()
          .from("videos")
          .upsert(
            { youtube_id: video.id, title: t.trim(), description: desc, thumbnail: ytThumb(video.id), lang, source: "upload", visible: priv !== "private", published_at: new Date().toISOString() },
            { onConflict: "youtube_id" },
          );
      }
      setBusy(false);
      onClose();
      const vst = video.status?.uploadStatus;
      const vpriv = video.status?.privacyStatus;
      dialog((close) => (
        <Modal
          title="Uploaded to YouTube ✓"
          onClose={close}
          footer={
            <button className="btn primary" onClick={close}>
              Done
            </button>
          }
        >
          <p>
            <b>{t}</b>
          </p>
          <p>
            Video ID: <code>{video.id}</code> ·{" "}
            <a href={`https://youtu.be/${video.id}`} target="_blank" rel="noopener">
              Open on YouTube ↗
            </a>
          </p>
          <p className="muted small">
            Status: {vst || "uploaded"} · {vpriv || ""}. HD versions can take a few minutes to process.
          </p>
          {vpriv === "private" && priv !== "private" && (
            <div className="note">
              YouTube set this video to <b>private</b> — this happens until your Google Cloud app passes Google&apos;s audit. You can make it public in YouTube Studio.
            </div>
          )}
        </Modal>
      ));
      onDone?.(video.id);
    } catch (e) {
      setBusy(false);
      const m = errMsg(e);
      setProg((p) => ({ p: p?.p || 0, txt: "✖ " + m }));
      toast(m, "bad");
      if (/auth|token|credential/i.test(m)) dropTokens();
    }
  }

  return (
    <Modal
      title="Upload video to YouTube"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn yt" onClick={go} disabled={busy}>
            ⬆ Upload
          </button>
        </>
      }
    >
      <div className="note info">
        You&apos;ll be asked to sign in with the Google account that owns the <b>Kavora News YouTube channel</b>.
      </div>
      <label>
        Video file
        <input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
      </label>
      <label>
        Title
        <input type="text" maxLength={100} placeholder="සිරස්තලය | Kavora News" value={t} onChange={(e) => setT(e.target.value)} />
      </label>
      <label>
        Description
        <textarea rows={6} maxLength={5000} value={desc} onChange={(e) => setDesc(e.target.value)} />
      </label>
      <div className="grid2">
        <label>
          Privacy
          <select value={priv} onChange={(e) => setPriv(e.target.value)}>
            <option value="public">Public</option>
            <option value="unlisted">Unlisted</option>
            <option value="private">Private</option>
          </select>
        </label>
        <label>
          Tags (comma separated)
          <input type="text" value={tags} onChange={(e) => setTags(e.target.value)} />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={toSite} onChange={(e) => setToSite(e.target.checked)} /> Also show this video on the website
      </label>
      {prog && (
        <div>
          <div className="progress">
            <i style={{ width: `${(prog.p * 100).toFixed(1)}%` }} />
          </div>
          <span className="small muted">{prog.txt}</span>
        </div>
      )}
    </Modal>
  );
}

/* =====================================================
   One-click channel setup (banner, description, watermark, playlists)
   ===================================================== */
interface LogLine {
  id: number;
  node: ReactNode;
  color?: string;
}

interface ChannelLite {
  id: string;
  snippet: { title: string };
  brandingSettings?: { channel?: Record<string, unknown>; image?: Record<string, unknown> };
}

export function YtSetupDialog({ onClose }: { onClose(): void }) {
  const { settings } = useStudio();
  const { toast } = useUI();
  const clientId = settings.youtube?.google_client_id!;
  const [opts, setOpts] = useState({ banner: true, details: true, watermark: true, playlists: true });
  const [log, setLog] = useState<LogLine[]>([]);
  const [busy, setBusy] = useState(false);
  const [ran, setRan] = useState(false);
  const seq = useRef(0);

  const add = (node: ReactNode, color?: string) => {
    const id = ++seq.current;
    setLog((l) => [...l, { id, node, color }]);
    return {
      ok: (n: ReactNode) => setLog((l) => l.map((x) => (x.id === id ? { ...x, node: <>✅ {n}</>, color: "var(--ok)" } : x))),
      bad: (n: ReactNode) => setLog((l) => l.map((x) => (x.id === id ? { ...x, node: <>❌ {n}</>, color: "var(--red)" } : x))),
      set: (n: ReactNode) => setLog((l) => l.map((x) => (x.id === id ? { ...x, node: n } : x))),
    };
  };

  async function run() {
    let token: string;
    try {
      token = await googleToken(clientId, YT_FULL);
    } catch (e) {
      return toast(errMsg(e), "bad");
    }
    setBusy(true);
    setLog([]);
    const disabled = (e: unknown) => (e as YtError)?.message === "API_DISABLED";
    try {
      let li = add("⏳ Checking channel…");
      const r = await ytApi<{ items?: ChannelLite[] }>(token, "channels?part=id,snippet,brandingSettings&mine=true");
      const ch = r.items?.[0];
      if (!ch) throw new Error("This Google account has no YouTube channel. Sign in with the channel's account.");
      if (ch.id !== YT_KIT.channelId && !confirm(`You signed in to “${ch.snippet.title}” (${ch.id}), not @kavoranewstv. Continue with this channel?`))
        throw new Error("Cancelled — sign in with the @kavoranewstv account.");
      li.ok(
        <>
          Channel: <b>{ch.snippet.title}</b>
        </>,
      );

      let bannerUrl: string | null = null;
      if (opts.banner) {
        li = add("⏳ Uploading banner…");
        try {
          const img = await fetch(YT_KIT.banner).then((x) => x.blob());
          const b = await ytApi<{ url: string }>(token, "channelBanners/insert?uploadType=media", { method: "POST", upload: true, body: img, headers: { "Content-Type": img.type || "image/jpeg" } });
          bannerUrl = b.url;
          li.ok("Banner uploaded");
        } catch (e) {
          if (disabled(e)) throw e;
          li.bad("Banner: " + errMsg(e));
        }
      }
      if (opts.details || bannerUrl) {
        li = add("⏳ Updating description & settings…");
        try {
          const bs = ch.brandingSettings || {};
          const channel: Record<string, unknown> = { ...(bs.channel || {}) };
          if (opts.details) Object.assign(channel, { description: YT_KIT.description, keywords: YT_KIT.keywords, country: "LK", defaultLanguage: "si" });
          const image = { ...(bs.image || {}), ...(bannerUrl ? { bannerExternalUrl: bannerUrl } : {}) };
          const body = { id: ch.id, brandingSettings: { channel, ...(Object.keys(image).length ? { image } : {}) } };
          await ytApi(token, "channels?part=brandingSettings", { method: "PUT", body: JSON.stringify(body) });
          li.ok(`${opts.details ? "Description, keywords, country & language saved" : ""}${bannerUrl ? (opts.details ? " + banner applied" : "Banner applied") : ""}`);
        } catch (e) {
          if (disabled(e)) throw e;
          li.bad("Settings: " + errMsg(e));
        }
      }
      if (opts.watermark) {
        li = add("⏳ Setting video watermark…");
        try {
          const img = await fetch(YT_KIT.watermark).then((x) => x.blob());
          const m = multipart({ timing: { type: "offsetFromStart", offsetMs: 0, durationMs: 0 }, position: { type: "corner", cornerPosition: "bottomRight" } }, img);
          await ytApi(token, `watermarks/set?channelId=${ch.id}&uploadType=multipart`, { method: "POST", upload: true, body: m.body, headers: { "Content-Type": m.contentType } });
          li.ok("Watermark set");
        } catch (e) {
          if (disabled(e)) throw e;
          li.bad("Watermark: " + errMsg(e) + " — set it manually in YouTube Studio → Customization → Branding");
        }
      }
      if (opts.playlists) {
        li = add("⏳ Creating playlists…");
        try {
          const have = new Set(((await ytApi<{ items?: { snippet: { title: string } }[] }>(token, "playlists?part=snippet&mine=true&maxResults=50")).items || []).map((x) => x.snippet.title));
          let n = 0;
          for (const [title, description] of YT_KIT.playlists) {
            if (have.has(title)) continue;
            await ytApi(token, "playlists?part=snippet,status", {
              method: "POST",
              body: JSON.stringify({ snippet: { title, description, defaultLanguage: "si" }, status: { privacyStatus: "public" } }),
            });
            n++;
            li.set(`⏳ Creating playlists… ${n}`);
          }
          li.ok(n ? `${n} playlist(s) created` : "Playlists already exist");
        } catch (e) {
          if (disabled(e)) throw e;
          li.bad("Playlists: " + errMsg(e));
        }
      }
      add(
        <>
          <b>Almost done!</b> YouTube doesn&apos;t allow these through the API — do them in{" "}
          <a href={`https://studio.youtube.com/channel/${ch.id}/editing/images`} target="_blank" rel="noopener">
            YouTube Studio → Customization
          </a>{" "}
          (2 min):
        </>,
      );
      add(
        <>
          🖼 <b>Profile picture</b> → Branding → Picture →{" "}
          <a href={YT_KIT.profile} download>
            download kavora-youtube-profile-800.png
          </a>
        </>,
      );
      add(
        <>
          🔗 <b>Links</b> → Basic info → Links → Website: <code>{SITE.url}</code> · Contact email: <code>{SITE.email}</code>
        </>,
      );
      toast("YouTube channel set up ✓", "ok");
      dispatchEvent(new Event("kv-channel-changed"));
    } catch (e) {
      if (disabled(e))
        add(
          <>
            ❌ <b>YouTube Data API v3 is not enabled</b> in your Google Cloud project.{" "}
            <a href={API_ENABLE_URL} target="_blank" rel="noopener">
              Open it → click ENABLE
            </a>
            , wait 2 minutes, then try again.
          </>,
          "var(--red)",
        );
      else add("❌ " + errMsg(e), "var(--red)");
    } finally {
      setBusy(false);
      setRan(true);
    }
  }

  const box = (k: keyof typeof opts, label: string) => (
    <label className="check">
      <input type="checkbox" checked={opts[k]} onChange={(e) => setOpts((o) => ({ ...o, [k]: e.target.checked }))} /> {label}
    </label>
  );

  return (
    <Modal
      title="⚡ Auto-setup YouTube channel"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Close
          </button>
          <button className="btn yt" onClick={run} disabled={busy}>
            {ran ? "↻ Run again" : "⚡ Start setup"}
          </button>
        </>
      }
    >
      <div className="note info">
        Studio will set up <b>@kavoranewstv</b> automatically using the YouTube API. Sign in with the Google account that owns the channel and click <b>Allow</b>.
      </div>
      {box("banner", "Banner image (2560×1440)")}
      {box("details", "Channel description, keywords, country (Sri Lanka), language (Sinhala)")}
      {box("watermark", "Video watermark (subscribe logo on every video)")}
      {box("playlists", "6 playlists (Daily News, Breaking, World, Sports, Tech, Special Reports)")}
      <ol className="small" style={{ paddingLeft: 18, margin: "12px 0 0", lineHeight: 1.8 }}>
        {log.map((l) => (
          <li key={l.id} style={l.color ? { color: l.color } : undefined}>
            {l.node}
          </li>
        ))}
      </ol>
    </Modal>
  );
}
