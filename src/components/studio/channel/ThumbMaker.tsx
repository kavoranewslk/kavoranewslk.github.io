"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { LOGO } from "@/lib/config";
import { brandBar, C, cover, download, drawHeadline, drawLabel, fileImg, fitHeadline, labelWidth, loadFonts, loadImg, logoPlate, toBlob } from "../lib/canvas";
import { Loading, Modal, useUI } from "../ui/UI";
import { TabError, type TabProps } from "./Channel";
import { errText, loadUploads, S, setThumbnail, useYt, YtErr, type YtVideo } from "./yt";

interface TState {
  img: HTMLImageElement | null;
  zoom: number;
  ox: number;
  oy: number;
  dark: number;
  headline: string;
  label: string;
  labelColor: string;
  layout: "bottom" | "left" | "center";
  logo: boolean;
  bar: boolean;
}

function drawThumb(ctx: CanvasRenderingContext2D, st: TState, logo: HTMLImageElement | null) {
  const W = 1280;
  const H = 720;
  ctx.save();
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  if (st.img) cover(ctx, st.img, 0, 0, W, H, st.zoom, st.ox, st.oy);
  else {
    const g = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, 800);
    g.addColorStop(0, "#173b6e");
    g.addColorStop(1, "#050d1a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.font = "600 26px Inter";
    ctx.textAlign = "center";
    ctx.fillText("⬆ Choose a picture", W / 2, 160);
  }
  const d = st.dark;
  const label = st.label.trim();
  if (st.layout === "bottom") {
    const g = ctx.createLinearGradient(0, H * 0.3, 0, H);
    g.addColorStop(0, "rgba(5,12,25,0)");
    g.addColorStop(0.65, `rgba(5,12,25,${Math.min(0.95, d + 0.3)})`);
    g.addColorStop(1, `rgba(5,12,25,${Math.min(0.97, d + 0.4)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const r = fitHeadline(ctx, st.headline, W - 80, 2, 76, 48);
    const yTop = H - 46 - (st.bar ? 10 : 0) - r.lines.length * r.lh;
    drawHeadline(ctx, r, 40, yTop, false, W);
    drawLabel(ctx, 46, yTop - 76, label, st.labelColor);
  } else if (st.layout === "left") {
    const g = ctx.createLinearGradient(0, 0, W * 0.72, 0);
    g.addColorStop(0, `rgba(8,20,40,${Math.min(0.97, d + 0.4)})`);
    g.addColorStop(0.7, `rgba(8,20,40,${Math.min(0.9, d + 0.25)})`);
    g.addColorStop(1, "rgba(8,20,40,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = C.red;
    ctx.fillRect(0, 0, 12, H);
    const r = fitHeadline(ctx, st.headline, W * 0.56, 4, 80, 48);
    const total = r.lines.length * r.lh + (label ? 86 : 0);
    const yTop = (H - total) / 2 + (label ? 86 : 0) + 20;
    drawLabel(ctx, 52, yTop - 86, label, st.labelColor);
    drawHeadline(ctx, r, 46, yTop, false, W);
  } else {
    ctx.fillStyle = `rgba(5,12,25,${d})`;
    ctx.fillRect(0, 0, W, H);
    const r = fitHeadline(ctx, st.headline, W - 120, 3, 96, 56);
    const yTop = (H - r.lines.length * r.lh) / 2 + 40;
    if (label) drawLabel(ctx, (W - labelWidth(ctx, label)) / 2, yTop - 90, label, st.labelColor);
    drawHeadline(ctx, r, 0, yTop, true, W);
  }
  if (st.logo && logo) {
    const lh = 50;
    const lw = lh * LOGO.ratio;
    logoPlate(ctx, logo, st.layout === "left" ? W - lw - 60 : 28, 26, lh, LOGO.ratio);
  }
  if (st.bar) brandBar(ctx, W, H, 14);
  ctx.restore();
}

const LABELS = ["ප්‍රවෘත්ති", "⚡ උණුසුම් පුවත්", "විශේෂ වාර්තාව", "BREAKING", "LIVE", "ක්‍රීඩා", "තාක්ෂණ", "ලෝක පුවත්"];

export function ThumbMaker({
  video = null,
  videos = [],
  keepHeadline = false,
  onBusy,
  onSet,
}: {
  video?: YtVideo | null;
  videos?: YtVideo[];
  keepHeadline?: boolean;
  onBusy?(b: boolean): void;
  onSet?(url: string): void;
}) {
  const { toast } = useUI();
  const [st, setSt] = useState<TState>({
    img: null,
    zoom: 1,
    ox: 0.5,
    oy: 0.5,
    dark: 0.55,
    headline: video && !keepHeadline ? video.snippet.title.replace(/\s*\|\s*Kavora News\s*$/i, "") : "ව්‍යාජ පුවත් හඳුනා ගන්නේ *කෙසේද?*",
    label: "ප්‍රවෘත්ති",
    labelColor: C.red,
    layout: "bottom",
    logo: true,
    bar: true,
  });
  const set = <K extends keyof TState>(k: K, v: TState[K]) => setSt((s) => ({ ...s, [k]: v }));
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [ready, setReady] = useState(false);
  const [fromV, setFromV] = useState(video?.id || "");
  const [to, setTo] = useState(video?.id || videos[0]?.id || "");
  const [busy, setBusyS] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; node: ReactNode } | null>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const setBusy = (b: boolean) => {
    setBusyS(b);
    onBusy?.(b);
  };

  const fromVideo = useCallback(
    async (id: string) => {
      for (const n of ["maxresdefault", "sddefault", "hqdefault"]) {
        try {
          const im = await loadImg(`https://i.ytimg.com/vi/${id}/${n}.jpg`);
          if (im.width > 130) {
            setSt((s) => ({ ...s, img: im, ox: 0.5, oy: 0.5 }));
            return;
          }
        } catch {
          /* try the next size */
        }
      }
      toast("Couldn't load a frame from that video", "bad");
    },
    [toast],
  );

  useEffect(() => {
    let live = true;
    (async () => {
      await loadFonts();
      const l = await loadImg(LOGO.light).catch(() => null);
      if (!live) return;
      setLogo(l);
      setReady(true);
      if (video) fromVideo(video.id);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const ctx = cvRef.current?.getContext("2d");
    if (ctx && ready) drawThumb(ctx, st, logo);
  }, [st, logo, ready]);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const im = await fileImg(f);
      setSt((s) => ({ ...s, img: im, ox: 0.5, oy: 0.5 }));
    } catch (er) {
      toast(errText(er), "bad");
    }
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const dg = drag.current;
    const img = st.img;
    if (!dg || !img) return;
    const r = e.currentTarget.getBoundingClientRect();
    const s = 1280 / r.width;
    const sc = Math.max(1280 / img.width, 720 / img.height) * st.zoom;
    const ew = img.width * sc - 1280;
    const eh = img.height * sc - 720;
    setSt((p) => ({
      ...p,
      ox: ew > 0 ? Math.min(1, Math.max(0, dg.ox - ((e.clientX - dg.x) * s) / ew)) : p.ox,
      oy: eh > 0 ? Math.min(1, Math.max(0, dg.oy - ((e.clientY - dg.y) * s) / eh)) : p.oy,
    }));
  };

  const setOnYoutube = async () => {
    if (!to) return;
    setBusy(true);
    try {
      const cv = cvRef.current!;
      let b = await toBlob(cv, "image/jpeg", 0.9);
      if (b.size > 2 * 1048576) b = await toBlob(cv, "image/jpeg", 0.75);
      const r = await setThumbnail(to, b);
      const url = r.items?.[0]?.high?.url || r.items?.[0]?.default?.url || URL.createObjectURL(b);
      const vv = (S.uploads || []).find((x) => x.id === to);
      if (vv) vv.snippet.thumbnails = { ...(vv.snippet.thumbnails || {}), medium: { url }, high: { url } };
      setMsg({ ok: true, node: "✅ Thumbnail set on YouTube. It can take a minute to appear." });
      toast("Thumbnail set ✓", "ok");
      onSet?.(url);
    } catch (er) {
      setMsg({ ok: false, node: <YtErr e={er} /> });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ds">
      <div className="ds-l">
        <label>
          Picture
          <input type="file" accept="image/*" onChange={onFile} />
        </label>
        {videos.length > 0 && (
          <div className="row" style={{ margin: "-4px 0 12px" }}>
            <select
              className="grow"
              value={fromV}
              onChange={(e) => {
                setFromV(e.target.value);
                if (e.target.value) fromVideo(e.target.value);
              }}
            >
              <option value="">…or use a frame from a video</option>
              {videos.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.snippet.title.slice(0, 60)}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="grid2">
          <label>
            Zoom
            <input type="range" min={1} max={2.5} step={0.05} value={st.zoom} onChange={(e) => set("zoom", +e.target.value)} />
          </label>
          <label>
            Darken
            <input type="range" min={0} max={0.9} step={0.05} value={st.dark} onChange={(e) => set("dark", +e.target.value)} />
          </label>
        </div>
        <p className="hint" style={{ margin: "-6px 0 10px" }}>
          Drag the picture to move it.
        </p>
        <label>
          Headline <span className="hint">put *stars* around words to make them gold</span>
          <textarea rows={3} maxLength={120} value={st.headline} onChange={(e) => set("headline", e.target.value)} />
        </label>
        <div className="grid2">
          <label>
            Label
            <input type="text" maxLength={24} list="tmLabs" value={st.label} onChange={(e) => set("label", e.target.value)} />
            <datalist id="tmLabs">
              {LABELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </datalist>
          </label>
          <label>
            Label colour
            <select value={st.labelColor} onChange={(e) => set("labelColor", e.target.value)}>
              <option value={C.red}>Red</option>
              <option value={C.gold}>Gold</option>
              <option value={C.navy}>Navy</option>
              <option value="#ff0033">YouTube red</option>
            </select>
          </label>
        </div>
        <label>
          Layout
          <select value={st.layout} onChange={(e) => set("layout", e.target.value as TState["layout"])}>
            <option value="bottom">Headline at bottom</option>
            <option value="left">Headline on left panel</option>
            <option value="center">Big centre (breaking)</option>
          </select>
        </label>
        <div className="row">
          <label className="check">
            <input type="checkbox" checked={st.logo} onChange={(e) => set("logo", e.target.checked)} /> Logo
          </label>
          <label className="check">
            <input type="checkbox" checked={st.bar} onChange={(e) => set("bar", e.target.checked)} /> Colour bar
          </label>
        </div>
      </div>
      <div className="ds-r">
        <canvas
          ref={cvRef}
          width={1280}
          height={720}
          className="tm-cv"
          style={{ cursor: st.img ? "grab" : undefined, touchAction: "none" }}
          onPointerDown={(e) => {
            if (!st.img) return;
            drag.current = { x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={onMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        />
        {!ready && <Loading text="Loading fonts…" />}
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn" onClick={async () => download(await toBlob(cvRef.current!, "image/jpeg", 0.9), "kavora-thumbnail.jpg")}>
            ⬇ Download JPG
          </button>
          {videos.length ? (
            <>
              <select className="grow" value={to} onChange={(e) => setTo(e.target.value)}>
                {videos.map((x) => (
                  <option key={x.id} value={x.id}>
                    Set on: {x.snippet.title.slice(0, 50)}
                  </option>
                ))}
              </select>
              <button className="btn yt" disabled={busy} onClick={setOnYoutube}>
                {busy ? "Uploading…" : "✔ Set as thumbnail"}
              </button>
            </>
          ) : (
            <span className="muted small">Upload a video to set thumbnails directly.</span>
          )}
        </div>
        {msg && (
          <div className={msg.ok ? "note info" : "note"} style={{ marginTop: 10 }}>
            {msg.node}
          </div>
        )}
      </div>
    </div>
  );
}

export function ThumbsTab(_: TabProps) {
  const { data, error, loading, reload } = useYt(() => loadUploads().catch(() => [] as YtVideo[]));
  if (loading) return <Loading />;
  if (error || !data) return <TabError e={error} retry={reload} />;
  return (
    <div className="card">
      <h3>
        Thumbnail maker <span className="muted small">1280 × 720 · Kavora style · Sinhala &amp; English</span>
      </h3>
      <ThumbMaker videos={data} video={data[0] || null} keepHeadline />
    </div>
  );
}

export function ThumbDialog({ video, onClose, onSet }: { video: YtVideo; onClose(): void; onSet?(url: string): void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title={`🖼 Thumbnail · ${video.snippet.title.slice(0, 60)}`}
      onClose={onClose}
      width={1100}
      busy={busy}
      footer={
        <button className="btn" onClick={onClose} disabled={busy}>
          Close
        </button>
      }
    >
      <ThumbMaker video={video} videos={S.uploads?.length ? S.uploads : [video]} onBusy={setBusy} onSet={onSet} />
    </Modal>
  );
}
