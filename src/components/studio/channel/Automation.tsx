"use client";

import { useMemo, useState } from "react";
import { useStudio } from "../StudioContext";
import { DEFAULT_TAGS, UPLOAD_FOOTER } from "../lib/google";
import { sb } from "../lib/sb";
import { connectPermanently, ytFn, type YtStatus } from "../lib/ytServer";
import { ago, errMsg, fmt, fromSL, toSL } from "../lib/util";
import { Loading, Spin, useUI } from "../ui/UI";
import { TabError, type TabProps } from "./Channel";
import { loadUploads, useYt, type YtVideo } from "./yt";

type Action = "update" | "privacy" | "publish" | "thumbnail";
interface Rule {
  id: string;
  name: string;
  video_id: string;
  video_title: string | null;
  action: Action;
  patch: Record<string, unknown>;
  run_at: string;
  repeat_minutes: number | null;
  enabled: boolean;
  runs: number;
  last_run_at: string | null;
  last_status: string | null;
  last_error: string | null;
}
interface Activity {
  id: number;
  at: string;
  actor: string | null;
  action: string;
  video_id: string | null;
  ok: boolean;
  details: Record<string, unknown>;
}

const ACTIONS: Record<Action, string> = {
  update: "✍️ Update title / description / tags / category",
  privacy: "🔒 Change privacy",
  publish: "🚀 Publish (make public)",
  thumbnail: "🖼 Set thumbnail from image URL",
};
const CATEGORIES: [string, string][] = [
  ["25", "News & Politics"],
  ["22", "People & Blogs"],
  ["24", "Entertainment"],
  ["17", "Sports"],
  ["27", "Education"],
  ["28", "Science & Technology"],
];
const REPEATS: [string, string][] = [
  ["", "Once"],
  ["60", "Every hour"],
  ["360", "Every 6 hours"],
  ["1440", "Every day"],
  ["10080", "Every week"],
];

function summary(r: Pick<Rule, "action" | "patch">) {
  const p = r.patch as Record<string, string | string[]>;
  if (r.action === "publish") return "→ public";
  if (r.action === "privacy") return `→ ${p.privacyStatus}`;
  if (r.action === "thumbnail") return "new thumbnail";
  const bits = [];
  if (p.title) bits.push(`title “${String(p.title).slice(0, 40)}”`);
  if (typeof p.description === "string") bits.push(`description (${p.description_mode || "replace"})`);
  if (Array.isArray(p.tags)) bits.push(`${p.tags.length} tags`);
  if (p.categoryId) bits.push(`category ${CATEGORIES.find((c) => c[0] === p.categoryId)?.[1] || p.categoryId}`);
  return bits.join(" · ") || "—";
}

