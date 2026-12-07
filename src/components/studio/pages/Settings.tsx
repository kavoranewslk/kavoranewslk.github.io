"use client";

import { useEffect, useState } from "react";
import { SITE } from "@/lib/config";
import { useStudio } from "../StudioContext";
import { fn, sb } from "../lib/sb";
import type { Lang } from "../lib/types";
import { Spin, useUI } from "../ui/UI";
import { YtSetupDialog } from "./VideoDialogs";

const SOCIAL_KEYS = ["facebook", "youtube", "whatsapp", "tiktok", "x", "telegram"] as const;

export function SettingsPage() {
  const { me, setMe, settings, loadSettings } = useStudio();
  const { toast, dialog } = useUI();
  const canEdit = me.role !== "writer";
  const yt = settings.youtube || {};
  const [channel, setChannel] = useState(yt.channel || yt.channel_id || "");
  const [chStatus, setChStatus] = useState<{ busy?: boolean; ok?: string; err?: string }>(yt.channel_id ? { ok: yt.channel_id } : {});
  const [defLang, setDefLang] = useState<Lang>(yt.default_lang || "si");
  const [autoSync, setAutoSync] = useState(yt.auto_sync !== false);
  const [gid, setGid] = useState(yt.google_client_id || "");
  const [social, setSocial] = useState<Record<string, string>>(() => Object.fromEntries(SOCIAL_KEYS.map((k) => [k, settings.social?.[k] || ""])));
  const [email, setEmail] = useState(settings.site?.email || "");
  const [name, setName] = useState(me.display_name || "");
  const [pw, setPw] = useState("");
  const [saving, setSaving] = useState(false);
  const origin = typeof location !== "undefined" ? location.origin : SITE.url;

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function connect() {
    const v = channel.trim();
    if (!v) return;
    setChStatus({ busy: true });
    const r = await fn<{ channel_id: string }>("resolve_channel", { input: v });
    setChStatus(r.ok ? { ok: r.channel_id } : { err: r.error });
    if (r.ok) {
      await loadSettings();
      toast("Channel connected ✓ importing videos…", "ok");
      const s = await fn<{ added: number }>("youtube_sync");
      if (s.ok) toast(`Imported ${s.added} video(s)`, "ok");
    }
  }

  async function saveAll() {
    setSaving(true);
    const cur = await loadSettings();
    const now = new Date().toISOString();
    const { error } = await sb()
      .from("settings")
      .upsert([
        { key: "social", value: Object.fromEntries(Object.entries(social).map(([k, v]) => [k, v.trim()])), updated_at: now },
        { key: "youtube", value: { ...(cur.youtube || {}), default_lang: defLang, auto_sync: autoSync, google_client_id: gid.trim() }, updated_at: now },
        { key: "site", value: { ...(cur.site || {}), email: email.trim() }, updated_at: now },
      ]);
    setSaving(false);
    if (error) return toast(error.message, "bad");
    await loadSettings();
    toast("Settings saved ✓", "ok");
  }

  return (
    <>
      {!canEdit && <div className="note">Only editors and admins can change site settings.</div>}
      <div className="cols">
        <div>
          {canEdit && (
            <div className="card" style={{ border: "2px solid #ff0033" }}>
              <h3>⚡ Auto-setup YouTube channel</h3>
              <p className="muted small" style={{ margin: "-6px 0 12px" }}>
                One click: banner, description, keywords, watermark and playlists for <b>@kavoranewstv</b>. Needs the Google OAuth Client ID below.
              </p>
              <div className="row">
                <a className="btn yt" href="#/channel">
                  ◉ Open YouTube channel manager
                </a>
                <button className="btn" disabled={!yt.google_client_id} onClick={() => dialog((close) => <YtSetupDialog onClose={close} />)}>
                  ⚡ Quick auto-setup
                </button>
              </div>
            </div>
          )}
          <fieldset disabled={!canEdit} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <div className="card">
              <h3>
                YouTube channel <span className="pill yt">▶ auto-import</span>
              </h3>
              <p className="muted small" style={{ marginTop: -6 }}>
                New videos on your channel appear on the website automatically (every 30 minutes). No API key needed.
              </p>
              <label>
                Channel link, @handle or channel ID
                <div className="row">
                  <input className="grow" type="text" value={channel} onChange={(e) => setChannel(e.target.value)} placeholder="@kavoranews  or  https://www.youtube.com/@kavoranews" />
                  <button className="btn dark" type="button" onClick={connect}>
                    Connect
                  </button>
                </div>
                <span className="hint">
                  {chStatus.busy ? (
                    <>
                      <Spin /> Looking up…
                    </>
                  ) : chStatus.ok ? (
                    <>
                      ✓ Connected: <code>{chStatus.ok}</code>
                    </>
                  ) : chStatus.err ? (
                    <span className="err">{chStatus.err}</span>
                  ) : (
                    "Not connected"
                  )}
                </span>
              </label>
              <div className="grid2">
                <label>
                  Default video language
                  <select value={defLang} onChange={(e) => setDefLang(e.target.value as Lang)}>
                    <option value="si">සිංහල</option>
                    <option value="en">English</option>
                  </select>
                </label>
                <label style={{ alignSelf: "end" }}>
                  <span className="check">
                    <input type="checkbox" checked={autoSync} onChange={(e) => setAutoSync(e.target.checked)} /> Auto-import new videos
                  </span>
                </label>
              </div>
              <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "8px 0 14px" }} />
              <h3 style={{ marginBottom: 6 }}>
                Upload from Studio <span className="pill">optional</span>
              </h3>
              <label>
                Google OAuth Client ID
                <input type="text" value={gid} onChange={(e) => setGid(e.target.value)} placeholder="1234567890-abc...apps.googleusercontent.com" spellCheck={false} />
              </label>
              <details>
                <summary style={{ cursor: "pointer", fontWeight: 700, color: "var(--red)" }}>How do I get a Client ID? (step by step)</summary>
                <ol className="small" style={{ paddingLeft: 18, lineHeight: 1.7 }}>
                  <li>
                    Open{" "}
                    <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">
                      console.cloud.google.com
                    </a>{" "}
                    with the Google account that owns your YouTube channel → create a project named <b>Kavora Studio</b>.
                  </li>
                  <li>
                    <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener">
                      APIs &amp; Services → Library → <b>YouTube Data API v3</b>
                    </a>{" "}
                    → <b>Enable</b>.
                  </li>
                  <li>
                    <a href="https://console.cloud.google.com/auth/branding" target="_blank" rel="noopener">
                      Google Auth Platform → Branding
                    </a>{" "}
                    (OAuth consent screen): App name <b>Kavora Studio</b>, your email → Audience: <b>External</b> → Save.
                  </li>
                  <li>
                    Audience → <b>Test users</b> → add <code>{me.email}</code> (and the channel&apos;s Google account).
                  </li>
                  <li>
                    <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">
                      Clients → Create client
                    </a>{" "}
                    → type <b>Web application</b>.
                    <br />
                    Authorized JavaScript origins: <code>{SITE.url}</code>
                    {origin !== SITE.url && (
                      <>
                        {" "}
                        and <code>{origin}</code>
                      </>
                    )}
                    <br />
                    No redirect URI needed.
                  </li>
                  <li>
                    Copy the <b>Client ID</b> (ends with <code>.apps.googleusercontent.com</code>) → paste above → Save.
                  </li>
                </ol>
                <div className="note">
                  While the app is in “Testing” mode, uploaded videos may be locked as <b>private</b>. To upload public videos directly, submit the app for Google&apos;s verification/audit (YouTube
                  API Services audit). You can always change privacy in YouTube Studio.
                </div>
              </details>
            </div>
          </fieldset>
        </div>
        <div>
          <fieldset disabled={!canEdit} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <div className="card">
              <h3>Social links</h3>
              <p className="muted small" style={{ marginTop: -6 }}>
                Shown in the website header/footer. Leave empty to hide.
              </p>
              {SOCIAL_KEYS.map((k) => (
                <label key={k}>
                  {k[0].toUpperCase() + k.slice(1)}
                  <input type="url" value={social[k]} placeholder="https://" onChange={(e) => setSocial((s) => ({ ...s, [k]: e.target.value }))} />
                </label>
              ))}
              <label>
                Contact email
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
            </div>
          </fieldset>
          <div className="card">
            <h3>My account</h3>
            <label>
              Display name (default author)
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <button
              className="btn"
              onClick={async () => {
                const n = name.trim();
                if (!n) return;
                const { error } = await sb().from("profiles").update({ display_name: n }).eq("id", me.id);
                if (error) return toast(error.message, "bad");
                setMe({ ...me, display_name: n });
                toast("Saved ✓", "ok");
              }}
            >
              Save name
            </button>
            <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "14px 0" }} />
            <label>
              New password
              <input type="password" minLength={8} autoComplete="new-password" placeholder="min 8 characters" value={pw} onChange={(e) => setPw(e.target.value)} />
            </label>
            <button
              className="btn"
              onClick={async () => {
                if (pw.length < 8) return toast("Password must be at least 8 characters", "bad");
                const { error } = await sb().auth.updateUser({ password: pw });
                if (error) toast(error.message, "bad");
                else {
                  toast("Password changed ✓", "ok");
                  setPw("");
                }
              }}
            >
              Change password
            </button>
          </div>
        </div>
      </div>
      {canEdit && (
        <div style={{ position: "sticky", bottom: 0, padding: "14px 0", background: "linear-gradient(transparent,var(--bg) 30%)" }}>
          <button className="btn primary" onClick={saveAll} disabled={saving}>
            💾 Save settings
          </button>
        </div>
      )}
    </>
  );
}
