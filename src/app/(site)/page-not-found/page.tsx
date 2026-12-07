import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { getSiteData } from "@/lib/content.server";

// Exported as /404.html by scripts/postbuild.mjs (GitHub Pages serves it for unknown URLs).
export const metadata: Metadata = { title: "පිටුව හමු නොවීය (404) — Kavora News", robots: { index: false } };

export default async function NotFoundPage() {
  return (
    <SiteShell data={await getSiteData()} page="static">
      <div className="wrap"><div className="page" style={{ textAlign: "center" }}>
        <div style={{ font: "800 96px/1 var(--kf-inter), sans-serif", color: "var(--brand)" }}>404</div>
        <h1>පිටුව හමු නොවීය</h1>
        <p style={{ color: "var(--muted)" }}>Sorry, the page you&apos;re looking for doesn&apos;t exist or has moved.</p>
        <p><a className="btn" href="/">← මුල් පිටුවට / Home</a></p>
      </div></div>
    </SiteShell>
  );
}
