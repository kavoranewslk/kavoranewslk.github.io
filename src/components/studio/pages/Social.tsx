"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LOGO, SITE } from "@/lib/config";
import { useLoad } from "../StudioContext";
import { brandBar, C, cover, download, drawHeadline, drawLabel, fitHeadline, labelWidth, loadFonts, loadImg, logoPlate, SI_FONT, stripes, toBlob } from "../lib/canvas";
import { sb } from "../lib/sb";
import type { Article } from "../lib/types";
import { CATS, copyText, errMsg, imgUrl } from "../lib/util";
import { Empty, ErrorCard, Loading, useUI } from "../ui/UI";

const FORMATS = {
  square: { w: 1080, h: 1080, label: "Square 1:1 · Facebook / Instagram post" },
  link: { w: 1200, h: 630, label: "Wide 1.91:1 · Facebook link / X" },
  story: { w: 1080, h: 1920, label: "Story 9:16 · WhatsApp status / IG story" },
} as const;
type Fmt = keyof typeof FORMATS;
type Style = "classic" | "breaking" | "quote";
type Art = Pick<Article, "id" | "slug" | "title" | "summary" | "lang" | "category" | "image_url" | "status" | "published_at" | "breaking">;

interface DrawState {
  fmt: Fmt;
  style: Style;
  label: string;
  headline: string;
  img: HTMLImageElement | null;
  logo: HTMLImageElement | null;
}

