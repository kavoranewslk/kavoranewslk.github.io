import type { NextConfig } from "next";

/**
 * Static export for GitHub Pages.
 *  - every route becomes a plain .html file in /out (e.g. /news/<slug>.html)
 *  - Kavora Studio (/studio) is a client-side app inside the same build
 */
const config: NextConfig = {
  output: "export",
  trailingSlash: false,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default config;
