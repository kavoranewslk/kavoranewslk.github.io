"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useStudio } from "../StudioContext";
import { sb } from "../lib/sb";
import { ago, fromSL, nf, toSL, ytThumb } from "../lib/util";
import { Loading, Modal, Spin, useUI } from "../ui/UI";
import { TabError, type TabProps } from "./Channel";
import { LANGS } from "./Details";
import { ThumbDialog } from "./ThumbMaker";
import { api, dur, errText, loadChannel, loadPlaylists, loadUploads, PrivPill, S, useYt, YtErr, type YtPlaylist, type YtVideo } from "./yt";

const YT_CATEGORIES: [string, string][] = [
  ["25", "News & Politics"],
  ["22", "People & Blogs"],
  ["17", "Sports"],
  ["28", "Science & Technology"],
  ["24", "Entertainment"],
  ["27", "Education"],
  ["19", "Travel & Events"],
  ["10", "Music"],
];

export function ChannelVideos({ upload }: TabProps) {
  const { toast, confirm, dialog } = useUI();
  const { settings } = useStudio();
  const [n, setN] = useState(0);
  const { data, error, loading, reload } = useYt(() => loadUploads(), [n]);
  const [list, setList] = useState<YtVideo[]>([]);
  const [q, setQ] = useState("");
  const [f, setF] = useState("");
  const [more, setMore] = useState(false);
  const [, bump] = useState(0);

  useEffect(() => {
    if (data) setList([...data]);
  }, [data]);

  const shown = useMemo(
    () => list.filter((v) => (!q || v.snippet.title.toLowerCase().includes(q.toLowerCase())) && (!f || v.status?.privacyStatus === f)),
    [list, q, f],
  );

  if (loading && !list.length) return <Loading />;
  if (error) return <TabError e={error} retry={reload} />;

  const refreshAll = async () => {
    S.uploads = null;
    try {
      await loadChannel();
    } catch (e) {
      toast(errText(e), "bad");
    }
    setN((x) => x + 1);
  };
  const loadMore = async () => {
    setMore(true);
    try {
      setList([...(await loadUploads(true))]);
    } catch (e) {
      toast(errText(e), "bad");
    } finally {
      setMore(false);
    }
  };

  const toSite = async (v: YtVideo) => {
    const { data: ex } = await sb().from("videos").select("id,visible").eq("youtube_id", v.id).maybeSingle();
    const row: Record<string, unknown> = {
      youtube_id: v.id,
      title: v.snippet.title,
      description: v.snippet.description || "",
      thumbnail: v.snippet.thumbnails?.high?.url || ytThumb(v.id),
      lang: (v.snippet.defaultLanguage || settings.youtube?.default_lang || "si").slice(0, 2) === "en" ? "en" : "si",
      visible: true,
      published_at: v.snippet.publishedAt,
    };
    if (!ex) row.source = "channel";
    const { error: er } = await sb().from("videos").upsert(row, { onConflict: "youtube_id" });
    if (er) toast(er.message, "bad");
    else {
      toast(ex ? "Updated on the website ✓" : "Added to the website ✓", "ok");
      dispatchEvent(new Event("kv-videos-changed"));
    }
  };

  const del = async (v: YtVideo) => {
    const ok = await confirm(
      "Delete video from YouTube?",
      <>
        <b>{v.snippet.title}</b>
        <br />
        <br />
        This permanently deletes the video, its views and comments from YouTube. <b>This can&apos;t be undone.</b>
      </>,
      "Delete forever",
    );
    if (!ok) return;
    try {
      await api(`videos?id=${encodeURIComponent(v.id)}`, { method: "DELETE" });
      await sb().from("videos").delete().eq("youtube_id", v.id);
      S.uploads = (S.uploads || []).filter((x) => x.id !== v.id);
      setList((l) => l.filter((x) => x.id !== v.id));
      toast("Video deleted", "ok");
    } catch (e) {
      toast(errText(e), "bad");
    }
  };

  const total = list.length;
  return (
    <>
      <div className="toolbar">
        <button className="btn yt" onClick={upload}>
          ⬆ Upload video
        </button>
        <button className="btn" onClick={refreshAll}>
          ↻ Refresh
        </button>
        <input type="search" placeholder="Search your videos…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={f} onChange={(e) => setF(e.target.value)}>
          <option value="">All</option>
          <option value="public">🌐 Public</option>
          <option value="unlisted">🔗 Unlisted</option>
          <option value="private">🔒 Private / scheduled</option>
        </select>
        <span className="muted small">
          {total} video{total === 1 ? "" : "s"}
        </span>
      </div>
      <div className="vgrid">
        {shown.length ? (
          shown.map((v) => (
            <div className="vitem" key={v.id}>
              <div className="vt">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.snippet.thumbnails?.medium?.url || ""} alt="" loading="lazy" />
                <PrivPill v={v} abs />
                <span className="dur">{dur(v.contentDetails?.duration)}</span>
              </div>
              <div className="vb">
                <b title={v.snippet.title}>{v.snippet.title}</b>
                <span className="small muted">
                  👁 {nf(v.statistics?.viewCount, 1e3)} · 👍 {nf(v.statistics?.likeCount, 1e3)} · 💬 {nf(v.statistics?.commentCount, 1e3)} · {ago(v.snippet.publishedAt)}
                </span>
                <div className="vacts">
                  <button
                    className="btn sm"
                    onClick={() => dialog((close) => <EditVideoDialog v={v} onClose={close} onSaved={() => setList((l) => [...l])} />)}
                  >
                    ✏️ Edit
                  </button>
                  <button
                    className="btn sm"
                    title="Thumbnail"
                    onClick={() => dialog((close) => <ThumbDialog video={v} onClose={close} onSet={() => bump((x) => x + 1)} />)}
                  >
                    🖼
                  </button>
                  <button className="btn sm" title="Show on website" onClick={() => toSite(v)}>
                    🌐
                  </button>
                  <a className="btn sm ghost" href={`https://youtu.be/${v.id}`} target="_blank" rel="noopener">
                    ↗
                  </a>
                  <button className="btn sm danger" title="Delete from YouTube" onClick={() => del(v)}>
                    🗑
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="card empty" style={{ gridColumn: "1/-1" }}>
            <b>🎬</b>
            {total ? "No videos match." : "No videos on the channel yet."}
          </div>
        )}
      </div>
      {S.upNext && (
        <div style={{ textAlign: "center", marginTop: 14 }}>
          <button className="btn" onClick={loadMore} disabled={more}>
            {more ? <Spin /> : "Load more"}
          </button>
        </div>
      )}
    </>
  );
}

/* ---------------- Edit video ---------------- */
function EditVideoDialog({ v, onClose, onSaved }: { v: YtVideo; onClose(): void; onSaved(): void }) {
  const { toast, dialog } = useUI();
  const { settings } = useStudio();
  const sn = v.snippet;
  const stt = v.status || {};
  const canSchedule = stt.privacyStatus === "private";
  const [title, setTitle] = useState(sn.title || "");
  const [desc, setDesc] = useState(sn.description || "");
  const [tags, setTags] = useState((sn.tags || []).join(", "));
  const [priv, setPriv] = useState(stt.privacyStatus || "public");
  const [sch, setSch] = useState(stt.publishAt ? toSL(stt.publishAt) : "");
  const [cat, setCat] = useState(sn.categoryId || "25");
  const [lang, setLang] = useState((sn.defaultLanguage || settings.youtube?.default_lang || "si").slice(0, 2));
  const [thumb, setThumb] = useState(sn.thumbnails?.medium?.url || "");
  const [site, setSite] = useState(false);
  const [pls, setPls] = useState<YtPlaylist[] | null>(null);
  const [plErr, setPlErr] = useState(false);
  const [member, setMember] = useState<Record<string, string | null>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<ReactNode>(null);

  useEffect(() => {
    sb()
      .from("videos")
      .select("id")
      .eq("youtube_id", v.id)
      .maybeSingle()
      .then(({ data }) => setSite(!!data));
    (async () => {
      try {
        const all = (await loadPlaylists()).slice(0, 25);
        const res = await Promise.all(
          all.map((p) =>
            api<{ items?: { id: string }[] }>(`playlistItems?part=id&playlistId=${p.id}&videoId=${v.id}`)
              .then((r) => [p.id, r.items?.[0]?.id || null] as const)
              .catch(() => [p.id, null] as const),
          ),
        );
        const m = Object.fromEntries(res);
        setMember(m);
        setChecked(Object.fromEntries(res.map(([id, it]) => [id, !!it])));
        setPls(all);
      } catch {
        setPlErr(true);
      }
    })();
  }, [v.id]);

  const tagList = tags
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const tagLen = tagList.join(",").length;

  const save = async () => {
    const t = title.trim();
    if (!t) return toast("Title is required", "bad");
    if (/[<>]/.test(t + desc)) return toast("Title/description can't contain < or >", "bad");
    if (tagLen > 500) return toast("Tags are too long (max 500 characters)", "bad");
    setBusy(true);
    setMsg(null);
    try {
      const status: Record<string, unknown> = {
        privacyStatus: priv,
        selfDeclaredMadeForKids: stt.madeForKids ?? false,
        embeddable: stt.embeddable ?? true,
        publicStatsViewable: stt.publicStatsViewable ?? true,
        license: stt.license || "youtube",
      };
      if (priv === "private" && canSchedule && sch) {
        const at = fromSL(sch)!;
        if (new Date(at) <= new Date()) throw new Error("Schedule time must be in the future");
        status.publishAt = at;
      }
      const snippet = {
        title: t,
        description: desc,
        tags: tagList,
        categoryId: cat,
        defaultLanguage: lang || undefined,
        defaultAudioLanguage: sn.defaultAudioLanguage || lang || undefined,
      };
      const r = await api<{ snippet?: YtVideo["snippet"]; status?: YtVideo["status"] }>("videos?part=snippet,status", {
        method: "PUT",
        body: JSON.stringify({ id: v.id, snippet, status }),
      });
      Object.assign(v.snippet, r.snippet || snippet);
      v.status = { ...(v.status || {}), ...((r.status || status) as YtVideo["status"]) };
      // playlists diff
      for (const p of pls || []) {
        const want = !!checked[p.id];
        const item = member[p.id];
        if (want && !item)
          await api("playlistItems?part=snippet", {
            method: "POST",
            body: JSON.stringify({ snippet: { playlistId: p.id, resourceId: { kind: "youtube#video", videoId: v.id } } }),
          });
        if (!want && item) await api(`playlistItems?id=${item}`, { method: "DELETE" });
      }
      if (site) {
        await sb()
          .from("videos")
          .upsert({ youtube_id: v.id, title: t, description: desc, visible: priv !== "private" }, { onConflict: "youtube_id" });
        dispatchEvent(new Event("kv-videos-changed"));
      }
      S.playlists = null;
      toast("Video updated on YouTube ✓", "ok");
      onSaved();
      onClose();
    } catch (er) {
      setMsg(<YtErr e={er} />);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="✏️ Edit video"
      onClose={onClose}
      width={980}
      busy={busy}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={save} disabled={busy}>
            {busy ? "Saving…" : "💾 Save to YouTube"}
          </button>
        </>
      }
    >
      <div className="ev">
        <div className="ev-l">
          <label>
            Title <span className="hint">{title.length}/100</span>
            <input type="text" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Description <span className="hint">{desc.length}/5000</span>
            <textarea rows={10} maxLength={5000} value={desc} onChange={(e) => setDesc(e.target.value)} />
          </label>
          <label>
            Tags{" "}
            <span className="hint">
              comma separated · <span style={tagLen > 500 ? { color: "var(--red)" } : undefined}>{tagLen}/500</span>
            </span>
            <input type="text" value={tags} onChange={(e) => setTags(e.target.value)} />
          </label>
        </div>
        <div className="ev-r">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumb} alt="" className="ev-th" />
          <button className="btn block sm" onClick={() => dialog((close) => <ThumbDialog video={v} onClose={close} onSet={setThumb} />)}>
            🖼 Change thumbnail
          </button>
          <label style={{ marginTop: 12 }}>
            Visibility
            <select value={priv} onChange={(e) => setPriv(e.target.value)}>
              <option value="public">🌐 Public</option>
              <option value="unlisted">🔗 Unlisted</option>
              <option value="private">🔒 Private</option>
            </select>
          </label>
          {canSchedule && priv === "private" && (
            <label>
              Schedule publish (Sri Lanka time)
              <input type="datetime-local" value={sch} onChange={(e) => setSch(e.target.value)} />
              <span className="hint">Leave empty to keep private</span>
            </label>
          )}
          <label>
            Category
            <select value={cat} onChange={(e) => setCat(e.target.value)}>
              {YT_CATEGORIES.map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Language
            <select value={lang} onChange={(e) => setLang(e.target.value)}>
              <option value="">—</option>
              {LANGS.map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <div className="small" style={{ fontWeight: 700, color: "var(--ink-2)", marginBottom: 6 }}>
            Playlists
          </div>
          <div className="ev-pl">
            {plErr ? (
              <span className="muted small">Couldn&apos;t load playlists</span>
            ) : !pls ? (
              <Spin />
            ) : pls.length ? (
              pls.map((p) => (
                <label className="check" key={p.id}>
                  <input type="checkbox" checked={!!checked[p.id]} onChange={(e) => setChecked((c) => ({ ...c, [p.id]: e.target.checked }))} /> {p.snippet.title}
                </label>
              ))
            ) : (
              <span className="muted small">No playlists yet — create them in the Playlists tab.</span>
            )}
          </div>
          <label className="check" style={{ marginTop: 10 }}>
            <input type="checkbox" checked={site} onChange={(e) => setSite(e.target.checked)} /> Also update on the website
          </label>
        </div>
      </div>
      {msg && (
        <div className="note" style={{ marginTop: 10 }}>
          {msg}
        </div>
      )}
    </Modal>
  );
}
