"use client";

import { type FormEvent, useState } from "react";
import { SITE, SUPABASE } from "@/lib/config";

type Stage = "form" | "busy" | "done";

const ERR: Record<string, string> = {
  credentials: "ඊමේල් හෝ මුරපදය වැරදියි / Wrong email or password",
  owner_protected: "මෙම ගිණුම Kavora Studio හරහා කළමනාකරණය වේ / This account is managed in Kavora Studio",
  staff_protected: "මෙම ගිණුම Kavora Studio හරහා කළමනාකරණය වේ / This account is managed in Kavora Studio",
  rate: "උත්සාහයන් වැඩියි — මොහොතකින් නැවත / Too many attempts — try again shortly",
  generic: "යමක් වැරදුණා — නැවත උත්සාහ කරන්න / Something went wrong — please try again",
};

/**
 * Web account deletion (required for app stores): sign in with the account's
 * email + password, type DELETE, and the `account` service deletes the user and
 * all cloud data (bookmarks, synced settings, history) via database cascades.
 */
export function DeleteAccount() {
  const [stage, setStage] = useState<Stage>("form");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") || "").trim().toLowerCase();
    const password = String(f.get("password") || "");
    if (String(f.get("confirm") || "").trim().toUpperCase() !== "DELETE") { setError("තහවුරු කිරීමට DELETE ටයිප් කරන්න / Type DELETE to confirm"); return; }
    setError("");
    setStage("busy");
    try {
      const t = await fetch(`${SUPABASE.url}/auth/v1/token?grant_type=password`, {
        method: "POST", headers: { apikey: SUPABASE.key, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }),
      });
      if (t.status === 429) throw new Error("rate");
      if (!t.ok) throw new Error("credentials");
      const { access_token } = await t.json();
      const r = await fetch(`${SUPABASE.url}/functions/v1/account`, {
        method: "POST",
        headers: { apikey: SUPABASE.key, Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", confirm: "DELETE" }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) {
        // Sign the temporary session out again if the delete was refused.
        fetch(`${SUPABASE.url}/auth/v1/logout?scope=local`, { method: "POST", headers: { apikey: SUPABASE.key, Authorization: `Bearer ${access_token}` } }).catch(() => {});
        throw new Error(j.error || "generic");
      }
      setStage("done");
    } catch (err) {
      setError(ERR[(err as Error).message] || ERR.generic);
      setStage("form");
    }
  };

  if (stage === "done") {
    return (
      <>
        <h1>ගිණුම මකා දැමුණා ✓</h1>
        <p>ඔබේ Kavora News ගිණුම සහ එහි සියලු cloud දත්ත (සුරැකි පුවත්, සැකසුම්, කියවීමේ ඉතිහාසය) සදහටම මකා දැමුණා. ඇප් එකේ ඔබ ස්වයංක්‍රීයව sign out වේ.</p>
        <p>Your Kavora News account and all its cloud data (bookmarks, settings, reading history) have been permanently deleted. The app will sign you out automatically.</p>
        <p><a className="btn" href="/">මුල් පිටුවට / Home</a></p>
      </>
    );
  }

  return (
    <>
      <h1>ගිණුම මකන්න <span className="muted" style={{ fontSize: ".6em" }}>/ Delete your account</span></h1>
      <p>Kavora News ඇප් ගිණුම සහ එයට අදාළ <strong>සියලු cloud දත්ත</strong> — සුරැකි පුවත්, සමමුහුර්ත කළ සැකසුම් සහ කියවීමේ ඉතිහාසය — සදහටම මකා දැමේ. මෙය ආපසු හැරවිය නොහැක. ඇප් එකේ <strong>තවත් → ගිණුම → ගිණුම මකන්න</strong> මගින්ද මෙය කළ හැක.</p>
      <p className="muted">This permanently deletes your Kavora News account and <strong>all of its cloud data</strong> — bookmarks, synced settings and reading history. It cannot be undone. You can also do this in the app: <em>More → Account → Delete account</em>. Anonymous statistics that are not linked to your account (read counts, anonymous crash reports) are not affected. Comments you posted on articles are not linked to accounts; to remove one, email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
      <form className="tip-form" onSubmit={submit}>
        <label>ඊමේල් / Email <input name="email" type="email" required autoComplete="email" disabled={stage === "busy"} /></label>
        <label>මුරපදය / Password <input name="password" type="password" required autoComplete="current-password" disabled={stage === "busy"} /></label>
        <label>තහවුරු කිරීමට DELETE ටයිප් කරන්න / Type DELETE to confirm <input name="confirm" type="text" required autoComplete="off" placeholder="DELETE" disabled={stage === "busy"} /></label>
        {error && <p className="cm-msg bad" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={stage === "busy"}>{stage === "busy" ? "මකමින්… / Deleting…" : "ගිණුම සදහටම මකන්න / Delete my account"}</button>
        <p className="muted small">මුරපදය අමතකද? ඇප් එකේ “මුරපදය අමතකද?” භාවිත කරන්න, නැත්නම් <a href={`mailto:${SITE.email}?subject=${encodeURIComponent("Account deletion request")}`}>{SITE.email}</a> වෙත ඊමේල් කරන්න. / Forgot your password? Use “Forgot password?” in the app, or email us from your account address.</p>
      </form>
    </>
  );
}
