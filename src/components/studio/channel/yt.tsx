"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { API_ENABLE_URL, dropTokens, googleToken, YT_FULL, ytApi, YtError } from "../lib/google";
import { errMsg } from "../lib/util";

/* ---------- YouTube Data API shapes (only the fields Studio uses) ---------- */
export interface Thumbs {
  default?: { url: string };
  medium?: { url: string };
  high?: { url: string };
}
export interface YtChannel {
  id: string;
  snippet: { title: string; customUrl?: string; thumbnails?: Thumbs };
  statistics?: { subscriberCount?: string; videoCount?: string; viewCount?: string };
  brandingSettings?: {
    channel?: { description?: string; keywords?: string; country?: string; defaultLanguage?: string; unsubscribedTrailer?: string; [k: string]: unknown };
    image?: { bannerExternalUrl?: string; [k: string]: unknown };
  };
  contentDetails?: { relatedPlaylists?: { uploads?: string } };
}
export interface YtVideo {
  id: string;
  snippet: {
    title: string;
    description?: string;
    tags?: string[];
    categoryId?: string;
    defaultLanguage?: string;
    defaultAudioLanguage?: string;
    publishedAt: string;
    thumbnails?: Thumbs;
  };
  status?: {
    privacyStatus?: string;
    uploadStatus?: string;
    publishAt?: string;
    madeForKids?: boolean;
    embeddable?: boolean;
    publicStatsViewable?: boolean;
    license?: string;
  };
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
  contentDetails?: { duration?: string };
}
export interface YtPlaylist {
  id: string;
  snippet: { title: string; description?: string; defaultLanguage?: string; thumbnails?: Thumbs };
  status?: { privacyStatus?: string };
  contentDetails?: { itemCount?: number };
}

/** Session cache shared by all channel tabs (survives tab switches like the old Studio). */
export const S: {
  clientId: string;
  ch: YtChannel | null;
  uploads: YtVideo[] | null;
  upNext: string | null;
  playlists: YtPlaylist[] | null;
  tab: string;
} = { clientId: "", ch: null, uploads: null, upNext: null, playlists: null, tab: "overview" };

export function resetCache() {
  S.ch = S.uploads = S.playlists = null;
  S.upNext = null;
}

export async function tok() {
  if (!S.clientId) throw Object.assign(new YtError("No Google OAuth Client ID — add it in Settings → YouTube"), { code: "NO_CLIENT" });
  return googleToken(S.clientId, YT_FULL);
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function api<T = any>(path: string, opts?: Parameters<typeof ytApi>[2]): Promise<T> {
  return ytApi<T>(await tok(), path, opts);
}

export async function loadChannel() {
  const r = await api<{ items?: YtChannel[] }>("channels?part=snippet,statistics,brandingSettings,contentDetails,status&mine=true");
  S.ch = r.items?.[0] || null;
  if (!S.ch) throw new Error("This Google account has no YouTube channel. Disconnect and sign in with kavoranewslkofficial@gmail.com.");
  return S.ch;
}

export async function loadPlaylists(force = false) {
  if (S.playlists && !force) return S.playlists;
  const out: YtPlaylist[] = [];
  let page = "";
  do {
    const r = await api<{ items?: YtPlaylist[]; nextPageToken?: string }>(`playlists?part=snippet,status,contentDetails&mine=true&maxResults=50${page ? `&pageToken=${page}` : ""}`);
    out.push(...(r.items || []));
    page = r.nextPageToken || "";
  } while (page && out.length < 200);
  return (S.playlists = out);
}

export async function loadUploads(more = false) {
  if (S.uploads && !more) return S.uploads;
  const ch = S.ch!;
  const up = ch.contentDetails?.relatedPlaylists?.uploads;
  if (!more) {
    S.uploads = [];
    S.upNext = null;
  }
  const list = S.uploads!;
  if (!up || (Number(ch.statistics?.videoCount) === 0 && !more)) return list;
  let pi: { items?: { contentDetails: { videoId: string } }[]; nextPageToken?: string };
  try {
    pi = await api(`playlistItems?part=contentDetails&maxResults=50&playlistId=${up}${more && S.upNext ? `&pageToken=${S.upNext}` : ""}`);
  } catch (e) {
    if ((e as YtError).status === 404) return list;
    throw e;
  }
  S.upNext = pi.nextPageToken || null;
  const ids = (pi.items || []).map((x) => x.contentDetails.videoId);
  if (ids.length) {
    const v = await api<{ items?: YtVideo[] }>(`videos?part=snippet,status,statistics,contentDetails&id=${ids.join(",")}&maxResults=50`);
    const byId = Object.fromEntries((v.items || []).map((x) => [x.id, x]));
    list.push(...ids.map((id) => byId[id]).filter(Boolean));
  }
  return list;
}

export async function saveBranding({ channel = {}, image }: { channel?: Record<string, unknown>; image?: Record<string, unknown> } = {}) {
  const ch = S.ch!;
  const bs = ch.brandingSettings || {};
  const merged: Record<string, unknown> = { ...(bs.channel || {}), ...channel };
  for (const k of Object.keys(merged)) if (merged[k] === null || merged[k] === "") delete merged[k];
  const im = { ...(bs.image || {}), ...(image || {}) };
  const body = { id: ch.id, brandingSettings: { channel: merged, ...(Object.keys(im).length ? { image: im } : {}) } };
  const r = await api<{ brandingSettings?: YtChannel["brandingSettings"] }>("channels?part=brandingSettings", { method: "PUT", body: JSON.stringify(body) });
  ch.brandingSettings = r.brandingSettings || (body.brandingSettings as YtChannel["brandingSettings"]);
  return r;
}

export async function applyBanner(blob: Blob) {
  if (blob.size > 6 * 1048576) throw new Error("Banner must be under 6 MB");
  const b = await api<{ url?: string }>("channelBanners/insert?uploadType=media", { method: "POST", upload: true, body: blob, headers: { "Content-Type": blob.type || "image/jpeg" } });
  if (!b.url) throw new Error("YouTube didn't return a banner URL");
  await saveBranding({ image: { bannerExternalUrl: b.url } });
  return b.url;
}

export async function setThumbnail(videoId: string, blob: Blob) {
  if (blob.size > 2 * 1048576) throw new Error("Thumbnail must be under 2 MB");
  return api<{ items?: Thumbs[] }>(`thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`, {
    method: "POST",
    upload: true,
    body: blob,
    headers: { "Content-Type": blob.type || "image/jpeg" },
  });
}

/* ---------- helpers ---------- */
export const dur = (iso?: string) => {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || "");
  if (!m) return "";
  const h = +m[1] || 0;
  const mi = +m[2] || 0;
  const se = +m[3] || 0;
  return (h ? `${h}:${String(mi).padStart(2, "0")}` : mi) + ":" + String(se).padStart(2, "0");
};
export const bannerFull = (u?: string, w = 1280) => (u ? `${u}=w${w}-fcrop64=1,00000000ffffffff-k-c0xffffffff-no-nd-rj` : "");
export const chUrl = () => `https://www.youtube.com/channel/${S.ch?.id}`;
export const studioUrl = (p = "") => `https://studio.youtube.com/channel/${S.ch?.id}${p}`;

