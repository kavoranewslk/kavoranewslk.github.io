"use client";

import { useRef, useState, type ReactNode } from "react";
import { SITE } from "@/lib/config";
import { DEFAULT_TAGS, UPLOAD_FOOTER, YT_KIT } from "../lib/google";
import { copyText } from "../lib/util";
import { Loading, useUI } from "../ui/UI";
import { ManualRows, TabError, type TabProps } from "./Channel";
import { loadUploads, S, saveBranding, studioUrl, useYt, YtErr } from "./yt";

export const COUNTRIES: [string, string][] = [
  ["LK", "Sri Lanka"],
  ["IN", "India"],
  ["AE", "United Arab Emirates"],
  ["QA", "Qatar"],
  ["SA", "Saudi Arabia"],
  ["KW", "Kuwait"],
  ["IT", "Italy"],
  ["KR", "South Korea"],
  ["JP", "Japan"],
  ["AU", "Australia"],
  ["NZ", "New Zealand"],
  ["GB", "United Kingdom"],
  ["US", "United States"],
  ["CA", "Canada"],
];
export const LANGS: [string, string][] = [
  ["si", "සිංහල · Sinhala"],
  ["en", "English"],
  ["ta", "தமிழ் · Tamil"],
];

export const parseKw = (s?: string) => {
  const out: string[] = [];
  String(s || "").replace(/"([^"]+)"|(\S+)/g, (_m, a?: string, b?: string) => {
    const v = (a || b || "").trim();
    if (v && !out.includes(v)) out.push(v);
    return "";
  });
  return out;
};
export const joinKw = (arr: string[]) => arr.map((k) => (/\s/.test(k) ? `"${k}"` : k)).join(" ");

export function Details(props: TabProps) {
  const { data, error, loading, reload } = useYt(() => loadUploads().catch(() => []));
  if (loading) return <Loading />;
  if (error || !data) return <TabError e={error} retry={reload} />;
  return <DetailsForm {...props} pubVids={data.filter((v) => v.status?.privacyStatus === "public")} />;
}

