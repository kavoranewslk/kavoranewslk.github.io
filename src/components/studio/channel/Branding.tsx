"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { LOGO, SITE } from "@/lib/config";
import { C, cover, download, fileImg, loadFonts, loadImg, rrect, stripes, toBlob } from "../lib/canvas";
import { KIT, multipart, YT_KIT } from "../lib/google";
import { Modal, useUI } from "../ui/UI";
import type { TabProps } from "./Channel";
import { api, applyBanner, bannerFull, errText, S, studioUrl, YtErr } from "./yt";

type Msg = { ok: boolean; node: ReactNode } | null;
const Note = ({ m, mt }: { m: Msg; mt?: number }) =>
  m ? (
    <div className={m.ok ? "note info" : "note"} style={mt ? { marginTop: mt } : undefined}>
      {m.node}
    </div>
  ) : null;

type Mode = "tv" | "desk" | "mob";
function ModeSeg({ mode, set, full }: { mode: Mode; set(m: Mode): void; full?: boolean }) {
  const opts: [Mode, string][] = [
    ["tv", full ? "📺 TV (full)" : "📺 TV"],
    ["desk", "🖥 Desktop"],
    ["mob", "📱 Phone"],
  ];
  return (
    <div className="seg">
      {opts.map(([m, l]) => (
        <button key={m} className={mode === m ? "on" : ""} onClick={() => set(m)}>
          {l}
        </button>
      ))}
    </div>
  );
}

async function fitToBlob(img: HTMLImageElement, W: number, H: number, maxBytes: number) {
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  cover(ctx, img, 0, 0, W, H);
  for (const q of [0.92, 0.85, 0.78, 0.7, 0.6]) {
    const b = await toBlob(cv, "image/jpeg", q);
    if (b.size <= maxBytes) return b;
  }
  throw new Error("Image is too large even after compression");
}

