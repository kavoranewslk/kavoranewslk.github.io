import type { Metadata, Viewport } from "next";
import { SITE } from "./config";

export const baseMetadata: Metadata = {
  metadataBase: new URL(SITE.url),
  applicationName: SITE.name,
  icons: {
    icon: [{ url: "/assets/img/favicon.svg", type: "image/svg+xml" }, { url: "/assets/img/favicon-32.png", sizes: "32x32", type: "image/png" }],
    apple: "/assets/img/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
  alternates: { types: { "application/rss+xml": [{ url: "/feed.xml", title: SITE.name }] } },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};

export const siteViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: SITE.themeColor,
};

export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
