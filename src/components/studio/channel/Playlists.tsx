"use client";

import { useCallback, useEffect, useState } from "react";
import { YT_KIT } from "../lib/google";
import { Loading, Modal, Spin, useUI } from "../ui/UI";
import { TabError, type TabProps } from "./Channel";
import { api, errText, loadPlaylists, loadUploads, S, useYt, YtErr, type Thumbs, type YtPlaylist, type YtVideo } from "./yt";

export function Playlists(_: TabProps) {
  const { toast, confirm, dialog } = useUI();
  const [n, setN] = useState(0);
  const { data: pls, error, loading, reload } = useYt(() => loadPlaylists(true), [n]);
  const [kitBusy, setKitBusy] = useState("");
  const again = () => {
    S.playlists = null;
    setN((x) => x + 1);
  };

  if (loading) return <Loading />;
  if (error || !pls) return <TabError e={error} retry={reload} />;

  const have = new Set(pls.map((p) => p.snippet.title));
  const missing = YT_KIT.playlists.filter(([t]) => !have.has(t));

  const createKit = async () => {
    try {
      for (const [i, [title, description]] of missing.entries()) {
        setKitBusy(`Creating ${i + 1}/${missing.length}…`);
        await api("playlists?part=snippet,status", {
          method: "POST",
          body: JSON.stringify({ snippet: { title, description, defaultLanguage: "si" }, status: { privacyStatus: "public" } }),
        });
      }
      toast("Playlists created ✓", "ok");
    } catch (er) {
      toast(errText(er), "bad");
    }
    setKitBusy("");
    again();
  };

  const del = async (p: YtPlaylist) => {
    const ok = await confirm(
      "Delete playlist?",
      <>
        <b>{p.snippet.title}</b> will be deleted from YouTube. The videos themselves are <b>not</b> deleted.
      </>,
      "Delete",
    );
    if (!ok) return;
    try {
      await api(`playlists?id=${p.id}`, { method: "DELETE" });
      toast("Playlist deleted", "ok");
      again();
    } catch (er) {
      toast(errText(er), "bad");
    }
  };

  return (
    <>
      <div className="toolbar">
        <button className="btn primary" onClick={() => dialog((close) => <PlaylistForm onClose={close} onDone={again} />)}>
          ＋ New playlist
        </button>
        {missing.length > 0 && (
          <button className="btn yt" disabled={!!kitBusy} onClick={createKit}>
            {kitBusy || `✨ Create ${missing.length} Kavora playlist${missing.length > 1 ? "s" : ""}`}
          </button>
        )}
        <span className="muted small">
          {pls.length} playlist{pls.length === 1 ? "" : "s"} · empty playlists are hidden on the public channel until they have a video
        </span>
      </div>
      <div className="vgrid">
        {pls.length ? (
          pls.map((p) => (
            <div className="vitem" key={p.id}>
              <div className="vt">
                {p.contentDetails?.itemCount ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.snippet.thumbnails?.medium?.url || ""} alt="" />
                ) : (
                  <div className="pl-empty">📂</div>
                )}
                <span className="dur">▶ {p.contentDetails?.itemCount || 0}</span>
                <span className={`pv abs ${p.status?.privacyStatus || ""}`}>{p.status?.privacyStatus}</span>
              </div>
              <div className="vb">
                <b>{p.snippet.title}</b>
                <span className="small muted" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {p.snippet.description || "—"}
                </span>
                <div className="vacts">
                  <button className="btn sm" onClick={() => dialog((close) => <PlaylistItems p={p} onClose={close} onChanged={again} />)}>
                    ▶ Videos
                  </button>
                  <button className="btn sm" onClick={() => dialog((close) => <PlaylistForm p={p} onClose={close} onDone={again} />)}>
                    ✏️
                  </button>
                  <a className="btn sm ghost" href={`https://www.youtube.com/playlist?list=${p.id}`} target="_blank" rel="noopener">
                    ↗
                  </a>
                  <button className="btn sm danger" onClick={() => del(p)}>
                    🗑
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="card empty" style={{ gridColumn: "1/-1" }}>
            <b>📂</b>No playlists yet
          </div>
        )}
      </div>
    </>
  );
}

