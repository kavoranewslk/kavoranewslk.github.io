"use client";

/** 📣 App notifications composer + 📱 app users (installs) dashboard. */
import { useMemo, useState } from "react";
import { SITE } from "@/lib/config";
import { useLoad, useStudio } from "../StudioContext";
import { sb } from "../lib/sb";
import { ago, cx, errMsg, imgUrl, nf } from "../lib/util";
import { Empty, ErrorCard, Loading, Spin, useUI } from "../ui/UI";

interface Notif {
  id: number;
  title: string;
  body: string | null;
  url: string;
  image: string | null;
  lang: "si" | "en" | null;
  kind: "manual" | "breaking";
  article_slug: string | null;
  created_at: string;
}
interface Install {
  device_id: string;
  platform: "android" | "windows" | "linux" | "macos";
  app_version: string;
  lang: string | null;
  notify: boolean;
  first_seen: string;
  last_seen: string;
  opens: number;
}
interface ArtLite { slug: string; title: string; summary: string | null; image_url: string | null; lang: "si" | "en"; published_at: string }

const PLAT: Record<string, [string, string]> = {
  android: ["Android", "#1f9d57"],
  windows: ["Windows", "#0b5cbd"],
  linux: ["Linux", "#3b3f4a"],
  macos: ["macOS", "#8a8f98"],
};

/* ------------------------------------------------------------------ notifications */

