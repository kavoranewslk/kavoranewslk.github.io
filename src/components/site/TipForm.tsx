"use client";

import type { FormEvent } from "react";
import { SITE } from "@/lib/config";

const TYPES = [
  ["පුවත් තොරතුරක් | News tip", "📰"], ["නිවැරදි කිරීමක් | Correction", "✏️"], ["දැන්වීම් | Advertising", "📢"], ["වෙනත් | Other", "💬"],
] as const;

/** News-tip form — composes an email (no server, nothing stored). */
export function TipForm() {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) || "").trim();
    const body = `${get("msg")}\n\n— ${get("name") || "Anonymous"}${get("reach") ? ` (${get("reach")})` : ""}\nSent from kavoranewslk.github.io`;
    location.href = `mailto:${SITE.email}?subject=${encodeURIComponent(`[Kavora] ${get("type")}`)}&body=${encodeURIComponent(body)}`;
  };
  return (
    <>
      <h2 id="tip">පුවතක් එවන්න / Send a news tip</h2>
      <form className="tip-form" id="tipForm" onSubmit={submit}>
        <label>වර්ගය / Type
          <select name="type">{TYPES.map(([v, i]) => <option key={v} value={v}>{i} {v}</option>)}</select>
        </label>
        <label>ඔබගේ නම / Your name <input name="name" type="text" maxLength={80} placeholder="(රහසිගතව තැබිය හැක / optional)" /></label>
        <label>දුරකථනය හෝ email / Phone or email <input name="reach" type="text" maxLength={120} placeholder="(optional)" /></label>
        <label>පණිවිඩය / Message <textarea name="msg" rows={6} required placeholder="සිදුවූයේ කුමක්ද, කොහේද, කවදාද…" /></label>
        <p className="muted small">ඡායාරූප/වීඩියෝ තිබේ නම් email එක විවෘත වූ පසු attach කරන්න. / Attach photos or videos in the email that opens.</p>
        <button className="btn" type="submit">✉️ Email එක සකසන්න / Compose email</button>
      </form>
    </>
  );
}
