"use client";

import { useState, type FormEvent } from "react";
import { LOGO, SITE } from "@/lib/config";
import { sb } from "./lib/sb";
import { SIcon } from "./ui/icons";

/** Sign-in / password-reset screen. `mode="reset"` after a recovery link. */
export function Login({ mode, initialError = "", onResetDone }: { mode: "login" | "reset"; initialError?: string; onResetDone(): void }) {
  const [err, setErr] = useState(initialError);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");

  async function signIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    const { error } = await sb().auth.signInWithPassword({ email: String(f.get("email")).trim(), password: String(f.get("password")) });
    setBusy(false);
    if (error) setErr(error.message === "Invalid login credentials" ? "Email or password is wrong · Email/මුරපදය වැරදියි" : error.message);
  }

  async function forgot() {
    if (!email.trim()) return setErr("Type your email first, then click again.");
    const { error } = await sb().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${SITE.url}/studio/` });
    setErr(error ? error.message : "✓ Reset link sent — check your email inbox / spam.");
  }

  async function reset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await sb().auth.updateUser({ password: String(f.get("password")) });
    setBusy(false);
    if (error) return setErr(error.message);
    onResetDone();
  }

  return (
    <section className="login">
      <div className="login-art">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="la-logo" src={LOGO.dark} alt="Kavora News" width={300} height={49} />
        <div className="la-copy">
          <span className="la-kicker">KAVORA STUDIO</span>
          <h2>
            ශ්‍රී ලංකාවේ පුවත්,
            <br />
            එකම newsroom එකකින්.
          </h2>
          <p>Write, publish, schedule and share — website, YouTube and social, all from one place.</p>
          <ul className="la-feats">
            <li>
              <SIcon name="articles" />
              <span>Bilingual articles · සිංහල &amp; English</span>
            </li>
            <li>
              <SIcon name="channel" />
              <span>YouTube upload &amp; channel manager</span>
            </li>
            <li>
              <SIcon name="analytics" />
              <span>Live analytics &amp; comments</span>
            </li>
            <li>
              <SIcon name="social" />
              <span>One-click social posts</span>
            </li>
          </ul>
        </div>
        <p className="la-foot">© Kavora News · kavoranewslk.github.io</p>
      </div>
      <div className="login-side">
        <div className="login-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="login-logo" src={LOGO.icon} alt="" width={54} height={54} />
          <h1>{mode === "reset" ? "New password" : "Welcome back"}</h1>
          <p className="muted">Sign in to the Kavora newsroom · පුවත් කළමනාකරණය</p>

          {mode === "login" ? (
            <form onSubmit={signIn} autoComplete="on">
              <label>
                Email
                <input type="email" name="email" required autoComplete="username" placeholder="you@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label>
                Password
                <input type="password" name="password" required autoComplete="current-password" placeholder="••••••••" />
              </label>
              <button className="btn primary block lg" type="submit" disabled={busy}>
                {busy ? "Signing in…" : "Sign in"}
              </button>
              <button className="linkbtn" type="button" onClick={forgot}>
                Forgot password? / මුරපදය අමතකද?
              </button>
            </form>
          ) : (
            <form onSubmit={reset}>
              <p className="muted">Set a new password for your account.</p>
              <label>
                New password
                <input type="password" name="password" minLength={8} required autoComplete="new-password" />
              </label>
              <button className="btn primary block lg" type="submit" disabled={busy}>
                Save new password
              </button>
            </form>
          )}
          <p className="err" role="alert">
            {err}
          </p>
        </div>
        <p className="login-foot">
          <a href="/">← Back to kavoranewslk.github.io</a>
        </p>
      </div>
    </section>
  );
}
