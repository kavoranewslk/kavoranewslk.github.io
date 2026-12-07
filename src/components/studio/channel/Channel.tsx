"use client";

import { useCallback, useEffect, useState } from "react";
import { SITE } from "@/lib/config";
import { useStudio } from "../StudioContext";
import { forgetGoogle, hasToken, KIT, YT_KIT } from "../lib/google";
import { copyText, nf } from "../lib/util";
import { UploadDialog, YtSetupDialog } from "../pages/VideoDialogs";
import { Loading, useUI } from "../ui/UI";
import { Branding } from "./Branding";
import { ChannelVideos } from "./ChannelVideos";
import { Details } from "./Details";
import { Playlists } from "./Playlists";
import { ThumbsTab } from "./ThumbMaker";
import { Automation } from "./Automation";
import { YtAnalytics } from "./YtAnalytics";
import { connectPermanently, serverToken } from "../lib/ytServer";
import { bannerFull, chUrl, errText, loadChannel, loadPlaylists, loadUploads, PrivPill, resetCache, S, studioUrl, tok, useYt, YtErr } from "./yt";

export const TABS = [
  ["overview", "📊 Overview"],
  ["branding", "🎨 Branding"],
  ["details", "✍️ Details"],
  ["videos", "🎬 Videos"],
  ["playlists", "📂 Playlists"],
  ["thumbs", "🖼 Thumbnail maker"],
  ["automation", "⚡ Automation"],
  ["ytanalytics", "📈 Analytics"],
] as const;
export type TabKey = (typeof TABS)[number][0];

export interface TabProps {
  go(t: TabKey | "upload"): void;
  /** Reload the channel and re-render the current tab. */
  refresh(tab?: TabKey): void;
  upload(): void;
}

type Phase = "noclient" | "connect" | "loading" | "error" | "ready";