function DetailsForm({ pubVids, refresh }: TabProps & { pubVids: { id: string; snippet: { title: string } }[] }) {
  const { toast } = useUI();
  const bc = S.ch!.brandingSettings?.channel || {};
  const [desc, setDesc] = useState(bc.description || "");
  const [kws, setKws] = useState(() => parseKw(bc.keywords));
  const [kwIn, setKwIn] = useState("");
  const [country, setCountry] = useState(bc.country || "");
  const [lang, setLang] = useState(bc.defaultLanguage || "");
  const [trailer, setTrailer] = useState(bc.unsubscribedTrailer || "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; node: ReactNode } | null>(null);
  const inRef = useRef<HTMLInputElement>(null);

  const addKw = (): string[] => {
    const add = kwIn
      .split(",")
      .map((x) => x.replace(/"/g, "").trim())
      .filter(Boolean);
    const next = [...kws];
    add.forEach((v) => !next.includes(v) && next.push(v));
    setKws(next);
    setKwIn("");
    return next;
  };
  const kwLen = joinKw(kws).length;

  const template = () => {
    setDesc(YT_KIT.description);
    setKws(parseKw(YT_KIT.keywords));
    setCountry("LK");
    setLang("si");
    toast("Kavora template filled — click Save", "ok");
  };

  const save = async () => {
    const all = addKw();
    if (joinKw(all).length > 500) return toast("Too many keywords (max 500 characters)", "bad");
    if (/[<>]/.test(desc)) return toast("Description can't contain < or >", "bad");
    setBusy(true);
    try {
      await saveBranding({
        channel: { description: desc, keywords: joinKw(all), country: country || null, defaultLanguage: lang || null, unsubscribedTrailer: trailer || null },
      });
      setMsg({ ok: true, node: "✅ Saved to YouTube." });
      toast("Channel details saved ✓", "ok");
    } catch (er) {
      setMsg({ ok: false, node: <YtErr e={er} onReconnect={() => refresh("details")} /> });
    } finally {
      setBusy(false);
    }
  };

  const copy = async (t: string) => (await copyText(t)) && toast("Copied ✓", "ok");
  const trailerKnown = !trailer || pubVids.some((v) => v.id === trailer);

  return (
    <div className="cols">
      <div className="card">
        <h3>
          Channel details{" "}
          <span className="row" style={{ gap: 6 }}>
            <button className="btn sm" onClick={template}>
              ↺ Kavora template
            </button>
          </span>
        </h3>
        <label>
          Description{" "}
          <span className="hint" style={desc.length > 950 ? { color: "var(--red)" } : undefined}>
            {desc.length} / 1000
          </span>
          <textarea rows={12} maxLength={1000} value={desc} onChange={(e) => setDesc(e.target.value)} />
        </label>
        <label>
          Keywords <span className="hint">press Enter or comma to add · helps people find you in search</span>
          <div className="chips" onClick={(e) => e.target === e.currentTarget && inRef.current?.focus()}>
            {kws.map((k, i) => (
              <span className="chip" key={k}>
                {k}
                <button type="button" aria-label="Remove" onClick={() => setKws(kws.filter((_, j) => j !== i))}>
                  ×
                </button>
              </span>
            ))}
            <input
              ref={inRef}
              type="text"
              placeholder="add keyword…"
              value={kwIn}
              onChange={(e) => setKwIn(e.target.value)}
              onBlur={addKw}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addKw();
                } else if (e.key === "Backspace" && !kwIn && kws.length) setKws(kws.slice(0, -1));
              }}
            />
          </div>
          <span className="hint" style={kwLen > 500 ? { color: "var(--red)" } : undefined}>
            {kws.length} keywords · {kwLen} / 500 characters
          </span>
        </label>
        <div className="grid2">
          <label>
            Country
            <select value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">— not set —</option>
              {COUNTRIES.map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Channel language
            <select value={lang} onChange={(e) => setLang(e.target.value)}>
              <option value="">— not set —</option>
              {LANGS.map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Channel trailer <span className="hint">auto-plays for people who haven&apos;t subscribed yet (public videos only)</span>
          <select value={trailer} onChange={(e) => setTrailer(e.target.value)}>
            <option value="">— none —</option>
            {pubVids.map((v) => (
              <option key={v.id} value={v.id}>
                {v.snippet.title}
              </option>
            ))}
            {!trailerKnown && <option value={trailer}>Current trailer ({trailer})</option>}
          </select>
        </label>
        {!pubVids.length && (
          <p className="hint" style={{ marginTop: -6 }}>
            Upload a public video first to use it as a trailer.
          </p>
        )}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button className="btn primary" disabled={busy} onClick={save}>
            {busy ? "Saving…" : "💾 Save to YouTube"}
          </button>
        </div>
        {msg && (
          <div className={msg.ok ? "note info" : "note"} style={{ marginTop: 10 }}>
            {msg.node}
          </div>
        )}
      </div>
      <div>
        <div className="card">
          <h3>Only in YouTube Studio</h3>
          <p className="muted small" style={{ marginTop: -6 }}>
            Name, handle, links and contact email can&apos;t be changed by apps. Copy → paste:
          </p>
          <ManualRows />
          <div className="note info" style={{ margin: "12px 0 0" }}>
            <b>Links</b> also add: Facebook, TikTok, WhatsApp channel (when you have them) in{" "}
            <a href={studioUrl("/editing/details")} target="_blank" rel="noopener">
              Basic info → Links
            </a>
            .
          </div>
        </div>
        <div className="card">
          <h3>Default upload settings</h3>
          <p className="muted small" style={{ marginTop: -6 }}>
            Studio already fills these in when you upload from here. For uploads in the YouTube app, set them once in{" "}
            <a href="https://studio.youtube.com/" target="_blank" rel="noopener">
              YouTube Studio → Settings → Upload defaults
            </a>
            :
          </p>
          <div className="ch-manual">
            <div>
              <span className="muted small">Category</span>
              <code>News &amp; Politics</code>
              <button className="btn sm" onClick={() => copy("News & Politics")}>
                Copy
              </button>
            </div>
            <div>
              <span className="muted small">Tags</span>
              <code>{DEFAULT_TAGS.slice(0, 40)}…</code>
              <button className="btn sm" onClick={() => copy(DEFAULT_TAGS)}>
                Copy
              </button>
            </div>
            <div>
              <span className="muted small">Description</span>
              <code>🌐 Full story… 🔔 Subscribe…</code>
              <button className="btn sm" onClick={() => copy(UPLOAD_FOOTER)}>
                Copy
              </button>
            </div>
          </div>
          <p className="hint" style={{ marginTop: 8 }}>
            Website: {SITE.url}
          </p>
        </div>
      </div>
    </div>
  );
}
