/** Shared helpers for the canvas-based designers (social posts, thumbnails, banners). */
import { BRAND } from "@/lib/config";

export const C = { red: BRAND.red, navy: BRAND.navy, gold: BRAND.gold, dred: BRAND.darkRed };
export const SI_FONT = `"Noto Sans Sinhala", Inter, sans-serif`;

export const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => res(i);
    i.onerror = () => rej(new Error("Couldn't load image"));
    i.src = src;
  });

export const fileImg = (file: File) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error("Not an image file"));
    i.src = URL.createObjectURL(file);
  });

export const toBlob = (cv: HTMLCanvasElement, type = "image/jpeg", q = 0.92) =>
  new Promise<Blob>((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't export image"))), type, q));

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** Draws `img` to cover the W×H box at (x,y); ox/oy pick the focal point (0..1). */
export function cover(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, W: number, H: number, zoom = 1, ox = 0.5, oy = 0.5) {
  const r = Math.max(W / img.width, H / img.height) * zoom;
  const w = img.width * r;
  const h = img.height * r;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, W, H);
  ctx.clip();
  ctx.drawImage(img, x + (W - w) * ox, y + (H - h) * oy, w, h);
  ctx.restore();
}

export function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

export async function loadFonts() {
  try {
    await Promise.all([
      document.fonts.load('700 50px "Noto Sans Sinhala"', "ශ්‍රී ලංකා"),
      document.fonts.load('800 40px "Inter"', "Kavora"),
      document.fonts.load('600 20px "Inter"', "A"),
    ]);
  } catch {
    /* fonts are best-effort */
  }
}

/* ---------- headline layout with *gold* highlights ---------- */

export interface Tok {
  w: string;
  hi: boolean;
  width?: number;
  br?: boolean;
}

export function tokens(text: string): Tok[] {
  const out: Tok[] = [];
  let hi = false;
  String(text)
    .split("\n")
    .forEach((line, li) => {
      if (li) out.push({ w: "", hi: false, br: true });
      line
        .split(/\s+/)
        .filter(Boolean)
        .forEach((raw) => {
          let w = raw;
          let s = hi;
          if (w.startsWith("*")) {
            s = hi = true;
            w = w.slice(1);
          }
          let end = false;
          if (w.endsWith("*")) {
            end = true;
            w = w.slice(0, -1);
          }
          if (w) out.push({ w, hi: s });
          if (end) hi = false;
        });
    });
  return out;
}

export interface Fitted {
  lines: (Tok & { width: number })[][];
  fs: number;
  lh: number;
  sp: number;
}

/** Shrinks the font from `big` to `small` until the headline fits `maxLines`. */
export function fitHeadline(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number, big: number, small: number, lhRatio = 1.22): Fitted {
  const toks = tokens(text);
  let fs = big;
  let lines: (Tok & { width: number })[][] = [];
  for (; fs >= small; fs -= 4) {
    ctx.font = `700 ${fs}px ${SI_FONT}`;
    const sp = ctx.measureText(" ").width;
    lines = [];
    let cur: (Tok & { width: number })[] = [];
    let cw = 0;
    for (const t of toks) {
      if (t.br) {
        lines.push(cur);
        cur = [];
        cw = 0;
        continue;
      }
      const w = ctx.measureText(t.w).width;
      if (cur.length && cw + sp + w > maxW) {
        lines.push(cur);
        cur = [];
        cw = 0;
      }
      cur.push({ ...t, width: w });
      cw += (cur.length > 1 ? sp : 0) + w;
    }
    if (cur.length) lines.push(cur);
    if (lines.length <= maxLines) break;
  }
  fs = Math.max(fs, small);
  ctx.font = `700 ${fs}px ${SI_FONT}`;
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    const last = lines[maxLines - 1];
    if (last.length) last[last.length - 1] = { ...last[last.length - 1], w: last[last.length - 1].w + "…" };
  }
  return { lines, fs, lh: fs * lhRatio, sp: ctx.measureText(" ").width };
}

export function drawHeadline(ctx: CanvasRenderingContext2D, r: Fitted, x: number, yTop: number, center: boolean, W: number, shadow = 18) {
  ctx.font = `700 ${r.fs}px ${SI_FONT}`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.shadowColor = "rgba(0,0,0,.65)";
  ctx.shadowBlur = shadow;
  ctx.shadowOffsetY = 4;
  r.lines.forEach((line, i) => {
    const lw = line.reduce((a, t) => a + t.width, 0) + r.sp * (line.length - 1);
    let cx = center ? (W - lw) / 2 : x;
    line.forEach((t) => {
      ctx.fillStyle = t.hi ? C.gold : "#fff";
      ctx.fillText(t.w, cx, yTop + i * r.lh);
      cx += t.width + r.sp;
    });
  });
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

/** Slanted category label ("ප්‍රවෘත්ති"); returns its height. */
export function drawLabel(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string, s = 1) {
  if (!text) return 0;
  ctx.font = `700 ${Math.round(34 * s)}px ${SI_FONT}`;
  const w = ctx.measureText(text).width + 44 * s;
  const h = 60 * s;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.4)";
  ctx.shadowBlur = 18 * s;
  ctx.shadowOffsetY = 6 * s;
  ctx.translate(x, y);
  ctx.transform(1, 0, -0.14, 1, 0, 0);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  ctx.fillStyle = color === C.gold ? C.navy : "#fff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(text, x + 18 * s, y + h / 2 + 1);
  return h;
}

export const labelWidth = (ctx: CanvasRenderingContext2D, text: string, s = 1) => {
  ctx.font = `700 ${Math.round(34 * s)}px ${SI_FONT}`;
  return ctx.measureText(text).width + 44 * s;
};

/** Red · gold · navy brand strip along the bottom edge. */
export function brandBar(ctx: CanvasRenderingContext2D, W: number, H: number, h: number) {
  ctx.fillStyle = C.red;
  ctx.fillRect(0, H - h, W * 0.62, h);
  ctx.fillStyle = C.gold;
  ctx.fillRect(W * 0.62, H - h, W * 0.02, h);
  ctx.fillStyle = C.navy;
  ctx.fillRect(W * 0.64, H - h, W * 0.36, h);
}

/** White rounded "plate" with the horizontal logo. */
export function logoPlate(ctx: CanvasRenderingContext2D, logo: HTMLImageElement, x: number, y: number, lh: number, ratio: number, s = 1) {
  const lw = lh * ratio;
  ctx.shadowColor = "rgba(0,0,0,.35)";
  ctx.shadowBlur = 22 * s;
  ctx.shadowOffsetY = 6 * s;
  ctx.fillStyle = "rgba(255,255,255,.96)";
  rrect(ctx, x, y, lw + 32 * s, lh + 20 * s, 14 * s);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.drawImage(logo, x + 16 * s, y + 10 * s, lw, lh);
}

export function stripes(ctx: CanvasRenderingContext2D, W: number, H: number, col: string, step = 46) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  for (let i = -H; i < W; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, H);
    ctx.lineTo(i + H, 0);
    ctx.stroke();
  }
  ctx.restore();
}
