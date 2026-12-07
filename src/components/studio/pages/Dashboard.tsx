"use client";

import { SITE } from "@/lib/config";
import { useLoad, useStudio } from "../StudioContext";
import { fn, sb } from "../lib/sb";
import type { Article, StudioStats } from "../lib/types";
import { ago, articleUrl, catLabel, imgUrl, slDay, SL_OFF, statusOf } from "../lib/util";
import { ErrorCard, Loading, useUI } from "../ui/UI";
import { AddVideoDialog } from "./VideoDialogs";

const SI_M = ["ජනවාරි", "පෙබරවාරි", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි", "ජූලි", "අගෝස්තු", "සැප්තැම්බර්", "ඔක්තෝබර්", "නොවැම්බර්", "දෙසැම්බර්"];
const SI_D = ["ඉරිදා", "සඳුදා", "අඟහරුවාදා", "බදාදා", "බ්‍රහස්පතින්දා", "සිකුරාදා", "සෙනසුරාදා"];

type Recent = Pick<Article, "id" | "slug" | "title" | "status" | "published_at" | "lang" | "updated_at" | "image_url" | "category" | "author_name">;

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : a ? 100 : 0);

function Delta({ a, b }: { a: number; b: number }) {
  const p = pct(a, b);
  return (
    <span className={`delta ${p > 0 ? "up" : p < 0 ? "down" : ""}`}>
      {p > 0 ? "▲" : p < 0 ? "▼" : "•"} {Math.abs(p)}%
    </span>
  );
}

function Spark({ arr, color }: { arr: number[]; color: string }) {
  const m = Math.max(1, ...arr);
  const w = 120;
  const h = 36;
  const d = arr.map((v, i) => `${i ? "L" : "M"}${((i / (arr.length - 1)) * w).toFixed(1)} ${(h - 3 - (v / m) * (h - 6)).toFixed(1)}`).join(" ");
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <path d={`${d} L${w} ${h} L0 ${h}Z`} fill={color} opacity=".12" />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function AreaChart({ d14 }: { d14: number[] }) {
  const W = 640;
  const H = 190;
  const m = Math.max(4, ...d14);
  const step = W / 13;
  const pts = d14.map((v, i) => [i * step, H - 18 - (v / m) * (H - 40)]);
  const path = pts
    .map((p, i) =>
      i
        ? `C${(pts[i - 1][0] + step / 2).toFixed(1)} ${pts[i - 1][1].toFixed(1)} ${(p[0] - step / 2).toFixed(1)} ${p[1].toFixed(1)} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`
        : `M0 ${p[1].toFixed(1)}`,
    )
    .join(" ");
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="area" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c8102e" stopOpacity=".28" />
            <stop offset="1" stopColor="#c8102e" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1="0" x2={W} y1={H - 18 - f * (H - 40)} y2={H - 18 - f * (H - 40)} className="gl" />
        ))}
        <path d={`${path} L${W} ${H - 18} L0 ${H - 18}Z`} fill="url(#ag)" />
        <path d={path} fill="none" stroke="#c8102e" strokeWidth="2.5" strokeLinecap="round" />
        {pts.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r={i === 13 ? 5 : 3} className={i === 13 ? "now" : "pt"}>
            <title>{`${slDay(13 - i)}: ${d14[i]} reads`}</title>
          </circle>
        ))}
      </svg>
      <div className="area-x">
        {[13, 9, 5, 1, 0].map((o) => (
          <span key={o}>{o ? slDay(o).slice(5).replace("-", "/") : "Today"}</span>
        ))}
      </div>
    </>
  );
}