export function Branding({ refresh }: TabProps) {
  const { toast, confirm, dialog } = useUI();
  const c = S.ch!;
  const ban = c.brandingSettings?.image?.bannerExternalUrl;
  const av = c.snippet.thumbnails?.high?.url;
  const [mode, setMode] = useState<Mode>("desk");
  const [bnMsg, setBnMsg] = useState<Msg>(null);
  const [bnBusy, setBnBusy] = useState("");

  const doBanner = async (getBlob: () => Promise<Blob>, which: string) => {
    setBnBusy(which);
    setBnMsg({ ok: true, node: "⏳ Uploading banner to YouTube…" });
    try {
      await applyBanner(await getBlob());
      setBnMsg({ ok: true, node: "✅ Banner updated! YouTube may take a few minutes to show it everywhere." });
      toast("Banner updated ✓", "ok");
      setTimeout(() => refresh("branding"), 1200);
    } catch (e) {
      setBnMsg({ ok: false, node: <YtErr e={e} onReconnect={() => refresh("branding")} /> });
    } finally {
      setBnBusy("");
    }
  };

  const onBannerFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const im = await fileImg(f);
      if (im.width < 2048 || im.height < 1152) {
        const go = await confirm("Low-resolution image", `This image is ${im.width}×${im.height}. YouTube needs at least 2048×1152 — it will look blurry. Continue anyway?`, "Use it anyway");
        if (!go) return;
      }
      doBanner(() => fitToBlob(im, 2560, 1440, 6 * 1048576), "file");
    } catch (er) {
      toast(errText(er), "bad");
    }
  };

  /* ---------- watermark ---------- */
  const [wmTime, setWmTime] = useState("all");
  const [wmPos, setWmPos] = useState("bottomRight");
  const [wmBlob, setWmBlob] = useState<Blob | null>(null);
  const [wmSrc, setWmSrc] = useState(YT_KIT.watermark);
  const [wmMsg, setWmMsg] = useState<Msg>(null);
  const [wmBusy, setWmBusy] = useState(false);

  const onWmFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 1048576) {
      toast("Watermark must be under 1 MB", "bad");
      e.target.value = "";
      return;
    }
    setWmBlob(f);
    setWmSrc(URL.createObjectURL(f));
  };
  const setWatermark = async () => {
    setWmBusy(true);
    try {
      const img: Blob = wmBlob ?? (await (await fetch(YT_KIT.watermark)).blob());
      const timing =
        wmTime === "all"
          ? { type: "offsetFromStart", offsetMs: 0, durationMs: 0 }
          : wmTime === "start"
            ? { type: "offsetFromStart", offsetMs: 0, durationMs: 15000 }
            : { type: "offsetFromEnd", offsetMs: 15000, durationMs: 15000 };
      const mp = multipart({ timing, position: { type: "corner", cornerPosition: wmPos } }, img);
      await api(`watermarks/set?channelId=${c.id}&uploadType=multipart`, { method: "POST", upload: true, body: mp.body, headers: { "Content-Type": mp.contentType } });
      setWmMsg({ ok: true, node: "✅ Watermark set. It appears on all your videos (desktop & TV) within a few minutes." });
      toast("Watermark set ✓", "ok");
    } catch (er) {
      setWmMsg({ ok: false, node: <YtErr e={er} /> });
    } finally {
      setWmBusy(false);
    }
  };
  const removeWatermark = async () => {
    if (!(await confirm("Remove watermark?", "The subscribe watermark will be removed from all videos.", "Remove"))) return;
    try {
      await api(`watermarks/unset?channelId=${c.id}`, { method: "POST" });
      setWmMsg({ ok: true, node: "Watermark removed." });
    } catch (er) {
      setWmMsg({ ok: false, node: <YtErr e={er} /> });
    }
  };

  return (
    <>
      <div className="card">
        <h3>
          Channel banner <span className="muted small">2560 × 1440 · shows differently on TV, desktop and phone</span>
        </h3>
        <div className="bn-wrap">
          <div>
            <div className="bn-prev" data-mode={mode}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {ban ? <img src={bannerFull(ban, 1280)} alt="Current banner" /> : <div className="bn-none">No banner yet</div>}
              <i className="g-desk" />
              <i className="g-safe" />
            </div>
            <ModeSeg mode={mode} set={setMode} />
          </div>
          <div className="bn-side">
            <button className="btn yt block" onClick={() => dialog((close) => <BannerDesigner onClose={close} onApplied={() => refresh("branding")} />)}>
              🎨 Design a banner
            </button>
            <button className="btn dark block" disabled={!!bnBusy} onClick={() => doBanner(() => fetch(YT_KIT.banner).then((r) => r.blob()), "kit")}>
              {bnBusy === "kit" ? "Uploading…" : "✨ Use Kavora banner"}
            </button>
            <label className="btn block" style={{ margin: 0 }}>
              {bnBusy === "file" ? "Uploading…" : "⬆ Upload my own image"}
              <input type="file" accept="image/png,image/jpeg" hidden onChange={onBannerFile} disabled={!!bnBusy} />
            </label>
            <a className="btn ghost block" href={YT_KIT.bannerPng} download>
              ⬇ Download Kavora banner
            </a>
            <p className="muted small">
              Keep important text inside the <b style={{ color: "#b8860b" }}>gold box</b> — that&apos;s what phones show.
            </p>
            <Note m={bnMsg} />
          </div>
        </div>
      </div>

      <div className="cols">
        <div className="card">
          <h3>Profile picture</h3>
          <div className="pf-row">
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={av || ""} alt="" />
              <figcaption>Now</figcaption>
            </figure>
            <span className="arrow">→</span>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={YT_KIT.profile} alt="" />
              <figcaption>
                <a href={YT_KIT.profile} download>
                  ⬇ Kavora (TV)
                </a>
              </figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={YT_KIT.profileIcon} alt="" />
              <figcaption>
                <a href={YT_KIT.profileIcon} download>
                  ⬇ Kavora (badge)
                </a>
              </figcaption>
            </figure>
          </div>
          <div className="note info" style={{ margin: "12px 0 0" }}>
            YouTube doesn&apos;t allow apps to change the profile picture. Download one above →{" "}
            <a href={studioUrl("/editing/images")} target="_blank" rel="noopener">
              YouTube Studio → Customization → Branding → Picture → Change
            </a>{" "}
            → Publish.
          </div>
        </div>

        <div className="card">
          <h3>
            Video watermark <span className="muted small">subscribe button on every video</span>
          </h3>
          <div className="wm-prev">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="bgv" src={`${KIT}/kavora-thumbnail-example.png`} alt="" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={`wm ${wmPos}`} src={wmSrc} alt="" />
          </div>
          <div className="grid2" style={{ marginTop: 12 }}>
            <label>
              Show
              <select value={wmTime} onChange={(e) => setWmTime(e.target.value)}>
                <option value="all">Entire video</option>
                <option value="end">Last 15 seconds</option>
                <option value="start">First 15 seconds</option>
              </select>
            </label>
            <label>
              Position
              <select value={wmPos} onChange={(e) => setWmPos(e.target.value)}>
                <option value="bottomRight">Bottom right</option>
                <option value="topRight">Top right</option>
                <option value="bottomLeft">Bottom left</option>
                <option value="topLeft">Top left</option>
              </select>
            </label>
          </div>
          <label className="small">
            Custom image (optional, square PNG, under 1 MB)
            <input type="file" accept="image/png,image/jpeg" onChange={onWmFile} />
          </label>
          <div className="row">
            <button className="btn primary" disabled={wmBusy} onClick={setWatermark}>
              {wmBusy ? "Setting…" : "💧 Set watermark"}
            </button>
            <button className="btn danger" onClick={removeWatermark}>
              Remove
            </button>
          </div>
          <Note m={wmMsg} mt={10} />
        </div>
      </div>
    </>
  );
}