export function Channel({ initialTab }: { initialTab?: string }) {
  const { settings } = useStudio();
  const { toast, dialog } = useUI();
  S.clientId = settings.youtube?.google_client_id || "";
  const [phase, setPhase] = useState<Phase>("loading");
  const [err, setErr] = useState<unknown>(null);
  const [tab, setTab] = useState<TabKey>(() => (TABS.some(([t]) => t === initialTab) ? (initialTab as TabKey) : (S.tab as TabKey)));
  const [ver, setVer] = useState(0);

  const load = useCallback(async () => {
    if (!S.clientId) return setPhase("noclient");
    if (!hasToken() && !(await serverToken())) return setPhase("connect");
    setPhase("loading");
    try {
      await loadChannel();
      setPhase("ready");
      setVer((v) => v + 1);
    } catch (e) {
      setErr(e);
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.has("yt") || q.has("yt_error")) {
      if (q.get("yt") === "connected") toast("YouTube connected permanently ✓ Automation is ON", "ok");
      else toast(`Google connect failed: ${q.get("yt_error")}`, "bad");
      history.replaceState(null, "", location.pathname + location.hash);
    }
    load();
    const onChange = () => {
      resetCache();
      load();
    };
    addEventListener("kv-channel-changed", onChange);
    return () => removeEventListener("kv-channel-changed", onChange);
  }, [load]);

  const openTab = useCallback((t: TabKey) => {
    S.tab = t;
    setTab(t);
    history.replaceState(null, "", `#/channel/${t}`);
  }, []);

  const upload = useCallback(
    () =>
      dialog((close) => (
        <UploadDialog
          onClose={close}
          onDone={() => {
            S.uploads = null;
            setTimeout(() => {
              openTab("videos");
              load();
            }, 1500);
          }}
        />
      )),
    [dialog, openTab, load],
  );

  const tabProps: TabProps = {
    go: (t) => (t === "upload" ? upload() : openTab(t)),
    refresh: (t) => {
      if (t) openTab(t);
      load();
    },
    upload,
  };

  const disconnect = async () => {
    forgetGoogle();
    resetCache();
    if (await serverToken()) {
      toast("Browser session cleared. The permanent connection is still ON — disconnect it in ⚡ Automation.", "ok");
      openTab("automation");
    } else toast("Google disconnected", "ok");
    load();
  };

  if (phase === "noclient")
    return (
      <div className="card ch-connect">
        <div className="ch-yt">▶</div>
        <h2>Connect your YouTube channel</h2>
        <p className="muted">
          Add your <b>Google OAuth Client ID</b> in Settings first (one-time setup).
        </p>
        <a className="btn primary" href="#/settings">
          Open Settings
        </a>
      </div>
    );
  if (phase === "connect")
    return (
      <div className="card ch-connect">
        <div className="ch-yt">▶</div>
        <h2>
          Manage <span style={{ color: "#ff0033" }}>@kavoranewstv</span> from Studio
        </h2>
        <p className="muted">Banner · profile · watermark · description · keywords · videos · thumbnails · playlists — all in one place.</p>
        <div className="row" style={{ justifyContent: "center" }}>
          <button
            className="btn yt"
            style={{ fontSize: 16, padding: "12px 22px" }}
            onClick={async () => {
              try {
                await connectPermanently();
              } catch (e) {
                toast(errText(e), "bad");
              }
            }}
          >
            🔒 Connect permanently (automation)
          </button>
          <button
            className="btn"
            onClick={async () => {
              try {
                await tok();
                load();
              } catch (e) {
                toast(errText(e), "bad");
              }
            }}
          >
            Connect for this tab only
          </button>
        </div>
        <p className="muted small">
          <b>Permanent</b> = Studio stays connected for everyone on the team and scheduled rules run even when the Studio is closed.
        </p>
        <ol className="ch-steps small">
          <li>
            Choose <b>{SITE.email}</b> (the channel owner).
          </li>
          <li>
            If Google says “<i>Google hasn&apos;t verified this app</i>” → click <b>Continue</b> (it&apos;s your own app).
          </li>
          <li>
            Tick <b>all</b> permissions → <b>Continue</b>. You stay connected until you close the browser tab.
          </li>
        </ol>
      </div>
    );
  if (phase === "loading" || !S.ch) {
    if (phase === "error")
      return (
        <div className="card">
          <h3>Couldn&apos;t load the channel</h3>
          <div className="note">
            <YtErr e={err} onReconnect={load} />
          </div>
          <div className="row">
            <button className="btn" onClick={load}>
              ↻ Retry
            </button>
            <button
              className="btn ghost"
              onClick={() => {
                forgetGoogle();
                load();
              }}
            >
              Disconnect Google
            </button>
          </div>
        </div>
      );
    return <Loading text="Loading channel…" />;
  }

  const c = S.ch;
  const sn = c.snippet;
  const st = c.statistics || {};
  const ban = c.brandingSettings?.image?.bannerExternalUrl;
  const expected = settings.youtube?.channel_id;

  return (
    <>
      {expected && expected !== c.id && (
        <div className="note">
          ⚠ You&apos;re connected to <b>{sn.title}</b>, not the channel saved in Settings (<code>{expected}</code>).{" "}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              disconnect();
            }}
          >
            Switch Google account
          </a>
        </div>
      )}
      <div className="card ch-hero">
        <div className="ch-banner" style={ban ? { backgroundImage: `url('${bannerFull(ban, 2120)}')` } : undefined}>
          {!ban && (
            <span>
              No banner yet —{" "}
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  openTab("branding");
                }}
              >
                add one
              </a>
            </span>
          )}
        </div>
        <div className="ch-id">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="ch-av"
            src={sn.thumbnails?.high?.url || sn.thumbnails?.default?.url || YT_KIT.profileIcon}
            alt=""
            onError={(e) => {
              const i = e.currentTarget;
              i.onerror = null;
              i.src = YT_KIT.profileIcon;
              i.style.opacity = ".35";
            }}
          />
          <div className="ch-meta">
            <h2>{sn.title}</h2>
            <div className="muted small">
              {sn.customUrl || ""} · <b>{nf(st.subscriberCount, 1e3)}</b> subscribers · <b>{nf(st.videoCount, 1e3)}</b> videos · <b>{nf(st.viewCount, 1e3)}</b> views
            </div>
          </div>
          <div className="ch-acts">
            <button className="btn yt" onClick={upload}>
              ⬆ Upload video
            </button>
            <a className="btn" href={chUrl()} target="_blank" rel="noopener">
              View channel ↗
            </a>
            <a className="btn" href={studioUrl()} target="_blank" rel="noopener">
              YouTube Studio ↗
            </a>
            <button className="btn ghost sm" title="Disconnect Google account" onClick={disconnect}>
              ⏏
            </button>
          </div>
        </div>
      </div>
      <nav className="ch-tabs">
        {TABS.map(([t, l]) => (
          <button key={t} className={t === tab ? "on" : ""} onClick={() => openTab(t)}>
            {l}
          </button>
        ))}
      </nav>
      <div key={`${tab}-${ver}`}>
        {tab === "overview" && <Overview {...tabProps} />}
        {tab === "branding" && <Branding {...tabProps} />}
        {tab === "details" && <Details {...tabProps} />}
        {tab === "videos" && <ChannelVideos {...tabProps} />}
        {tab === "playlists" && <Playlists {...tabProps} />}
        {tab === "thumbs" && <ThumbsTab {...tabProps} />}
        {tab === "automation" && <Automation {...tabProps} />}
        {tab === "ytanalytics" && <YtAnalytics />}
      </div>
    </>
  );
}