/** Renders a branded social card. Pure: everything comes from `st`. */
export function drawSocial(cv: HTMLCanvasElement, st: DrawState) {
  const f = FORMATS[st.fmt];
  const W = f.w;
  const H = f.h;
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const s = W / 1080;
  const breaking = st.style === "breaking";
  const quote = st.style === "quote" || !st.img;
  ctx.fillStyle = C.navy;
  ctx.fillRect(0, 0, W, H);
  const bg = ctx.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H / 2, Math.max(W, H));
  bg.addColorStop(0, breaking ? "#5a0a17" : "#173b6e");
  bg.addColorStop(1, "#050d1a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const footH = Math.round(96 * s);
  const maxTxtW = W - 100 * s;

  if (!quote && st.img) {
    const photoH = st.fmt === "link" ? H : st.fmt === "story" ? H * 0.56 : H * 0.6;
    if (st.fmt === "link") {
      cover(ctx, st.img, 0, 0, W, H);
      const g = ctx.createLinearGradient(0, H * 0.25, 0, H);
      g.addColorStop(0, "rgba(5,12,25,0)");
      g.addColorStop(0.7, "rgba(5,12,25,.92)");
      g.addColorStop(1, "rgba(5,12,25,.97)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    } else {
      const base = breaking ? "#2a0710" : "#0a1730";
      const lo = ctx.createLinearGradient(0, photoH, 0, H);
      lo.addColorStop(0, base);
      lo.addColorStop(1, breaking ? "#12030a" : "#050d1a");
      ctx.fillStyle = lo;
      ctx.fillRect(0, photoH - 2, W, H - photoH + 2);
      cover(ctx, st.img, 0, 0, W, photoH);
      const g = ctx.createLinearGradient(0, photoH * 0.5, 0, photoH);
      g.addColorStop(0, base + "00");
      g.addColorStop(0.75, base + "d9");
      g.addColorStop(1, base);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, photoH + 1);
    }
    const lines = st.fmt === "link" ? 2 : st.fmt === "story" ? 5 : 3;
    const r = fitHeadline(ctx, st.headline, maxTxtW, lines, Math.round((st.fmt === "link" ? 58 : st.fmt === "story" ? 86 : 70) * s), Math.round(40 * s), 1.25);
    const blockH = r.lines.length * r.lh;
    const free = H - footH - photoH - blockH;
    const yTop =
      st.fmt === "link" ? H - footH - 26 * s - blockH : st.fmt === "story" ? photoH + Math.max(60 * s, free / 2 - 30 * s) : Math.min(photoH + 40 * s, H - footH - 40 * s - blockH);
    drawLabel(ctx, 50 * s, yTop - 82 * s, st.label, C.red, s);
    drawHeadline(ctx, r, 50 * s, yTop, false, W, 16 * s);
  } else {
    stripes(ctx, W, H, "rgba(255,255,255,.07)", 46 * s);
    if (st.img) {
      ctx.globalAlpha = 0.22;
      cover(ctx, st.img, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    const r = fitHeadline(ctx, st.headline, maxTxtW, st.fmt === "link" ? 3 : 6, Math.round((st.fmt === "link" ? 64 : 84) * s), Math.round(44 * s), 1.25);
    const blockH = r.lines.length * r.lh;
    const yTop = (H - blockH) / 2 + 20 * s;
    if (st.label) drawLabel(ctx, (W - labelWidth(ctx, st.label, s)) / 2, yTop - 100 * s, st.label, C.red, s);
    drawHeadline(ctx, r, 0, yTop, true, W, 16 * s);
  }
  if (breaking) {
    ctx.fillStyle = C.red;
    ctx.fillRect(0, 0, W, 14 * s);
  }
  if (st.logo) logoPlate(ctx, st.logo, 36 * s, 36 * s, 52 * s, LOGO.ratio, s);
  // footer
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.fillRect(0, H - footH, W, footH - 14 * s);
  ctx.font = `700 ${Math.round(30 * s)}px Inter, sans-serif`;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("🌐 kavoranewslk.github.io", 50 * s, H - footH / 2 - 6 * s);
  ctx.textAlign = "right";
  ctx.fillStyle = C.gold;
  ctx.fillText("▶ @kavoranewstv", W - 50 * s, H - footH / 2 - 6 * s);
  brandBar(ctx, W, H, 14 * s);
}

const defaultLabel = (a: Art) => (a.breaking ? (a.lang === "en" ? "BREAKING" : "⚡ උණුසුම් පුවත්") : (CATS[a.category] || "").split(" · ")[a.lang === "en" ? 0 : 1] || "ප්‍රවෘත්ති");
const urlOf = (a: Art) => `${SITE.url}/news/${a.slug}.html`;
const defaultCaption = (a: Art) => {
  const tags = a.lang === "en" ? "#KavoraNews #SriLanka #SriLankaNews" : "#KavoraNews #SriLankaNews #සිංහලපුවත් #LankaNews";
  return `${a.breaking ? "⚡ " : "📰 "}${a.title}\n\n${a.summary || ""}\n\n👉 ${a.lang === "en" ? "Read more" : "සම්පූර්ණ පුවත"}: ${urlOf(a)}\n\n${tags}`;
};

export function Social({ slug }: { slug?: string }) {
  const { data, error, loading } = useLoad(async () => {
    const { data, error } = await sb()
      .from("articles")
      .select("id,slug,title,summary,lang,category,image_url,status,published_at,breaking")
      .order("published_at", { ascending: false })
      .limit(60);
    if (error) throw error;
    return (data as Art[]) || [];
  });
  if (loading) return <Loading />;
  if (error || !data) return <ErrorCard>{error}</ErrorCard>;
  if (!data.length)
    return (
      <Empty icon="📱" card>
        Write an article first.
      </Empty>
    );
  return <SocialMaker arts={data} initial={data.find((x) => x.slug === slug) || data[0]} />;
}

function SocialMaker({ arts, initial }: { arts: Art[]; initial: Art }) {
  const { toast } = useUI();
  const [a, setA] = useState(initial);
  const [fmt, setFmt] = useState<Fmt>("square");
  const [style, setStyle] = useState<Style>("classic");
  const [label, setLabel] = useState(defaultLabel(initial));
  const [headline, setHeadline] = useState(initial.title);
  const [caption, setCaption] = useState(defaultCaption(initial));
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [ready, setReady] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    (async () => {
      await loadFonts();
      setLogo(await loadImg(LOGO.light).catch(() => null));
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    let live = true;
    setImg(null);
    const u = imgUrl(a.image_url);
    if (u)
      loadImg(u)
        .then((i) => live && setImg(i))
        .catch(() => {});
    return () => {
      live = false;
    };
  }, [a]);

  useEffect(() => {
    if (ready && cv.current) drawSocial(cv.current, { fmt, style, label: label.trim(), headline, img, logo });
  }, [ready, fmt, style, label, headline, img, logo]);

  const reset = useCallback((art: Art) => {
    setLabel(defaultLabel(art));
    setHeadline(art.title);
    setCaption(defaultCaption(art));
  }, []);

  const fname = () => `kavora-${a.slug.slice(0, 40)}-${fmt}.jpg`;
  const doDownload = async () => cv.current && download(await toBlob(cv.current, "image/jpeg", 0.92), fname());
  const share = async () => {
    if (!cv.current) return;
    const b = await toBlob(cv.current, "image/jpeg", 0.92);
    const file = new File([b], fname(), { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.clipboard.writeText(caption).catch(() => {});
        await navigator.share({ files: [file], text: caption, title: a.title });
      } catch (e) {
        if ((e as Error).name !== "AbortError") toast(errMsg(e), "bad");
      }
    } else {
      toast("Sharing images works on phones. On a computer: Download, then upload to Facebook.");
      doDownload();
    }
  };

  return (
    <div className="card">
      <h3>
        📱 Social post maker <span className="muted small">one click → image + caption for Facebook, WhatsApp, Instagram, TikTok</span>
      </h3>
      <div className="ds">
        <div className="ds-l">
          <label>
            Story
            <select
              value={a.slug}
              onChange={(e) => {
                const art = arts.find((x) => x.slug === e.target.value)!;
                setA(art);
                reset(art);
                history.replaceState(null, "", `#/social/${art.slug}`);
              }}
            >
              {arts.map((x) => (
                <option key={x.slug} value={x.slug}>
                  {x.status === "draft" ? "📝 " : ""}
                  {x.title.slice(0, 70)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Size
            <select value={fmt} onChange={(e) => setFmt(e.target.value as Fmt)}>
              {Object.entries(FORMATS).map(([k, f]) => (
                <option key={k} value={k}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Style
            <select
              value={style}
              onChange={(e) => {
                const v = e.target.value as Style;
                setStyle(v);
                if (v === "breaking" && !/BREAKING|උණුසුම්/.test(label)) setLabel(a.lang === "en" ? "BREAKING" : "⚡ උණුසුම් පුවත්");
              }}
            >
              <option value="classic">Classic (photo + headline)</option>
              <option value="breaking">⚡ Breaking news</option>
              <option value="quote">Big headline (no photo)</option>
            </select>
          </label>
          <label>
            Label
            <input type="text" maxLength={26} list="soLabs" value={label} onChange={(e) => setLabel(e.target.value)} />
            <datalist id="soLabs">
              {["ප්‍රවෘත්ති", "⚡ උණුසුම් පුවත්", "BREAKING", "විශේෂ වාර්තාව", "ක්‍රීඩා", "තාක්ෂණ"].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </datalist>
          </label>
          <label>
            Headline <span className="hint">*stars* = gold words</span>
            <textarea rows={3} maxLength={140} value={headline} onChange={(e) => setHeadline(e.target.value)} />
          </label>
          <label>
            Caption
            <textarea rows={7} value={caption} onChange={(e) => setCaption(e.target.value)} />
          </label>
          <div className="row">
            <button className="btn sm" onClick={async () => (await copyText(caption)) && toast("Caption copied ✓", "ok")}>
              📋 Copy caption
            </button>
            <button className="btn sm ghost" onClick={() => reset(a)}>
              ↺ Reset text
            </button>
          </div>
        </div>
        <div className="ds-r">
          <div className="so-stage">
            <canvas ref={cv} style={{ fontFamily: SI_FONT }} />
          </div>
          <div className="row" style={{ marginTop: 12, justifyContent: "center" }}>
            <button className="btn primary" onClick={doDownload}>
              ⬇ Download image
            </button>
            <button className="btn yt" onClick={share}>
              📤 Share…
            </button>
            <a className="btn" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(urlOf(a))}`} target="_blank" rel="noopener">
              Facebook ↗
            </a>
            <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(caption)}`} target="_blank" rel="noopener">
              WhatsApp ↗
            </a>
          </div>
          <p className="muted small" style={{ textAlign: "center" }}>
            On a phone, <b>Share…</b> sends the image + caption straight to WhatsApp, Facebook or Instagram.
          </p>
        </div>
      </div>
    </div>
  );
}