/* =====================================================
   Banner designer (2560 × 1440)
   ===================================================== */
interface BannerState {
  bg: "kavora" | "navy" | "crimson" | "custom";
  tagline: string;
  pills: string;
  left: string;
  right: string;
  logo: boolean;
  guides: boolean;
  custom: HTMLImageElement | null;
  zoom: number;
  ox: number;
  oy: number;
}

function drawBanner(ctx: CanvasRenderingContext2D, st: BannerState, bgKavora: HTMLImageElement | null, logo: HTMLImageElement | null, guides: boolean) {
  const W = 2560;
  const H = 1440;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (st.bg === "custom" && st.custom) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    cover(ctx, st.custom, 0, 0, W, H, st.zoom, st.ox, st.oy);
    ctx.fillStyle = "rgba(4,10,22,.35)";
    ctx.fillRect(0, 0, W, H);
  } else if (st.bg === "crimson") {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#d4142f");
    g.addColorStop(1, C.dred);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    stripes(ctx, W, H, "rgba(255,255,255,.06)");
  } else if (st.bg === "navy" || !bgKavora) {
    const g = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 1500);
    g.addColorStop(0, "#173b6e");
    g.addColorStop(1, "#050d1a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    stripes(ctx, W, H, "rgba(242,183,5,.07)");
  } else cover(ctx, bgKavora, 0, 0, W, H);

  // calm band behind the text
  const sh = ctx.createLinearGradient(0, 470, 0, 970);
  sh.addColorStop(0, "rgba(4,10,22,0)");
  sh.addColorStop(0.25, "rgba(4,10,22,.55)");
  sh.addColorStop(0.75, "rgba(4,10,22,.62)");
  sh.addColorStop(1, "rgba(4,10,22,0)");
  ctx.fillStyle = sh;
  ctx.fillRect(0, 470, W, 500);

  const pills = st.pills
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 7);
  const LH = st.logo && logo ? 170 : 0;
  const TH = st.tagline ? 62 : 0;
  const PH = pills.length ? 56 : 0;
  const gaps = [LH && (TH || PH) ? 24 : 0, TH && PH ? 22 : 0];
  let y = 508 + (423 - (LH + TH + PH + gaps[0] + gaps[1])) / 2;
  ctx.shadowColor = "rgba(0,0,0,.55)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 8;
  if (LH && logo) {
    const w = LH * LOGO.ratio;
    ctx.drawImage(logo, (W - w) / 2, y, w, LH);
    y += LH + gaps[0];
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const siFont = (fs: number) => `700 ${fs}px "Noto Sans Sinhala", Inter, sans-serif`;
  if (TH) {
    let fs = 50;
    ctx.font = siFont(fs);
    while (ctx.measureText(st.tagline).width > 1480 && fs > 30) {
      fs -= 2;
      ctx.font = siFont(fs);
    }
    ctx.fillStyle = "#fff";
    ctx.shadowBlur = 20;
    ctx.fillText(st.tagline, W / 2, y + TH / 2);
    y += TH + gaps[1];
  }
  if (PH) {
    ctx.shadowColor = "transparent";
    let fs = 30;
    let padX = 24;
    const gap = 18;
    let widths: number[] = [];
    let total = 0;
    const measure = () => {
      ctx.font = siFont(fs);
      widths = pills.map((p, i) => ctx.measureText(p).width + padX * 2 + (i === 0 ? 30 : 0));
      total = widths.reduce((a, b) => a + b, 0) + gap * (pills.length - 1);
    };
    measure();
    while (total > 1500 && fs > 20) {
      fs -= 2;
      padX -= 1;
      measure();
    }
    let x = (W - total) / 2;
    pills.forEach((p, i) => {
      rrect(ctx, x, y, widths[i], PH, PH / 2);
      if (i === 0) {
        ctx.fillStyle = C.red;
        ctx.fill();
      } else {
        ctx.fillStyle = "rgba(255,255,255,.10)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.22)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      let tx = x + widths[i] / 2;
      if (i === 0) {
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(x + padX + 7, y + PH / 2, 7, 0, 7);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.3)";
        ctx.beginPath();
        ctx.arc(x + padX + 7, y + PH / 2, 13, 0, 7);
        ctx.fill();
        tx += 15;
      }
      ctx.fillStyle = "#fff";
      ctx.fillText(p, tx, y + PH / 2 + 1);
      x += widths[i] + gap;
    });
  }

  // side texts (desktop / TV only)
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 3;
  const ls = (v: string) => {
    if ("letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = v;
  };
  const side = (label: string, text: string, right: boolean) => {
    if (!text) return;
    const ix = right ? W - 56 - 48 : 56;
    const tx = right ? W - 56 - 48 - 16 : 56 + 58 + 16;
    if (right) {
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ix + 24, 720, 21, 0, 7);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ix + 3, 720);
      ctx.lineTo(ix + 45, 720);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(ix + 24, 720, 9, 21, 0, 0, 7);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#FF0033";
      rrect(ctx, ix, 699, 58, 42, 11);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.moveTo(ix + 23, 709);
      ctx.lineTo(ix + 39, 720);
      ctx.lineTo(ix + 23, 731);
      ctx.closePath();
      ctx.fill();
    }
    ctx.textAlign = right ? "right" : "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `600 22px Inter, sans-serif`;
    ctx.fillStyle = C.gold;
    ls("3px");
    ctx.fillText(label, tx, 708);
    ls("0px");
    ctx.font = `800 29px Inter, "Noto Sans Sinhala", sans-serif`;
    ctx.fillStyle = "#fff";
    ctx.fillText(text, tx, 745);
  };
  side("SUBSCRIBE", st.left, false);
  side("WEBSITE", st.right, true);
  ctx.restore();

  if (guides) {
    ctx.save();
    ctx.setLineDash([24, 16]);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(255,255,255,.75)";
    ctx.strokeRect(0, 508, W, 423);
    ctx.strokeStyle = C.gold;
    ctx.strokeRect(507, 508, 1546, 423);
    ctx.fillStyle = C.gold;
    ctx.font = "700 30px Inter";
    ctx.textAlign = "left";
    ctx.fillText("PHONE SAFE AREA", 520, 548);
    ctx.restore();
  }
}