export function Dashboard() {
  const { me, settings, rebuild } = useStudio();
  const { toast, dialog } = useUI();
  const { data, loading, error } = useLoad(async () => {
    const [s, recent, daily, pend] = await Promise.all([
      fn<StudioStats>("stats"),
      sb().from("articles").select("id,slug,title,status,published_at,lang,updated_at,image_url,category,author_name").order("updated_at", { ascending: false }).limit(6),
      sb().from("article_views_daily").select("day,views").gte("day", slDay(27)).limit(5000),
      sb().from("comments").select("id", { count: "exact", head: true }).eq("status", "pending"),
    ]);
    if (!s.ok) throw new Error(s.error);
    const tot: Record<string, number> = {};
    ((daily.data as { day: string; views: number }[]) || []).forEach((r) => (tot[r.day] = (tot[r.day] || 0) + r.views));
    return { s, recent: (recent.data as Recent[]) || [], tot, pending: pend.count || 0 };
  });

  if (loading) return <Loading />;
  if (error || !data) return <ErrorCard>Error: {error}</ErrorCard>;
  const { s, recent, tot, pending } = data;

  const series = (n: number, off = 0) => [...Array(n)].map((_, i) => tot[slDay(off + n - 1 - i)] || 0);
  const d14 = series(14);
  const wk = sum(series(7));
  const prev = sum(series(7, 7));
  const today = tot[slDay(0)] || 0;
  const yest = tot[slDay(1)] || 0;
  const now = new Date(Date.now() + SL_OFF);
  const hour = now.getUTCHours();
  const hi = hour < 12 ? "සුබ උදෑසනක්" : hour < 17 ? "සුබ දහවලක්" : "සුබ සන්ධ්‍යාවක්";
  const yt = settings.youtube || {};
  const soc = settings.social || {};
  const checks = [
    { ok: s.published > 0, t: "Publish your first story", href: "#/new" },
    { ok: !!yt.channel_id, t: "Connect the YouTube channel", href: "#/settings" },
    { ok: s.videos > 0, t: "Upload or import a video", href: "#/videos" },
    { ok: !!(soc.facebook || soc.whatsapp || soc.tiktok), t: "Add Facebook / WhatsApp / TikTok links", href: "#/settings" },
    { ok: pending === 0, t: pending ? `Moderate ${pending} waiting comment${pending > 1 ? "s" : ""}` : "Comments all moderated", href: "#/comments" },
  ];
  const done = checks.filter((c) => c.ok).length;
  const rolling = series(14).map((_, i, a) => sum(a.slice(Math.max(0, i - 6), i + 1)));

  const sync = async (btn: HTMLButtonElement) => {
    btn.disabled = true;
    const r = await fn<{ added: number }>("youtube_sync");
    btn.disabled = false;
    if (r.ok) toast(`YouTube: ${r.added} new video(s)`, "ok");
    else toast(r.error, "bad");
  };

  return (
    <>
      <section className="d-hero">
        <div className="dh-l">
          <span className="dh-date">
            {now.getUTCFullYear()} {SI_M[now.getUTCMonth()]} {now.getUTCDate()}, {SI_D[now.getUTCDay()]}
          </span>
          <h1>
            {hi}, {(me.display_name || "").split(" ")[0] || "editor"} 👋
          </h1>
          <p>
            {wk ? (
              <>
                Your stories were read <b>{wk.toLocaleString()}</b> times this week <Delta a={wk} b={prev} />.
              </>
            ) : (
              "Your newsroom is ready. Publish a story and share it to start the numbers rolling."
            )}
            {pending > 0 && (
              <>
                {" "}
                <a href="#/comments">
                  {pending} comment{pending > 1 ? "s" : ""} waiting →
                </a>
              </>
            )}
          </p>
          <div className="dh-acts">
            <a className="btn primary lg" href="#/new">
              ＋ New article
            </a>
            <a className="btn glass" href="#/social">
              📱 Social post
            </a>
            <button className="btn glass" onClick={() => dialog((close) => <AddVideoDialog onClose={close} />)}>
              ▶ Add video
            </button>
          </div>
        </div>
        <div className="dh-r">
          <div className="dh-ring" style={{ ["--p" as string]: Math.round((done / checks.length) * 100) }}>
            <b>
              {done}/{checks.length}
            </b>
            <span>setup</span>
          </div>
        </div>
      </section>

      <div className="kpis">
        <a className="kpi" href="#/analytics">
          <div className="k-top">
            <span className="k-ic r">👁</span>
            <Delta a={today} b={yest} />
          </div>
          <b>{today.toLocaleString()}</b>
          <span>Reads today</span>
          <Spark arr={d14} color="#c8102e" />
        </a>
        <a className="kpi" href="#/analytics">
          <div className="k-top">
            <span className="k-ic b">📈</span>
            <Delta a={wk} b={prev} />
          </div>
          <b>{wk.toLocaleString()}</b>
          <span>Reads · 7 days</span>
          <Spark arr={rolling} color="#2563eb" />
        </a>
        <a className="kpi" href="#/articles">
          <div className="k-top">
            <span className="k-ic g">📰</span>
            <span className="muted small">
              {s.drafts} draft · {s.scheduled} sched.
            </span>
          </div>
          <b>{s.published}</b>
          <span>Published stories</span>
          <div className="k-bar">
            <i style={{ width: `${Math.min(100, (s.published / Math.max(1, s.published + s.drafts + s.scheduled)) * 100)}%` }} />
          </div>
        </a>
        <a className="kpi" href="#/comments">
          <div className="k-top">
            <span className="k-ic y">💬</span>
            {pending ? <span className="pill draft">{pending} waiting</span> : <span className="pill published">clear</span>}
          </div>
          <b>{pending}</b>
          <span>Comments to review</span>
          <div className="k-sub">
            {s.views.toLocaleString()} all-time reads · {s.videos} videos
          </div>
        </a>
      </div>

      <div className="d-grid">
        <div className="card d-chart">
          <h3>
            Reads · last 14 days{" "}
            <a className="btn sm ghost" href="#/analytics">
              Analytics →
            </a>
          </h3>
          <AreaChart d14={d14} />
        </div>
        <div className="card">
          <h3>
            Most read 🔥 <span className="muted small">all time</span>
          </h3>
          {s.top.length ? (
            <ol className="d-top">
              {s.top.map((a, i) => (
                <li key={a.slug}>
                  <span className="n">{i + 1}</span>
                  <a href={articleUrl(a)} target="_blank" rel="noopener">
                    {a.title}
                  </a>
                  <b>{a.views.toLocaleString()}</b>
                </li>
              ))}
            </ol>
          ) : (
            <div className="empty">
              <b>📊</b>No reads yet
            </div>
          )}
        </div>
      </div>

      <div className="d-grid">
        <div className="card">
          <h3>
            Recently edited{" "}
            <a className="btn sm ghost" href="#/articles">
              All articles →
            </a>
          </h3>
          {recent.length ? (
            <div className="d-recent">
              {recent.map((a) => (
                <a key={a.id} className="dr" href={`#/edit/${a.id}`}>
                  <span className="dr-th">
                    {a.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={imgUrl(a.image_url)} alt="" loading="lazy" />
                    ) : (
                      <i>{a.lang.toUpperCase()}</i>
                    )}
                  </span>
                  <span className="dr-t">
                    <b>{a.title}</b>
                    <small>
                      {catLabel(a.category)} · {a.author_name || ""} · {ago(a.updated_at)}
                    </small>
                  </span>
                  <span className={`pill ${statusOf(a)}`}>{statusOf(a)}</span>
                </a>
              ))}
            </div>
          ) : (
            <div className="empty">
              <b>📝</b>No articles yet — <a href="#/new">write the first one</a>
            </div>
          )}
        </div>
        <div>
          <div className="card">
            <h3>
              Getting set up{" "}
              <span className="muted small">
                {done} of {checks.length}
              </span>
            </h3>
            <div className="k-bar big">
              <i style={{ width: `${(done / checks.length) * 100}%` }} />
            </div>
            <ul className="checks">
              {checks.map((c) => (
                <li key={c.t} className={c.ok ? "ok" : ""}>
                  <span className="ck">{c.ok ? "✓" : ""}</span>
                  {c.ok ? <span>{c.t}</span> : <a href={c.href}>{c.t} →</a>}
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h3>Quick tools</h3>
            <div className="tools">
              <button className="tool" onClick={() => rebuild()}>
                <span>🚀</span>
                <b>Rebuild site</b>
                <small>Refresh SEO pages</small>
              </button>
              <button className="tool" onClick={(e) => sync(e.currentTarget)}>
                <span>⟳</span>
                <b>Sync YouTube</b>
                <small>Import new videos</small>
              </button>
              <a className="tool" href="#/channel">
                <span>◉</span>
                <b>Channel</b>
                <small>Branding &amp; banner</small>
              </a>
              <a className="tool" href="/" target="_blank" rel="noopener">
                <span>↗</span>
                <b>View site</b>
                <small>{SITE.url.replace("https://", "")}</small>
              </a>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
