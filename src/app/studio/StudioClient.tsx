"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const StudioApp = dynamic(() => import("@/components/studio/StudioApp"), {
  ssr: false,
  loading: () => (
    <div className="boot" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <span className="spin" aria-label="Loading Kavora Studio" />
    </div>
  ),
});

interface GoogleReturn { code?: string; error?: string; scope?: string }

/** Google OAuth (authorization-code) returns to /studio/?code=…&scope=…youtube…
 *  Show the code so it can be handed to the publishing automation, instead of
 *  letting the Studio app (Supabase auth) try to consume it. */
function readGoogleReturn(): GoogleReturn | null {
  const q = new URLSearchParams(location.search);
  const scope = q.get("scope") || "";
  if (q.get("error") && /youtube|google/i.test(q.get("error_subtype") || scope || q.get("error") || "")) return { error: q.get("error") || "" };
  if (q.get("code") && /googleapis\.com\/auth\/youtube/.test(scope)) return { code: q.get("code") || "", scope };
  return null;
}

function GoogleCode({ r }: { r: GoogleReturn }) {
  const [copied, setCopied] = useState(false);
  const box: React.CSSProperties = { maxWidth: 640, margin: "8vh auto", padding: 28, borderRadius: 16, background: "#0b1f3a", color: "#fff", fontFamily: "Inter, 'Noto Sans Sinhala', sans-serif", boxShadow: "0 20px 60px rgba(0,0,0,.35)" };
  if (r.error)
    return (
      <div style={box}>
        <h1 style={{ fontSize: 24, margin: "0 0 12px" }}>YouTube අවසරය ලැබුණේ නැහැ</h1>
        <p style={{ opacity: 0.85 }}>Error: <code>{r.error}</code>. ආයෙත් link එක open කරලා <b>Allow / Continue</b> ඔබන්න.</p>
      </div>
    );
  const copy = async () => {
    try { await navigator.clipboard.writeText(r.code || ""); setCopied(true); } catch { /* select manually */ }
  };
  return (
    <div style={box}>
      <div style={{ fontSize: 13, letterSpacing: 2, color: "#F2B705", fontWeight: 800 }}>KAVORA STUDIO · YOUTUBE</div>
      <h1 style={{ fontSize: 26, margin: "10px 0 6px" }}>✅ YouTube අවසරය ලැබුණා</h1>
      <p style={{ opacity: 0.85, margin: "0 0 18px", lineHeight: 1.6 }}>
        පහළ තියෙන code එක copy කරලා chat එකට paste කරන්න. (විනාඩි කිහිපයකින් expire වෙනවා — ඉක්මනට යවන්න.)
      </p>
      <textarea readOnly value={r.code} onFocus={(e) => e.currentTarget.select()} rows={3}
        style={{ width: "100%", boxSizing: "border-box", padding: 12, borderRadius: 10, border: "2px solid #F2B705", background: "#06142a", color: "#fff", fontFamily: "monospace", fontSize: 15 }} />
      <button onClick={copy} style={{ marginTop: 14, padding: "12px 22px", borderRadius: 10, border: 0, background: "#C8102E", color: "#fff", fontWeight: 800, fontSize: 16, cursor: "pointer" }}>
        {copied ? "Copied ✓" : "Copy code"}
      </button>
      <p style={{ marginTop: 18, fontSize: 13, opacity: 0.6 }}>
        <a href="/studio/" style={{ color: "#F2B705" }}>Studio එකට යන්න →</a>
      </p>
    </div>
  );
}

export function StudioClient() {
  const [g, setG] = useState<GoogleReturn | null | undefined>(undefined);
  useEffect(() => setG(readGoogleReturn()), []);
  if (g === undefined)
    return (
      <div className="boot" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <span className="spin" aria-label="Loading Kavora Studio" />
      </div>
    );
  if (g) return <GoogleCode r={g} />;
  return <StudioApp />;
}
