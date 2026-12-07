"use client";

import { useState } from "react";
import { ANALYTICS_ENABLE_URL } from "../lib/google";
import { ytFn } from "../lib/ytServer";
import { nf } from "../lib/util";
import { Loading, useUI } from "../ui/UI";
import { useYt } from "./yt";

interface Report {
  ok: boolean;
  error?: string;
  start: string;
  end: string;
  channel: { viewCount?: string; subscriberCount?: string; videoCount?: string };
  daily: { day: string; views: number; minutes: number; subs: number; likes: number }[];
  top: { id: string; title: string; views: number; minutes: number; avg: number }[];
}

let remembered = 28;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

export function YtAnalytics() {
  const [days, setDays] = useState(remembered);
  const { toast } = useUI();
  const { data, error, loading, reload } = useYt(async () => {
    const r = await ytFn<Report>("analytics", { days });
    if (!r.ok) throw new Error(r.error || "Analytics failed");
    return r as Report;
  }, [days]);

  const pick = (
    <div className="row" style={{ marginBottom: 12 }}>
      {[7, 28, 90, 365].map((d) => (
        <button
          key={d}
          className={`btn sm ${d === days ? "primary" : ""}`}
          onClick={() => {
            remembered = d;
            setDays(d);
          }}
        >
          {d === 365 ? "1 year" : `${d} days`}
        </button>
      ))}
      <button className="btn sm ghost" onClick={reload}>
        ↻
      </button>
    </div>
  );

  if (loading) return <>{pick}<Loading text="Loading YouTube Analytics…" /></>;
  if (error || !data) {
    const m = error instanceof Error ? error.message : String(error);
    return (
      <>
        {pick}
        <div className="card">
          <div className="note">
            {/NOT_CONNECTED/.test(m) ? (
              <>YouTube Analytics needs the <b>permanent connection</b> — open ⚡ Automation and click “Connect permanently”.</>
            ) : /API_DISABLED/.test(m) ? (
              <>
                <b>YouTube Analytics API</b> is not enabled.{" "}
                <a href={ANALYTICS_ENABLE_URL} target="_blank" rel="noopener">
                  Enable it here ↗
                </a>{" "}
                then wait 2 minutes.
              </>
            ) : /insufficient|scope|permission/i.test(m) ? (
              <>Analytics permission is missing — reconnect in ⚡ Automation and tick every checkbox.</>
            ) : (
              m
            )}
          </div>
          <button
            className="btn"
            onClick={() => {
              toast("Retrying…");
              reload();
            }}
          >
            ↻ Retry
          </button>
        </div>
      </>
    );
  }

  const sum = (k: "views" | "minutes" | "subs" | "likes") => data.daily.reduce((s, d) => s + (d[k] || 0), 0);
  const maxV = Math.max(1, ...data.daily.map((d) => d.views));
  const kpis: [string, string, string][] = [
    ["👁", nf(sum("views"), 1e4), "Views"],
    ["⏱", nf(Math.round(sum("minutes") / 60), 1e4), "Watch hours"],
    ["➕", (sum("subs") >= 0 ? "+" : "") + nf(sum("subs"), 1e4), "Net subscribers"],
    ["👍", nf(sum("likes"), 1e4), "Likes"],
  ];

  return (
    <>
      {pick}
      <div className="kpis">
        {kpis.map(([ic, v, l]) => (
          <div className="kpi" key={l}>
            <div className="k-top">
              <span className="k-ic r">{ic}</span>
            </div>
            <b>{v}</b>
            <span>{l}</span>
          </div>
        ))}
      </div>
      <div className="cols">
        <div className="card">
          <h3>
            Daily views{" "}
            <span className="muted small">
              {data.start} → {data.end}
            </span>
          </h3>
          {data.daily.length ? (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 160 }}>
              {data.daily.map((d) => (
                <div
                  key={d.day}
                  title={`${d.day}: ${d.views} views · ${Math.round(d.minutes)} min`}
                  style={{ flex: 1, minWidth: 2, height: `${Math.max(2, (d.views / maxV) * 100)}%`, background: "var(--red)", borderRadius: "3px 3px 0 0" }}
                />
              ))}
            </div>
          ) : (
            <p className="muted small">No data yet — YouTube Analytics usually lags 1–2 days.</p>
          )}
          <p className="muted small" style={{ marginBottom: 0 }}>
            Lifetime: {nf(data.channel.viewCount, 1e3)} views · {nf(data.channel.subscriberCount, 1e3)} subscribers · {nf(data.channel.videoCount, 1e3)} videos
          </p>
        </div>
        <div className="card">
          <h3>Top videos</h3>
          {data.top.length ? (
            <ul className="list">
              {data.top.map((v) => (
                <li key={v.id}>
                  <a href={`https://youtu.be/${v.id}`} target="_blank" rel="noopener">
                    {v.title}
                  </a>
                  <span className="muted small" title="average view duration">
                    ⏱ {mmss(v.avg)}
                  </span>
                  <b className="small">{nf(v.views)}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">No views in this period yet.</p>
          )}
        </div>
      </div>
    </>
  );
}