/** Wraps a tab's async load with the shared spinner / error / retry UI. */
export function TabError({ e, retry }: { e: unknown; retry(): void }) {
  return (
    <div className="card">
      <div className="note">
        <YtErr e={e} onReconnect={retry} />
      </div>
      <button className="btn" onClick={retry}>
        ↻ Retry
      </button>
    </div>
  );
}

export function ManualRows() {
  const { settings } = useStudio();
  const { toast } = useUI();
  const email = settings.site?.email || SITE.email;
  const rows: [string, string, string, string?][] = [
    ["Name", "Kavora News", studioUrl("/editing/details")],
    ["Profile picture", "kavora-youtube-profile-800.png", studioUrl("/editing/images"), `${KIT}/kavora-youtube-profile-800.png`],
    ["Link · Website", SITE.url, studioUrl("/editing/details")],
    ["Contact email", email, studioUrl("/editing/details")],
  ];
  return (
    <div className="ch-manual">
      {rows.map(([l, val, url, dl]) => (
        <div key={l}>
          <span className="muted small">{l}</span>
          <code>{val}</code>
          {dl ? (
            <a className="btn sm" href={dl} download>
              ⬇
            </a>
          ) : (
            <button className="btn sm" onClick={async () => (await copyText(val)) && toast("Copied ✓", "ok")}>
              Copy
            </button>
          )}
          <a className="btn sm ghost" href={url} target="_blank" rel="noopener">
            Open ↗
          </a>
        </div>
      ))}
    </div>
  );
}