/** Friendly plain-text version for toasts. */
export function errText(e: unknown) {
  const m = errMsg(e);
  const y = e as YtError;
  if (m === "API_DISABLED") return "YouTube Data API v3 is not enabled in Google Cloud — enable it, wait 2 minutes, then try again.";
  if (y?.status === 401) return "Google session expired — connect again.";
  if (y?.reason === "quotaExceeded" || /quota/i.test(m)) return "Today's free YouTube API quota is used up. It resets around 1:30 PM Sri Lanka time.";
  if (y?.reason === "insufficientPermissions" || /insufficient/i.test(m)) return "Google permission missing — connect again and tick all checkboxes.";
  if (/thumbnail/i.test(m) && (y?.status === 403 || /permission/i.test(m))) return "Custom thumbnails need a verified channel — verify at youtube.com/verify.";
  return m;
}

/** Rich, actionable error explanation (links + reconnect). */
export function YtErr({ e, onReconnect }: { e: unknown; onReconnect?: () => void }): ReactNode {
  const m = errMsg(e);
  const y = e as YtError;
  const reconnect = (label: string) => (
    <a
      href="#"
      onClick={async (ev) => {
        ev.preventDefault();
        dropTokens();
        try {
          await tok();
          onReconnect?.();
        } catch {
          /* user cancelled */
        }
      }}
    >
      {label}
    </a>
  );
  if (m === "API_DISABLED")
    return (
      <>
        <b>YouTube Data API v3 is not enabled</b> in Google Cloud.{" "}
        <a href={API_ENABLE_URL} target="_blank" rel="noopener">
          Open it → click ENABLE
        </a>
        , wait 2 minutes, then try again.
      </>
    );
  if (y?.status === 401) return <>Google session expired. {reconnect("Connect again")}.</>;
  if (y?.reason === "quotaExceeded" || /quota/i.test(m))
    return (
      <>
        Today&apos;s free YouTube API quota is used up. It resets every day around <b>1:30 PM Sri Lanka time</b>.
      </>
    );
  if (y?.reason === "insufficientPermissions" || /insufficient/i.test(m))
    return (
      <>
        Google permission missing. {reconnect("Connect again")} and tick <b>all</b> checkboxes on the Google screen.
      </>
    );
  if (/thumbnail/i.test(m) && (y?.status === 403 || /permission/i.test(m)))
    return (
      <>
        Custom thumbnails need a <b>verified channel</b>. Verify with your phone at{" "}
        <a href="https://www.youtube.com/verify" target="_blank" rel="noopener">
          youtube.com/verify
        </a>{" "}
        (2 min), then try again.
      </>
    );
  if (/bannerExternalUrl|banner/i.test(m) && /invalid|size|dimension/i.test(m))
    return <>YouTube rejected the banner image: {m} — use a 16:9 image, at least 2048×1152, under 6 MB.</>;
  return <>{m}</>;
}

export function PrivPill({ v, abs = false }: { v: YtVideo; abs?: boolean }) {
  const s = v.status || {};
  const c = abs ? "pv abs" : "pv";
  if (s.uploadStatus && s.uploadStatus !== "processed") return <span className={`${c} proc`}>⏳ {s.uploadStatus}</span>;
  if (s.privacyStatus === "private" && s.publishAt)
    return (
      <span className={`${c} sched`} title={s.publishAt}>
        🕒 scheduled
      </span>
    );
  return (
    <span className={`${c} ${s.privacyStatus || ""}`}>
      {s.privacyStatus === "public" ? "🌐" : s.privacyStatus === "unlisted" ? "🔗" : "🔒"} {s.privacyStatus || ""}
    </span>
  );
}

/** Like useLoad, but keeps the raw error object so YtErr can explain API failures. */
export function useYt<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<{ data?: T; error?: unknown; loading: boolean }>({ loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    load().then(
      (data) => live && setState({ data, loading: false }),
      (error) => live && setState({ error: error ?? new Error("Unknown error"), loading: false }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  const reload = useCallback(() => setN((x) => x + 1), []);
  return { ...state, reload };
}
