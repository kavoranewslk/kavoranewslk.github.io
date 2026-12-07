import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { fontVars } from "@/lib/fonts";
import "@/styles/studio.css";

export const metadata: Metadata = {
  title: "Kavora Studio",
  description: "Kavora News newsroom — articles, videos, YouTube channel, analytics and comments.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  icons: { icon: [{ url: "/assets/img/favicon.svg", type: "image/svg+xml" }] },
  referrer: "strict-origin-when-cross-origin",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1f3a",
};

/** Applies the saved Studio theme before first paint (no light→dark flash). */
const BOOT = `try{document.documentElement.dataset.theme=localStorage.getItem("kv-theme")||"light"}catch(e){}`;

export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVars} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