function BannerDesigner({ onClose, onApplied }: { onClose(): void; onApplied(): void }) {
  const { toast } = useUI();
  const handle = (S.ch?.snippet.customUrl || "@kavoranewstv").replace(/^@?/, "@");
  const [st, setSt] = useState<BannerState>({
    bg: "kavora",
    tagline: "ශ්‍රී ලංකාවේ නවතම පුවත් — සිංහලෙන් සහ English",
    pills: "දිනපතා පුවත්, වීඩියෝ පුවත්, විශේෂාංග, ක්‍රීඩා, තාක්ෂණ",
    left: handle,
    right: SITE.url.replace(/^https?:\/\//, ""),
    logo: true,
    guides: true,
    custom: null,
    zoom: 1,
    ox: 0.5,
    oy: 0.5,
  });
  const [mode, setMode] = useState<Mode>("tv");
  const [assets, setAssets] = useState<{ bg: HTMLImageElement | null; logo: HTMLImageElement | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const set = <K extends keyof BannerState>(k: K, v: BannerState[K]) => setSt((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    let live = true;
    (async () => {
      await loadFonts();
      const [bg, logo] = await Promise.all([loadImg(`${KIT}/src/banner-bg.jpg`).catch(() => null), loadImg(LOGO.dark).catch(() => null)]);
      if (live) setAssets({ bg, logo });
    })();
    return () => {
      live = false;
    };
  }, []);

  const draw = useCallback(
    (guides: boolean) => {
      const ctx = cvRef.current?.getContext("2d");
      if (ctx && assets) drawBanner(ctx, st, assets.bg, assets.logo, guides);
    },
    [st, assets],
  );
  useEffect(() => draw(st.guides), [draw, st.guides]);

  const exportBlob = async () => {
    draw(false);
    const b = await toBlob(cvRef.current!, "image/jpeg", 0.92);
    draw(st.guides);
    return b;
  };
  const apply = async () => {
    setBusy(true);
    setMsg({ ok: true, node: "⏳ Uploading banner to YouTube…" });
    try {
      await applyBanner(await exportBlob());
      toast("Banner updated on YouTube ✓", "ok");
      onClose();
      onApplied();
    } catch (er) {
      setMsg({ ok: false, node: <YtErr e={er} /> });
    } finally {
      setBusy(false);
    }
  };
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const im = await fileImg(f);
      setSt((s) => ({ ...s, custom: im, ox: 0.5, oy: 0.5 }));
    } catch (er) {
      toast(errText(er), "bad");
    }
  };

  return (
    <Modal
      title="🎨 Banner designer"
      onClose={onClose}
      width={1100}
      busy={busy}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>
            Close
          </button>
          <button className="btn" onClick={async () => download(await exportBlob(), "kavora-youtube-banner.jpg")}>
            ⬇ Download
          </button>
          <button className="btn yt" onClick={apply} disabled={busy || !assets}>
            {busy ? "Uploading…" : "✔ Apply to YouTube"}
          </button>
        </>
      }
    >
      <div className="ds">
        <div className="ds-l">
          <label>
            Background
            <select value={st.bg} onChange={(e) => set("bg", e.target.value as BannerState["bg"])}>
              <option value="kavora">✨ Kavora light streaks</option>
              <option value="navy">Navy studio</option>
              <option value="crimson">Crimson</option>
              <option value="custom">My own photo…</option>
            </select>
          </label>
          {st.bg === "custom" && (
            <label>
              Photo
              <input type="file" accept="image/*" onChange={onFile} />
            </label>
          )}
          {st.bg === "custom" && st.custom && (
            <div className="grid2">
              <label>
                Zoom
                <input type="range" min={1} max={2.5} step={0.05} value={st.zoom} onChange={(e) => set("zoom", +e.target.value)} />
              </label>
              <label>
                Up / down
                <input type="range" min={0} max={1} step={0.01} value={st.oy} onChange={(e) => set("oy", +e.target.value)} />
              </label>
            </div>
          )}
          <label>
            Tagline
            <input type="text" maxLength={70} value={st.tagline} onChange={(e) => set("tagline", e.target.value)} />
          </label>
          <label>
            Topic pills <span className="hint">comma separated — the first one is red</span>
            <input type="text" value={st.pills} onChange={(e) => set("pills", e.target.value)} />
          </label>
          <div className="grid2">
            <label>
              Left (desktop/TV)
              <input type="text" value={st.left} onChange={(e) => set("left", e.target.value)} />
            </label>
            <label>
              Right (desktop/TV)
              <input type="text" value={st.right} onChange={(e) => set("right", e.target.value)} />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" checked={st.logo} onChange={(e) => set("logo", e.target.checked)} /> Kavora News logo
          </label>
          <label className="check">
            <input type="checkbox" checked={st.guides} onChange={(e) => set("guides", e.target.checked)} /> Show safe-area guides (not exported)
          </label>
        </div>
        <div className="ds-r">
          <div className="bn-prev" data-mode={mode}>
            <canvas ref={cvRef} width={2560} height={1440} />
            <i className="g-desk" />
            <i className="g-safe" />
          </div>
          <ModeSeg mode={mode} set={setMode} full />
          <Note m={msg} />
        </div>
      </div>
    </Modal>
  );
}
