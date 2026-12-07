"use client";

import { useEffect, useState } from "react";
import { useLoad, useStudio } from "../StudioContext";
import { fn, sb } from "../lib/sb";
import type { VideoRow } from "../lib/types";
import { ago, ytThumb } from "../lib/util";
import { Empty, Loading, useUI } from "../ui/UI";
import { AddVideoDialog, UploadDialog } from "./VideoDialogs";

export function Videos() {
  const { settings, loadSettings } = useStudio();
  const { toast, confirm, dialog } = useUI();
  const [syncing, setSyncing] = useState(false);
  const yt = settings.youtube || {};
  const last = settings.youtube_last_sync;

  const { data, error, loading, reload } = useLoad(async () => {
    const { data, error } = await sb().from("videos").select("*").order("published_at", { ascending: false }).limit(200);
    if (error) throw error;
    return (data as VideoRow[]) || [];
  });

  useEffect(() => {
    addEventListener("kv-videos-changed", reload);
    return () => removeEventListener("kv-videos-changed", reload);
  }, [reload]);

  const patch = async (v: VideoRow, p: Partial<VideoRow>) => {
    const { error } = await sb().from("videos").update(p).eq("id", v.id);
    if (error) toast(error.message, "bad");
    reload();
  };

  const remove = async (v: VideoRow) => {
    const ok = await confirm(
      "Remove video?",
      <>
        “{v.title}” will be removed from the website (it stays on YouTube).
        {v.source === "channel" && (
          <>
            <br />
            <br />
            Tip: use <b>Hidden</b> instead — deleted channel videos may come back on the next sync.
          </>
        )}
      </>,
      "Remove",
    );
    if (!ok) return;
    await sb().from("videos").delete().eq("id", v.id);
    toast("Removed", "ok");
    reload();
  };

  const writeArticle = (v: VideoRow) => {
    sessionStorage.setItem(
      "kv-prefill",
      JSON.stringify({ title: v.title, youtube_id: v.youtube_id, lang: v.lang, summary: (v.description || "").split("\n")[0].slice(0, 200), body: v.description || "" }),
    );
    location.hash = "#/new";
  };

  return (
    <>
      <div className="toolbar">
        <button className="btn primary" onClick={() => dialog((close) => <AddVideoDialog onClose={close} onDone={reload} />)}>
          ＋ Add video by link
        </button>
        <button className="btn yt" onClick={() => dialog((close) => <UploadDialog onClose={close} onDone={reload} />)}>
          ⬆ Upload to YouTube
        </button>
        <button
          className="btn"
          disabled={!yt.channel_id || syncing}
          onClick={async () => {
            setSyncing(true);
            const r = await fn<{ found: number; added: number }>("youtube_sync");
            setSyncing(false);
            if (r.ok) toast(`Found ${r.found}, added ${r.added} new`, "ok");
            else toast(r.error, "bad");
            await loadSettings();
            reload();
          }}
        >
          {syncing ? "Syncing…" : "⟳ Sync channel now"}
        </button>
        <span className="muted small">
          {yt.channel_id ? (
            <>
              Channel <code>{yt.channel_id}</code> · auto-sync {yt.auto_sync === false ? "off" : "every 30 min"}
              {last ? ` · last ${ago(last.at)}` : ""}
            </>
          ) : (
            <>
              No channel connected — <a href="#/settings">connect in Settings</a> to auto-import your videos.
            </>
          )}
        </span>
      </div>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <div className="card">{error}</div>
      ) : !data?.length ? (
        <Empty icon="🎬" card>
          No videos yet. Add a YouTube link, upload a video, or connect your channel.
        </Empty>
      ) : (
        <div className="vgrid">
          {data.map((v) => (
            <div className="vitem" key={v.id}>
              <div className={`vt ${v.visible ? "" : "off"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.thumbnail || ytThumb(v.youtube_id)} alt="" loading="lazy" />
                <span className={`pill ${v.source === "channel" ? "yt" : v.source === "upload" ? "scheduled" : ""}`}>{v.source}</span>
              </div>
              <div className="vb">
                <b title={v.title}>{v.title}</b>
                <span className="small muted">
                  <span className="pill lang">{v.lang}</span> {ago(v.published_at)} {v.featured ? "· ⭐" : ""}
                </span>
                <div className="vacts">
                  <button className="btn sm" onClick={() => patch(v, { visible: !v.visible })}>
                    {v.visible ? "👁 Shown" : "🚫 Hidden"}
                  </button>
                  <button className="btn sm" title="Switch language" onClick={() => patch(v, { lang: v.lang === "si" ? "en" : "si" })}>
                    {v.lang === "si" ? "→ EN" : "→ සිං"}
                  </button>
                  <button className="btn sm" title="Write an article for this video" onClick={() => writeArticle(v)}>
                    📝
                  </button>
                  <a className="btn sm ghost" href={`https://youtu.be/${v.youtube_id}`} target="_blank" rel="noopener">
                    ↗
                  </a>
                  <button className="btn sm danger" onClick={() => remove(v)}>
                    🗑
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