function PlaylistForm({ p, onClose, onDone }: { p?: YtPlaylist; onClose(): void; onDone(): void }) {
  const { toast } = useUI();
  const [title, setTitle] = useState(p?.snippet.title || "");
  const [desc, setDesc] = useState(p?.snippet.description || "");
  const [priv, setPriv] = useState(p?.status?.privacyStatus || "public");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const t = title.trim();
    if (!t) return toast("Title is required", "bad");
    setBusy(true);
    const snippet = { title: t, description: desc, defaultLanguage: p?.snippet.defaultLanguage || "si" };
    const status = { privacyStatus: priv };
    try {
      await api("playlists?part=snippet,status", {
        method: p ? "PUT" : "POST",
        body: JSON.stringify(p ? { id: p.id, snippet, status } : { snippet, status }),
      });
      toast(p ? "Playlist saved ✓" : "Playlist created ✓", "ok");
      onClose();
      onDone();
    } catch (er) {
      setBusy(false);
      toast(errText(er), "bad");
    }
  };

  return (
    <Modal
      title={p ? "Edit playlist" : "New playlist"}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={save} disabled={busy}>
            {busy ? <Spin /> : p ? "Save" : "Create"}
          </button>
        </>
      }
    >
      {!p && (
        <label>
          Start from a Kavora template
          <select
            defaultValue=""
            onChange={(e) => {
              const k = YT_KIT.playlists[+e.target.value];
              if (e.target.value !== "" && k) {
                setTitle(k[0]);
                setDesc(k[1]);
              }
            }}
          >
            <option value="">— blank —</option>
            {YT_KIT.playlists.map(([t], i) => (
              <option key={t} value={i}>
                {t}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Title
        <input type="text" maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </label>
      <label>
        Description
        <textarea rows={4} maxLength={5000} value={desc} onChange={(e) => setDesc(e.target.value)} />
      </label>
      <label>
        Visibility
        <select value={priv} onChange={(e) => setPriv(e.target.value)}>
          <option value="public">🌐 Public</option>
          <option value="unlisted">🔗 Unlisted</option>
          <option value="private">🔒 Private</option>
        </select>
      </label>
    </Modal>
  );
}

interface PItem {
  id: string;
  snippet: { title: string; thumbnails?: Thumbs };
  contentDetails: { videoId: string };
}

function PlaylistItems({ p, onClose, onChanged }: { p: YtPlaylist; onClose(): void; onChanged(): void }) {
  const { toast } = useUI();
  const [items, setItems] = useState<PItem[] | null>(null);
  const [ups, setUps] = useState<YtVideo[]>([]);
  const [err, setErr] = useState<unknown>(null);
  const [add, setAdd] = useState("");
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);

  const load = useCallback(async () => {
    try {
      const [r, u] = await Promise.all([
        api<{ items?: PItem[] }>(`playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${p.id}`).then((x) => x.items || []),
        loadUploads().catch(() => [] as YtVideo[]),
      ]);
      setItems(r);
      setUps([...u]);
    } catch (e) {
      setErr(e);
    }
  }, [p.id]);
  useEffect(() => {
    load();
  }, [load]);

  const inIds = new Set((items || []).map((i) => i.contentDetails.videoId));
  const addable = ups.filter((v) => !inIds.has(v.id));
  const sel = addable.some((v) => v.id === add) ? add : addable[0]?.id || "";

  const close = () => {
    onClose();
    if (changed) onChanged();
  };
  const doAdd = async () => {
    if (!sel) return;
    setBusy(true);
    try {
      await api("playlistItems?part=snippet", {
        method: "POST",
        body: JSON.stringify({ snippet: { playlistId: p.id, resourceId: { kind: "youtube#video", videoId: sel } } }),
      });
      toast("Added ✓", "ok");
      S.playlists = null;
      setChanged(true);
      await load();
    } catch (er) {
      toast(errText(er), "bad");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: string) => {
    try {
      await api(`playlistItems?id=${id}`, { method: "DELETE" });
      S.playlists = null;
      setChanged(true);
      await load();
    } catch (er) {
      toast(errText(er), "bad");
    }
  };

  return (
    <Modal
      title={`▶ ${p.snippet.title}`}
      onClose={close}
      width={760}
      footer={
        <button className="btn" onClick={close}>
          Close
        </button>
      }
    >
      {err ? (
        <div className="note">
          <YtErr e={err} />
        </div>
      ) : !items ? (
        <div className="empty">
          <Spin />
        </div>
      ) : (
        <>
          <div className="row" style={{ marginBottom: 12 }}>
            <select className="grow" value={sel} onChange={(e) => setAdd(e.target.value)}>
              {addable.length ? (
                addable.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.snippet.title}
                  </option>
                ))
              ) : (
                <option value="">No more videos to add</option>
              )}
            </select>
            <button className="btn primary" disabled={!addable.length || busy} onClick={doAdd}>
              {busy ? <Spin /> : "＋ Add"}
            </button>
          </div>
          {items.length ? (
            <ul className="list">
              {items.map((i) => (
                <li key={i.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="thumb" src={i.snippet.thumbnails?.default?.url || ""} alt="" />
                  <a href={`https://youtu.be/${i.contentDetails.videoId}`} target="_blank" rel="noopener">
                    {i.snippet.title}
                  </a>
                  <button className="btn sm danger" onClick={() => remove(i.id)}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty" style={{ padding: 20 }}>
              No videos in this playlist yet
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
