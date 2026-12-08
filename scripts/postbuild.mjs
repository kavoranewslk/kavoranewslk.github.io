/**
 * Post-build: everything Next.js does not generate itself.
 *   out/404.html, feed.xml, sitemap.xml, news-sitemap.xml, data/articles.json, data/videos.json
 * Reads the article/video lists that the build wrote to .next/kavora-*.json
 */
import fs from "node:fs";
import path from "node:path";

const OUT = "out";
const SITE_URL = "https://kavoranewslk.github.io";
const SITE_NAME = "Kavora News";
const now = new Date();

const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
const abs = (u) => (/^https?:/.test(u) ? u : `${SITE_URL}/${String(u).replace(/^\//, "")}`);
const rfc822 = (d) => new Date(d).toUTCString().replace("GMT", "+0000");
const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), s); };

// 1) 404 page
const nf = path.join(OUT, "page-not-found.html");
if (fs.existsSync(nf)) {
  fs.renameSync(nf, path.join(OUT, "404.html"));
  for (const ext of [".txt"]) { const f = path.join(OUT, "page-not-found" + ext); if (fs.existsSync(f)) fs.rmSync(f); }
  fs.rmSync(path.join(OUT, "page-not-found"), { recursive: true, force: true });
}
fs.rmSync(path.join(OUT, "news", "_none.html"), { force: true });

// 1b) Studio: GitHub Pages serves /studio/ from studio/index.html (public/studio/* already lives there)
const studioHtml = path.join(OUT, "studio.html");
if (fs.existsSync(studioHtml)) {
  fs.mkdirSync(path.join(OUT, "studio"), { recursive: true });
  fs.renameSync(studioHtml, path.join(OUT, "studio", "index.html"));
  // legacy assets that the new Studio no longer needs
  for (const f of ["studio.css", "studio.js", "extras.js", "channel.js"]) fs.rmSync(path.join(OUT, "studio", f), { force: true });
} else if (!fs.existsSync(path.join(OUT, "studio", "index.html"))) {
  throw new Error("postbuild: Studio page was not generated");
}

// 2) data files
const { items: articles } = read(".next/kavora-articles.json");
const { items: videos } = read(".next/kavora-videos.json");
const stamp = now.toISOString().replace(/\.\d{3}Z$/, "Z");
write("data/articles.json", JSON.stringify({ updated: stamp, count: articles.length, items: articles }, null, 1));
write("data/videos.json", JSON.stringify({ updated: stamp, items: videos }, null, 1));

// 3) RSS
const items = articles.slice(0, 50).map((a) => `  <item>
    <title>${esc(a.title)}</title>
    <link>${SITE_URL}/${a.url}</link>
    <guid isPermaLink="true">${SITE_URL}/${a.url}</guid>
    <pubDate>${rfc822(a.published)}</pubDate>
    <category>${esc(a.category)}</category>
    <description>${esc(a.summary)}</description>${a.image ? `\n    <enclosure url="${esc(abs(a.image))}" type="image/jpeg" length="0"/>` : ""}
  </item>`);
write("feed.xml", `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${SITE_NAME}</title>
  <link>${SITE_URL}/</link>
  <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml"/>
  <description>Kavora News — ශ්‍රී ලංකාවේ නවතම පුවත් | Sri Lanka's latest news</description>
  <language>si</language>
  <lastBuildDate>${rfc822(now)}</lastBuildDate>
${items.join("\n")}
</channel>
</rss>
`);

// 4) sitemap
const urls = [[`${SITE_URL}/`, "daily", "1.0"], [`${SITE_URL}/about.html`, "monthly", "0.4"], [`${SITE_URL}/contact.html`, "monthly", "0.4"], [`${SITE_URL}/app.html`, "monthly", "0.7"],
  [`${SITE_URL}/privacy.html`, "yearly", "0.2"], [`${SITE_URL}/delete-account.html`, "yearly", "0.1"], [`${SITE_URL}/terms.html`, "yearly", "0.2"]];
for (const c of [...new Set(articles.map((a) => a.category))].sort()) urls.push([`${SITE_URL}/?cat=${c}`, "daily", "0.6"]);
for (const a of articles) urls.push([`${SITE_URL}/${a.url}`, "weekly", "0.8", a.published]);
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, f, p, m]) => `  <url><loc>${esc(u)}</loc>${m ? `<lastmod>${m}</lastmod>` : ""}<changefreq>${f}</changefreq><priority>${p}</priority></url>`).join("\n")}
</urlset>
`);

// 5) Google News sitemap — last 2 days
const cutoff = now.getTime() - 2 * 86400e3;
const news = articles.filter((a) => new Date(a.published).getTime() >= cutoff).slice(0, 1000).map((a) => `  <url>
    <loc>${SITE_URL}/${esc(a.url)}</loc>
    <news:news>
      <news:publication><news:name>${SITE_NAME}</news:name><news:language>${a.lang === "si" ? "si" : "en"}</news:language></news:publication>
      <news:publication_date>${a.published}</news:publication_date>
      <news:title>${esc(a.title)}</news:title>
    </news:news>
  </url>`);
write("news-sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${news.join("\n")}
</urlset>
`);

// 6) GitHub Pages: serve files as-is (no Jekyll; keeps the _next/ folder)
write(".nojekyll", "");

console.log(`✔ postbuild: ${articles.length} articles, ${videos.length} videos, ${news.length} in news sitemap`);