export function Automation({ refresh }: TabProps) {
  const { me } = useStudio();
  const { toast, confirm } = useUI();
  const isAdmin = me.role === "admin";
  const [busy, setBusy] = useState("");

  const { data, error, loading, reload } = useYt(async () => {
    const [status, rules, logs, ups] = await Promise.all([
      ytFn<YtStatus>("status"),
      sb().from("yt_rules").select("*").order("run_at", { ascending: true }).limit(200),
      sb().from("yt_activity").select("*").order("at", { ascending: false }).limit(60),
      loadUploads().catch(() => [] as YtVideo[]),
    ]);
    if (!status.ok && status.error) throw new Error(status.error);
    if (rules.error) throw rules.error;
    return { status: status as YtStatus, rules: (rules.data as Rule[]) || [], logs: (logs.data as Activity[]) || [], ups };
  });

  if (loading && !data) return <Loading text="Loading automation…" />;
  if (error || !data) return <TabError e={error} retry={reload} />;
  const { status, rules, logs, ups } = data;
  const c = status.connection;

  const act = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast(errMsg(e), "bad");
    } finally {
      setBusy("");
    }
  };

  const runNow = (id?: string) =>
    act(id || "all", async () => {
      const r = await ytFn<{ ran: number; results: { ok: boolean; error?: string }[] }>("run_rules", id ? { id } : {});
      if (!r.ok) throw new Error(r.error);
      const bad = r.results.filter((x) => !x.ok);
      toast(r.ran ? (bad.length ? `${r.ran - bad.length}/${r.ran} done — ${bad[0].error}` : `${r.ran} rule(s) applied ✓`) : "Nothing due right now", bad.length ? "bad" : "ok");
      reload();
      if (r.ran) refresh();
    });

  return (
    <>
      {/* ---------- connection ---------- */}
      <div className="card">
        <h3>🔒 Permanent connection</h3>
        {!status.configured ? (
          <div className="note">
            <b>Server setup isn&apos;t finished.</b> Missing Supabase secret(s): <code>{status.missing.join(", ")}</code>.
            <br />
            In Google Cloud → Credentials → your OAuth client, add this <b>Authorized redirect URI</b>:
            <br />
            <code style={{ userSelect: "all" }}>{status.redirect_uri}</code>
            <br />
            then send the <b>Client secret</b> to the Kavora dev (it&apos;s stored encrypted in Supabase, never in the website).
          </div>
        ) : c ? (
          <div className="row" style={{ alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {c.channel_thumb && <img src={c.channel_thumb} alt="" width={48} height={48} style={{ borderRadius: "50%" }} />}
            <div className="grow">
              <b>{c.channel_title}</b> <span className="muted small">{c.channel_handle}</span>
              <div className="muted small">
                Connected {ago(c.connected_at)} · last token {c.last_token_at ? ago(c.last_token_at) : "—"} · {/analytics/.test(c.scopes) ? "Analytics ✓" : "no Analytics scope"}
              </div>
              {c.last_error && <div className="note" style={{ margin: "8px 0 0" }}>⚠ {c.last_error}</div>}
            </div>
            <span className="pill published">● Automation ON</span>
            {isAdmin && (
              <>
                <button className="btn sm" disabled={!!busy} onClick={() => act("re", connectPermanently)}>
                  Reconnect
                </button>
                <button
                  className="btn sm ghost"
                  disabled={!!busy}
                  onClick={async () => {
                    if (!(await confirm("Disconnect YouTube?", "Scheduled rules will stop running and Studio will ask for Google sign-in again.", "Disconnect"))) return;
                    act("dc", async () => {
                      const r = await ytFn("disconnect");
                      if (!r.ok) throw new Error(r.error);
                      toast("Disconnected", "ok");
                      reload();
                    });
                  }}
                >
                  Disconnect
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="row">
            <p className="grow muted" style={{ margin: 0 }}>
              Not connected yet. Connect once with <b>kavoranewslkofficial@gmail.com</b> — the refresh token is stored encrypted on the server and rules run every 5 minutes, even when Studio is closed.
            </p>
            {isAdmin ? (
              <button className="btn yt" disabled={!!busy} onClick={() => act("cn", connectPermanently)}>
                {busy === "cn" ? <Spin /> : "🔒"} Connect permanently
              </button>
            ) : (
              <span className="muted small">Ask an admin to connect.</span>
            )}
          </div>
        )}
      </div>

      <div className="cols">
        <div>
          <RuleForm ups={ups} onSaved={reload} />
          {/* ---------- rules ---------- */}
          <div className="card">
            <h3>
              Rules <span className="muted small">{rules.filter((r) => r.enabled).length} active</span>
              <button className="btn sm" style={{ marginLeft: "auto" }} disabled={!!busy || !c} onClick={() => runNow()}>
                {busy === "all" ? <Spin /> : "▶"} Run due rules now
              </button>
            </h3>
            {rules.length ? (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Rule</th>
                      <th>Next run (SL)</th>
                      <th>Last</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map((r) => (
                      <tr key={r.id} style={r.enabled ? undefined : { opacity: 0.55 }}>
                        <td>
                          <b>{r.name || ACTIONS[r.action]}</b>
                          <div className="muted small">
                            <a href={`https://youtu.be/${r.video_id}`} target="_blank" rel="noopener">
                              {r.video_title || r.video_id}
                            </a>{" "}
                            · {summary(r)}
                          </div>
                        </td>
                        <td className="small">
                          {r.enabled ? fmt(r.run_at) : "—"}
                          {r.repeat_minutes ? <div className="muted">{REPEATS.find((x) => x[0] === String(r.repeat_minutes))?.[1] || `every ${r.repeat_minutes} min`}</div> : null}
                        </td>
                        <td className="small">
                          {r.last_status ? (
                            <span className={`pill ${r.last_status === "ok" ? "published" : "draft"}`} title={r.last_error || ""}>
                              {r.last_status === "ok" ? "✓ ok" : "✕ error"}
                            </span>
                          ) : (
                            <span className="muted">never</span>
                          )}
                          {r.last_error && <div className="muted" style={{ maxWidth: 220 }}>{r.last_error.slice(0, 120)}</div>}
                        </td>
                        <td className="acts">
                          <button className="btn sm" title="Run now" disabled={!!busy || !c} onClick={() => runNow(r.id)}>
                            {busy === r.id ? <Spin /> : "▶"}
                          </button>{" "}
                          <button
                            className="btn sm ghost"
                            title={r.enabled ? "Pause" : "Resume"}
                            onClick={() =>
                              act(`t${r.id}`, async () => {
                                const { error } = await sb().from("yt_rules").update({ enabled: !r.enabled }).eq("id", r.id);
                                if (error) throw error;
                                reload();
                              })
                            }
                          >
                            {r.enabled ? "⏸" : "⏵"}
                          </button>{" "}
                          <button
                            className="btn sm ghost"
                            title="Delete"
                            onClick={() =>
                              act(`d${r.id}`, async () => {
                                const { error } = await sb().from("yt_rules").delete().eq("id", r.id);
                                if (error) throw error;
                                reload();
                              })
                            }
                          >
                            🗑
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted small">No rules yet — create one above.</p>
            )}
          </div>
        </div>

        {/* ---------- activity ---------- */}
        <div className="card">
          <h3>
            Activity log{" "}
            <button className="btn sm ghost" style={{ marginLeft: "auto" }} onClick={reload}>
              ↻
            </button>
          </h3>
          {logs.length ? (
            <ul className="list">
              {logs.map((l) => (
                <li key={l.id} style={{ alignItems: "flex-start" }}>
                  <span>{l.ok ? "✅" : "❌"}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b className="small">{l.action}</b>{" "}
                    {l.video_id && (
                      <a className="small" href={`https://youtu.be/${l.video_id}`} target="_blank" rel="noopener" style={{ display: "inline" }}>
                        {l.video_id}
                      </a>
                    )}
                    <div className="muted small" style={{ overflowWrap: "anywhere" }}>
                      {String(l.details?.rule ?? l.details?.channel ?? l.details?.title ?? "")} {l.details?.error ? `— ${String(l.details.error).slice(0, 160)}` : ""}
                    </div>
                    <div className="muted small">
                      {ago(l.at)} · {l.actor}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">Nothing yet.</p>
          )}
          <p className="muted small" style={{ marginTop: 12 }}>
            YouTube doesn&apos;t allow apps to change monetization, end screens, cards, or the channel name/handle/profile picture — use YouTube Studio for those.
          </p>
        </div>
      </div>
    </>
  );
}

function RuleForm({ ups, onSaved }: { ups: YtVideo[]; onSaved(): void }) {
  const { toast } = useUI();
  const [vids, setVids] = useState<string[]>([]);
  const [action, setAction] = useState<Action>("update");
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [descMode, setDescMode] = useState("append");
  const [tags, setTags] = useState("");
  const [cat, setCat] = useState("");
  const [privacy, setPrivacy] = useState("public");
  const [img, setImg] = useState("");
  const [when, setWhen] = useState(() => toSL(new Date(Date.now() + 10 * 60000).toISOString()));
  const [repeat, setRepeat] = useState("");
  const [saving, setSaving] = useState(false);
  const byId = useMemo(() => Object.fromEntries(ups.map((v) => [v.id, v])), [ups]);

  const preset = (k: string) => {
    if (k === "footer") {
      setAction("update");
      setDesc(UPLOAD_FOOTER);
      setDescMode("append");
      setTitle("");
      setTags("");
      setName("Add Kavora footer");
    } else if (k === "tags") {
      setAction("update");
      setTags(DEFAULT_TAGS);
      setDesc("");
      setTitle("");
      setName("Kavora default tags");
    } else if (k === "publish") {
      setAction("publish");
      setName("Scheduled publish");
    }
  };

  const save = async () => {
    if (!vids.length) return toast("Choose at least one video", "bad");
    const patch: Record<string, unknown> = {};
    if (action === "update") {
      if (title.trim()) patch.title = title.trim();
      if (desc.trim()) {
        patch.description = desc;
        patch.description_mode = descMode;
      }
      if (tags.trim()) patch.tags = tags.split(",").map((t) => t.trim()).filter(Boolean);
      if (cat) patch.categoryId = cat;
      if (!Object.keys(patch).length) return toast("Fill at least one field to change", "bad");
      if (patch.title && vids.length > 1) return toast("A new title can only be set on one video at a time", "bad");
    }
    if (action === "privacy") patch.privacyStatus = privacy;
    if (action === "thumbnail") {
      if (!/^https:\/\//.test(img)) return toast("Paste a public https image URL (Media library → copy URL)", "bad");
      patch.image_url = img;
    }
    const run_at = fromSL(when) || new Date().toISOString();
    setSaving(true);
    const rows = vids.map((id) => ({
      name: name.trim() || ACTIONS[action].replace(/^\S+\s/, ""),
      video_id: id,
      video_title: byId[id]?.snippet.title ?? null,
      action,
      patch,
      run_at,
      repeat_minutes: repeat ? Number(repeat) : null,
    }));
    const { error } = await sb().from("yt_rules").insert(rows);
    setSaving(false);
    if (error) return toast(error.message, "bad");
    toast(`${rows.length} rule(s) scheduled for ${fmt(run_at)} ✓`, "ok");
    setVids([]);
    onSaved();
  };

  return (
    <div className="card">
      <h3>⚡ New automation rule</h3>
      <div className="row" style={{ marginBottom: 12 }}>
        <span className="muted small">Presets:</span>
        <button className="btn sm" onClick={() => preset("footer")}>
          + Kavora footer
        </button>
        <button className="btn sm" onClick={() => preset("tags")}>
          + Default tags
        </button>
        <button className="btn sm" onClick={() => preset("publish")}>
          + Publish at time
        </button>
      </div>
      <label>
        Video(s){" "}
        <span className="muted small">
          {vids.length} selected ·{" "}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              setVids(vids.length === ups.length ? [] : ups.map((v) => v.id));
            }}
          >
            {vids.length === ups.length && ups.length ? "none" : "all"}
          </a>
        </span>
        <div style={{ maxHeight: 180, overflow: "auto", border: "1px solid var(--line)", borderRadius: 9, padding: 6, marginTop: 5 }}>
          {ups.length ? (
            ups.map((v) => (
              <label key={v.id} className="check" style={{ display: "flex", gap: 8, alignItems: "center", margin: "2px 0", fontWeight: 500 }}>
                <input type="checkbox" checked={vids.includes(v.id)} onChange={(e) => setVids(e.target.checked ? [...vids, v.id] : vids.filter((x) => x !== v.id))} />
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.snippet.title}</span>
                <span className="pill">{v.status?.privacyStatus}</span>
              </label>
            ))
          ) : (
            <span className="muted small">No videos on the channel yet.</span>
          )}
        </div>
      </label>
      <label>
        Action
        <select value={action} onChange={(e) => setAction(e.target.value as Action)}>
          {Object.entries(ACTIONS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </label>
      {action === "update" && (
        <>
          <label>
            New title <span className="muted small">(optional · max 100)</span>
            <input type="text" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Leave empty to keep the current title" />
          </label>
          <label>
            Description{" "}
            <select value={descMode} onChange={(e) => setDescMode(e.target.value)} style={{ width: "auto", display: "inline-block", padding: "2px 6px", marginLeft: 6 }}>
              <option value="append">add to end</option>
              <option value="prepend">add to top</option>
              <option value="replace">replace all</option>
            </select>
            <textarea rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Leave empty to keep the current description" />
          </label>
          <div className="row">
            <label className="grow">
              Tags <span className="muted small">(comma-separated · replaces)</span>
              <input type="text" value={tags} onChange={(e) => setTags(e.target.value)} />
            </label>
            <label>
              Category
              <select value={cat} onChange={(e) => setCat(e.target.value)}>
                <option value="">keep</option>
                {CATEGORIES.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </>
      )}
      {action === "privacy" && (
        <label>
          Privacy
          <select value={privacy} onChange={(e) => setPrivacy(e.target.value)}>
            <option value="public">Public</option>
            <option value="unlisted">Unlisted</option>
            <option value="private">Private</option>
          </select>
        </label>
      )}
      {action === "thumbnail" && (
        <label>
          Image URL <span className="muted small">(1280×720 JPG/PNG under 2 MB · needs a verified channel)</span>
          <input type="url" value={img} onChange={(e) => setImg(e.target.value)} placeholder="https://vsxrvnhqafnvxsxaovuv.supabase.co/storage/v1/object/public/media/…" />
        </label>
      )}
      <div className="row">
        <label className="grow">
          Run at (Sri Lanka time)
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </label>
        <label>
          Repeat
          <select value={repeat} onChange={(e) => setRepeat(e.target.value)}>
            {REPEATS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Rule name <span className="muted small">(optional)</span>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <button className="btn primary" disabled={saving} onClick={save}>
        {saving ? <Spin /> : "＋"} Schedule rule
      </button>
    </div>
  );
}
