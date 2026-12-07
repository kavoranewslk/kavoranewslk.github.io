"use client";

import { useMemo, useState } from "react";
import { SITE } from "@/lib/config";
import { useLoad } from "../StudioContext";
import { sb } from "../lib/sb";
import type { Article } from "../lib/types";
import { catLabel, nf, slDay } from "../lib/util";
import { ErrorCard, Loading } from "../ui/UI";

type Art = Pick<Article, "slug" | "title" | "lang" | "category" | "views" | "published_at" | "status">;
let range = 30; // remembered between visits

function Bars({ list, label }: { list: [string, number][]; label(k: string): string }) {
  const m = Math.max(1, ...list.map((x) => x[1]));
  if (!list.length)
    return (
      <p className="muted small" style={{ margin: 0 }}>
        No data yet
      </p>
    );
  return (
    <>
      {list.map(([k, n]) => (
        <div className="an-bar" key={k}>
          <span>{label(k)}</span>
          <div className="bar">
            <i style={{ width: `${(n / m) * 100}%` }} />
          </div>
          <b>{nf(n)}</b>
        </div>
      ))}
    </>
  );
}

export function Analytics() {
  const [days, setDays] = useState(range);
  const { data, error, loading } = useLoad(async () => {
    const [daily, arts, com] = await Promise.all([
      sb().from("article_views_daily").select("slug,day,views").gte("day", slDay(89)).limit(20000),
      sb().from("articles").select("slug,title,lang,category,views,published_at,status").limit(5000),
      sb()
        .from("comments")
        .select("id,status,created_at", { count: "exact" })
        .gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString())
        .limit(5000),
    ]);
    if (daily.error || arts.error) throw daily.error || arts.error;
    return {
      rows: (daily.data as { slug: string; day: string; views: number }[]) || [],
      arts: (arts.data as Art[]) || [],
      comments: (com.data as { status: string }[]) || [],
    };
  });

  const view = useMemo(() => {
    if (!data) return null;
    const A = Object.fromEntries(data.arts.map((a) => [a.slug, a]));
    const sumDays = (from: number, to = 0) => {
      const a = slDay(from);
      const b = slDay(to);
      return data.rows.filter((r) => r.day >= a && r.day <= b).reduce((s, r) => s + r.views, 0);
    };
    const d7 = sumDays(6);
    const d7prev = sumDays(13, 7);
    const dayList = [...Array(days)].map((_, i) => slDay(days - 1 - i));
    const tot: Record<string, number> = Object.fromEntries(dayList.map((d) => [d, 0]));
    const per: Record<string, number> = {};
    data.rows.forEach((r) => {
      if (r.day in tot) {
        tot[r.day] += r.views;
        per[r.slug] = (per[r.slug] || 0) + r.views;
      }
    });
    const by = (key: "category" | "lang") => {
      const o: Record<string, number> = {};
      Object.entries(per).forEach(([s, n]) => {
        if (A[s]) o[A[s][key]] = (o[A[s][key]] || 0) + n;
      });
      return Object.entries(o).sort((a, b) => b[1] - a[1]);
    };
    return {
      A,
      today: sumDays(0),
      yest: sumDays(1, 1),
      d7,
      d30: sumDays(29),
      trend: d7prev ? Math.round(((d7 - d7prev) / d7prev) * 100) : null,
      allTime: data.arts.reduce((s, a) => s + (a.views || 0), 0),
      dayList,
      tot,
      top: Object.entries(per)
        .filter(([s]) => A[s])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10),
      byCat: by("category"),
      byLang: by("lang"),
    };
  }, [data, days]);

  if (loading) return <Loading />;
  if (error || !data || !view) return <ErrorCard>{error}</ErrorCard>;
  const { comments } = data;
  const max = Math.max(1, ...Object.values(view.tot));
  const nice = Math.max(4, Math.ceil(max / 4) * 4);
  const W = 900;
  const H = 220;
  const pad = 28;
  const bw = (W - pad) / view.dayList.length;
  const todayKey = slDay(0);
  const topMax = Math.max(1, ...view.top.map((t) => t[1]));

  return (
    <>
      <div className="stats">
        <div className="stat c1">
          <b>{nf(view.today)}</b>
          <span>Today · අද</span>
        </div>
        <div className="stat c2">
          <b>{nf(view.yest)}</b>
          <span>Yesterday · ඊයේ</span>
        </div>
        <div className="stat c3">
          <b>
            {nf(view.d7)}{" "}
            {view.trend != null && (
              <small className={`trend ${view.trend >= 0 ? "up" : "down"}`}>
                {view.trend >= 0 ? "▲" : "▼"} {Math.abs(view.trend)}%
              </small>
            )}
          </b>
          <span>Last 7 days</span>
        </div>
        <div className="stat c4">
          <b>{nf(view.d30)}</b>
          <span>Last 30 days</span>
        </div>
        <div className="stat c5">
          <b>{nf(view.allTime)}</b>
          <span>All-time reads</span>
        </div>
      </div>
      <div className="card">
        <h3>
          Daily reads{" "}
          <span className="seg" style={{ margin: 0 }}>
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                className={d === days ? "on" : ""}
                onClick={() => {
                  range = d;
                  setDays(d);
                }}
              >
                {d} days
              </button>
            ))}
          </span>
        </h3>
        <div className="an-chart">
          <svg viewBox={`0 0 ${W} ${H + 24}`} preserveAspectRatio="none" role="img" aria-label="Daily reads chart">
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <line x1={pad} x2={W} y1={H - f * (H - 10)} y2={H - f * (H - 10)} stroke="#e3e5ea" strokeDasharray={f ? "4 4" : undefined} />
                <text x="0" y={H - f * (H - 10) + 4} fontSize="11" fill="#6b7180">
                  {Math.round(nice * f)}
                </text>
              </g>
            ))}
            {view.dayList.map((d, i) => {
              const h = (view.tot[d] / nice) * (H - 10);
              const x = pad + i * bw;
              const isToday = d === todayKey;
              return (
                <g key={d}>
                  <rect
                    x={x + bw * 0.14}
                    y={H - h}
                    width={bw * 0.72}
                    height={Math.max(h, view.tot[d] ? 2 : 0)}
                    rx={Math.min(4, bw * 0.2)}
                    fill={isToday ? "#c8102e" : "#0b1f3a"}
                    opacity={isToday ? 1 : 0.82}
                  >
                    <title>{`${d}: ${view.tot[d]} reads`}</title>
                  </rect>
                  {(days <= 7 || i % Math.ceil(days / 10) === 0 || i === view.dayList.length - 1) && (
                    <text x={x + bw / 2} y={H + 16} fontSize="11" textAnchor="middle" fill="#6b7180">
                      {d.slice(5).replace("-", "/")}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      <div className="cols">
        <div className="card">
          <h3>
            Top stories <span className="muted small">last {days} days</span>
          </h3>
          {view.top.length ? (
            <ol className="an-top">
              {view.top.map(([s, n]) => (
                <li key={s}>
                  <div className="t">
                    <span className="pill lang">{view.A[s].lang}</span>
                    <a href={`${SITE.url}/news/${s}.html`} target="_blank" rel="noopener">
                      {view.A[s].title}
                    </a>
                  </div>
                  <div className="bar">
                    <i style={{ width: `${(n / topMax) * 100}%` }} />
                  </div>
                  <b>{nf(n)}</b>
                  <span className="muted small" title="All-time">
                    {nf(view.A[s].views)} total
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <div className="empty" style={{ padding: 30 }}>
              <b>📈</b>No reads in this period yet.
              <br />
              <span className="small">Share your stories — numbers appear here within seconds.</span>
            </div>
          )}
        </div>
        <div>
          <div className="card">
            <h3>By section</h3>
            <Bars list={view.byCat} label={catLabel} />
          </div>
          <div className="card">
            <h3>By language</h3>
            <Bars list={view.byLang} label={(l) => (l === "si" ? "සිංහල" : "English")} />
          </div>
          <div className="card">
            <h3>Comments · 30 days</h3>
            <div className="row" style={{ gap: 18 }}>
              <div>
                <b style={{ fontSize: 22 }}>{comments.length}</b>
                <div className="muted small">received</div>
              </div>
              <div>
                <b style={{ fontSize: 22 }}>{comments.filter((c) => c.status === "approved").length}</b>
                <div className="muted small">approved</div>
              </div>
              <div>
                <b style={{ fontSize: 22, color: "var(--warn)" }}>{comments.filter((c) => c.status === "pending").length}</b>
                <div className="muted small">waiting</div>
              </div>
              <a className="btn sm" href="#/comments" style={{ marginLeft: "auto" }}>
                Moderate →
              </a>
            </div>
          </div>
        </div>
      </div>
      <p className="muted small">
        Counts one read per article page view. Times are Sri Lanka time. Tip: share stories on WhatsApp &amp; Facebook with the 📱 Social post maker to grow reads.
      </p>
    </>
  );
}