function Overview({ go }: TabProps) {
  const { dialog } = useUI();
  const { data, error, loading, reload } = useYt(async () => {
    const [pls, ups] = await Promise.all([loadPlaylists().catch(() => []), loadUploads().catch(() => [])]);
    return { pls, ups };
  });
  if (loading) return <Loading />;
  if (error || !data) return <TabError e={error} retry={reload} />;
  const { pls, ups } = data;
  const c = S.ch!;
  const bc = c.brandingSettings?.channel || {};
  const img = c.brandingSettings?.image || {};
  const avUrl = c.snippet.thumbnails?.default?.url || "";
  const checks: { ok: boolean; t: string; s: string; go: TabKey | "upload" }[] = [
    { ok: !!img.bannerExternalUrl, t: "Channel banner", s: "Banner එක", go: "branding" },
    { ok: !!avUrl && !/\/ytc\//.test(avUrl), t: "Profile picture", s: "Profile picture එක", go: "branding" },
    { ok: /^kavora\s+news$/i.test(c.snippet.title.trim()), t: "Channel name “Kavora News”", s: `දැන් තියෙන්නේ: ${c.snippet.title}`, go: "details" },
    { ok: (bc.description || "").length >= 150, t: "Channel description", s: "Description එක", go: "details" },
    { ok: !!bc.keywords, t: "Search keywords", s: "Keywords", go: "details" },
    { ok: bc.country === "LK", t: "Country · Sri Lanka", s: "රට", go: "details" },
    { ok: !!bc.defaultLanguage, t: "Channel language", s: "භාෂාව", go: "details" },
    { ok: pls.length >= 3, t: "Playlists (3 or more)", s: `දැනට ${pls.length}`, go: "playlists" },
    { ok: Number(c.statistics?.videoCount) > 0, t: "First video uploaded", s: "පළමු වීඩියෝව", go: "upload" },
    { ok: !!bc.unsubscribedTrailer, t: "Channel trailer for new visitors", s: "Trailer එක", go: "details" },
  ];
  const done = checks.filter((x) => x.ok).length;
  const pct = Math.round((done / checks.length) * 100);
  const col = pct >= 80 ? "var(--ok)" : pct >= 50 ? "var(--warn)" : "var(--red)";
  return (
    <div className="cols">
      <div className="card">
        <h3>
          Channel health{" "}
          <span className="muted small">
            {done}/{checks.length} done
          </span>
        </h3>
        <div className="ch-score">
          <div className="ring" style={{ ["--p" as string]: pct, ["--c" as string]: col }}>
            <b>{pct}%</b>
          </div>
          <div>
            <p style={{ margin: "0 0 10px" }}>{pct === 100 ? "🎉 Your channel is fully set up!" : "Fix the red items to make the channel look professional and rank better in search."}</p>
            <button className="btn yt" onClick={() => dialog((close) => <YtSetupDialog onClose={close} />)}>
              ⚡ Auto-fix with Kavora branding
            </button>
            <p className="muted small" style={{ margin: "8px 0 0" }}>
              Banner · description · keywords · country · language · watermark · playlists
            </p>
          </div>
        </div>
        <ul className="ch-checks">
          {checks.map((x) => (
            <li key={x.t} className={x.ok ? "ok" : "no"}>
              <i>{x.ok ? "✓" : "✕"}</i>
              <div>
                <b>{x.t}</b>
                <span className="muted small">{x.s}</span>
              </div>
              {!x.ok && (
                <button className="btn sm" onClick={() => go(x.go)}>
                  Fix →
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <div className="card">
          <h3>
            Latest videos{" "}
            <button className="btn sm ghost" onClick={() => go("videos")}>
              All →
            </button>
          </h3>
          {ups.length ? (
            <ul className="list">
              {ups.slice(0, 6).map((v) => (
                <li key={v.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="thumb" src={v.snippet.thumbnails?.medium?.url || ""} alt="" />
                  <a href={`https://youtu.be/${v.id}`} target="_blank" rel="noopener">
                    {v.snippet.title}
                  </a>
                  <span className="muted small">👁 {nf(v.statistics?.viewCount, 1e3)}</span>
                  <PrivPill v={v} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty" style={{ padding: 24 }}>
              <b>🎬</b>No videos yet
              <br />
              <button className="btn yt" style={{ marginTop: 12 }} onClick={() => go("upload")}>
                ⬆ Upload your first video
              </button>
            </div>
          )}
        </div>
        <div className="card">
          <h3>Only in YouTube Studio</h3>
          <p className="muted small" style={{ marginTop: -6 }}>
            YouTube doesn&apos;t let apps change these. Copy → paste (1 minute):
          </p>
          <ManualRows />
        </div>
      </div>
    </div>
  );
}