export function AppNotifications() {
  const { me } = useStudio();
  const { toast, confirm } = useUI();
  const [n, setN] = useState(0);
  const { data, loading, error } = useLoad(async () => {
    const [list, arts, inst] = await Promise.all([
      sb().from("app_notifications").select("*").order("id", { ascending: false }).limit(60),
      sb().from("articles").select("slug,title,summary,image_url,lang,published_at").eq("status", "published").lte("published_at", new Date().toISOString()).order("published_at", { ascending: false }).limit(25),
      sb().from("app_installs").select("platform,notify,lang,last_seen").gte("last_seen", new Date(Date.now() - 30 * 86400e3).toISOString()).limit(10000),
    ]);
    if (list.error) throw list.error;
    return { list: (list.data as Notif[]) || [], arts: (arts.data as ArtLite[]) || [], inst: (inst.data as Pick<Install, "platform" | "notify" | "lang">[]) || [] };
  }, [n]);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/");
  const [image, setImage] = useState("");
  const [lang, setLang] = useState<"" | "si" | "en">("");
  const [slug, setSlug] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = (a: ArtLite | null) => {
    if (!a) { setSlug(null); return; }
    setSlug(a.slug);
    setTitle(a.title.slice(0, 160));
    setBody((a.summary || "").slice(0, 400));
    setUrl(`/read.html?s=${encodeURIComponent(a.slug)}`);
    setImage(a.image_url || "");
    setLang(a.lang);
  };

  const reach = useMemo(() => (data ? data.inst.filter((i) => i.notify).length : 0), [data]);

  const urlOk = /^(\/|https:\/\/kavoranewslk\.github\.io\/)/.test(url);
  const valid = title.trim().length >= 3 && title.length <= 160 && body.length <= 400 && urlOk;

  const send = async () => {
    if (!valid) return;
    const ok = await confirm(
      "Send this notification?",
      <>It goes to <b>every app user</b> with alerts on{lang ? <> who reads <b>{lang === "si" ? "Sinhala" : "English"}</b> (or both)</> : null} within ~15 minutes. This can&apos;t be unsent.</>,
      "📣 Send now",
    );
    if (!ok) return;
    setBusy(true);
    const { error } = await sb().from("app_notifications").insert({
      title: title.trim(), body: body.trim() || null, url: url.trim(), image: image.trim() || null,
      lang: lang || null, kind: "manual", article_slug: slug, created_by: me.id,
    });
    setBusy(false);
    if (error) return toast(errMsg(error), "bad");
    toast("📣 Notification sent — apps will show it within minutes", "ok");
    setTitle(""); setBody(""); setUrl("/"); setImage(""); setLang(""); setSlug(null);
    setN((x) => x + 1);
  };

  const del = async (x: Notif) => {
    if (!(await confirm("Delete from history?", "Apps that already showed it keep it. Apps that haven't checked yet won't see it.", "Delete"))) return;
    const { error } = await sb().from("app_notifications").delete().eq("id", x.id);
    if (error) return toast(errMsg(error), "bad");
    toast("Deleted", "ok");
    setN((v) => v + 1);
  };

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorCard>{error}</ErrorCard>;
  const today = data.list.filter((x) => Date.now() - new Date(x.created_at).getTime() < 86400e3).length;

  return (
    <>
      <div className="stats four">
        <div className="stat c1"><b>{nf(reach)}</b><span>Devices with alerts on (30 d)</span></div>
        <div className="stat c2"><b>{nf(data.inst.length)}</b><span>Active app users (30 d)</span></div>
        <div className="stat c3"><b>{today}</b><span>Sent in last 24 h</span></div>
        <div className="stat c4"><b>{data.list.filter((x) => x.kind === "breaking").length}</b><span>Auto (breaking) · recent</span></div>
      </div>

      <div className="cols">
        <div className="card">
          <h3>📣 New notification</h3>
          <label>
            Start from a story <span className="muted small">(optional — fills everything in)</span>
            <select value={slug || ""} onChange={(e) => pick(data.arts.find((a) => a.slug === e.target.value) || null)}>
              <option value="">— Custom message —</option>
              {data.arts.map((a) => <option key={a.slug} value={a.slug}>[{a.lang.toUpperCase()}] {a.title}</option>)}
            </select>
          </label>
          <label>
            Title <span className={cx("small", title.length > 160 ? "bad-t" : "muted")} style={{ float: "right" }}>{title.length}/160</span>
            <input type="text" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} placeholder="⚡ ප්‍රධාන පුවත: …" />
          </label>
          <label>
            Message <span className="muted small" style={{ float: "right" }}>{body.length}/400</span>
            <textarea value={body} maxLength={400} rows={3} onChange={(e) => setBody(e.target.value)} placeholder="Short summary shown under the title" />
          </label>
          <div className="grid2">
            <label>
              Opens
              <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/news/my-story.html" />
              {!urlOk ? <span className="small bad-t">Must start with / or {SITE.url}/</span> : null}
            </label>
            <label>
              Audience
              <select value={lang} onChange={(e) => setLang(e.target.value as "" | "si" | "en")}>
                <option value="">Everyone</option>
                <option value="si">Sinhala readers</option>
                <option value="en">English readers</option>
              </select>
            </label>
          </div>
          <label>
            Image URL <span className="muted small">(optional, shown as a large picture on Android)</span>
            <input type="url" value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://…" />
          </label>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn primary" disabled={!valid || busy} onClick={send}>{busy ? <Spin /> : "📣"} Send to apps</button>
          </div>
          <p className="muted small" style={{ margin: "10px 0 0" }}>
            💡 Stories marked <b>⚡ Breaking</b> in the editor send an alert automatically when published — no need to send them here.
          </p>
        </div>

        <div className="card np-wrap">
          <h3>Preview</h3>
          <div className="np-phone">
            <div className="np-time">9:41</div>
            <div className="np-card">
              <div className="np-head">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/img/icon-192.png" alt="" />
                <span>Kavora News · now</span>
              </div>
              <div className="np-body">
                <div>
                  <b>{title || "Notification title"}</b>
                  <p>{body || "Your message appears here."}</p>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {image ? <img className="np-thumb" src={imgUrl(image)} alt="" onError={(e) => (e.currentTarget.style.display = "none")} /> : null}
              </div>
            </div>
            <div className="np-desk">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/img/icon-192.png" alt="" />
              <div><small>Kavora News</small><b>{title || "Notification title"}</b><p>{body || "Your message appears here."}</p></div>
            </div>
          </div>
          <p className="muted small" style={{ margin: "10px 0 0" }}>Top: Android · Bottom: Windows / Linux. Exact look depends on the device.</p>
        </div>
      </div>

      <div className="card">
        <h3>History <span className="muted small">last {data.list.length}</span></h3>
        {!data.list.length ? <Empty icon="📭">No notifications yet</Empty> : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Notification</th><th>Type</th><th>Audience</th><th>Sent</th><th /></tr></thead>
              <tbody>
                {data.list.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <a className="t" href={x.url.startsWith("/") ? SITE.url + x.url : x.url} target="_blank" rel="noopener">{x.title}</a>
                      {x.body ? <div className="muted small" style={{ display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{x.body}</div> : null}
                    </td>
                    <td>{x.kind === "breaking" ? <span className="pill draft">⚡ Auto</span> : <span className="pill published">📣 Manual</span>}</td>
                    <td>{x.lang ? <span className="pill lang">{x.lang}</span> : <span className="pill">All</span>}</td>
                    <td className="muted small" title={new Date(x.created_at).toLocaleString()}>{ago(x.created_at)}</td>
                    <td className="acts">
                      {Date.now() - new Date(x.created_at).getTime() > 7 * 86400e3 ? <span className="muted small" title="Older than 7 days — apps no longer see it">expired</span> : null}{" "}
                      {me.role === "admin" || me.role === "editor" ? <button className="btn sm ghost" onClick={() => del(x)} aria-label="Delete">🗑</button> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ app users */

export function AppUsers() {
  const { data, loading, error } = useLoad(async () => {
    const r = await sb().from("app_installs").select("*").order("last_seen", { ascending: false }).limit(20000);
    if (r.error) throw r.error;
    return (r.data as Install[]) || [];
  });

  const v = useMemo(() => {
    if (!data) return null;
    const now = Date.now();
    const within = (d: number) => data.filter((i) => now - new Date(i.last_seen).getTime() < d * 86400e3);
    const count = <K extends keyof Install>(list: Install[], k: K) => {
      const o: Record<string, number> = {};
      list.forEach((i) => { const key = String(i[k] ?? "—"); o[key] = (o[key] || 0) + 1; });
      return Object.entries(o).sort((a, b) => b[1] - a[1]);
    };
    // new installs per day, last 30 days
    const days = [...Array(30)].map((_, i) => new Date(now - (29 - i) * 86400e3).toISOString().slice(0, 10));
    const perDay: Record<string, number> = Object.fromEntries(days.map((d) => [d, 0]));
    data.forEach((i) => { const d = i.first_seen.slice(0, 10); if (d in perDay) perDay[d]++; });
    const a30 = within(30);
    return {
      total: data.length, d1: within(1).length, d7: within(7).length, d30: a30.length,
      notify: a30.filter((i) => i.notify).length,
      opens: data.reduce((s, i) => s + (i.opens || 0), 0),
      plat: count(a30, "platform"), ver: count(a30, "app_version"), lang: count(a30, "lang"),
      days, perDay,
    };
  }, [data]);

  if (loading) return <Loading />;
  if (error || !data || !v) return <ErrorCard>{error}</ErrorCard>;
  if (!data.length) return (
    <div className="card">
      <Empty icon="📱">
        <b style={{ fontSize: 18 }}>No app users yet</b>
        <p>When people open the Kavora News app (Android, Windows, Linux) they show up here — anonymously.</p>
        <a className="btn primary" href={`${SITE.url}/app.html`} target="_blank" rel="noopener">Open the download page ↗</a>
      </Empty>
    </div>
  );
  const maxDay = Math.max(1, ...Object.values(v.perDay));
  const Bars = ({ list, color, label }: { list: [string, number][]; color?: (k: string) => string; label?: (k: string) => string }) => {
    const m = Math.max(1, ...list.map((x) => x[1]));
    return (
      <>
        {list.map(([k, n]) => (
          <div className="an-bar" key={k}>
            <span>{label ? label(k) : k}</span>
            <div className="bar"><i style={{ width: `${(n / m) * 100}%`, background: color?.(k) }} /></div>
            <b>{nf(n)}</b>
          </div>
        ))}
      </>
    );
  };

  return (
    <>
      <div className="stats">
        <div className="stat c1"><b>{nf(v.d1)}</b><span>Active today</span></div>
        <div className="stat c2"><b>{nf(v.d7)}</b><span>Active · 7 days</span></div>
        <div className="stat c3"><b>{nf(v.d30)}</b><span>Active · 30 days</span></div>
        <div className="stat c4"><b>{nf(v.total)}</b><span>All installs</span></div>
        <div className="stat c5"><b>{v.d30 ? Math.round((v.notify / v.d30) * 100) : 0}%</b><span>Alerts on ({nf(v.notify)})</span></div>
      </div>
      <div className="card">
        <h3>New installs · last 30 days <span className="muted small">{nf(v.opens)} total app opens</span></h3>
        <div className="au-chart">
          {v.days.map((d) => (
            <div key={d} className={cx("au-col", d === v.days[29] && "today")} title={`${d}: ${v.perDay[d]} new`}>
              <i style={{ height: `${(v.perDay[d] / maxDay) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="au-axis"><span>{v.days[0].slice(5)}</span><span>{v.days[15].slice(5)}</span><span>today</span></div>
      </div>
      <div className="cols au-cols">
        <div className="card"><h3>Platform <span className="muted small">active 30 d</span></h3><Bars list={v.plat} color={(k) => PLAT[k]?.[1] || "#888"} label={(k) => PLAT[k]?.[0] || k} /></div>
        <div className="card"><h3>App version</h3><Bars list={v.ver} label={(k) => `v${k}`} /></div>
        <div className="card"><h3>Language</h3><Bars list={v.lang} label={(k) => (k === "si" ? "සිංහල" : k === "en" ? "English" : k)} /></div>
      </div>
      <div className="card">
        <h3>Recent devices <span className="muted small">anonymous IDs</span></h3>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Device</th><th>Platform</th><th>Version</th><th>Lang</th><th>Alerts</th><th>Opens</th><th>Installed</th><th>Last seen</th></tr></thead>
            <tbody>
              {data.slice(0, 40).map((i) => (
                <tr key={i.device_id}>
                  <td><code className="small">{i.device_id.slice(0, 8)}</code></td>
                  <td><span className="au-plat" style={{ background: PLAT[i.platform]?.[1] }}>{PLAT[i.platform]?.[0] || i.platform}</span></td>
                  <td className="small">v{i.app_version}</td>
                  <td>{i.lang ? <span className="pill lang">{i.lang}</span> : "—"}</td>
                  <td>{i.notify ? "🔔" : <span className="muted">—</span>}</td>
                  <td>{nf(i.opens)}</td>
                  <td className="muted small">{ago(i.first_seen)}</td>
                  <td className="muted small">{ago(i.last_seen)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
