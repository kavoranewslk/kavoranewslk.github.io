/* Kavora News service worker — network-first with an offline fallback.
   Never touches /studio (always live) or cross-origin requests (Supabase, YouTube). */
const CACHE = "kavora-v8";
const KEEP = [CACHE, "kavora-saved"]; // saved stories survive SW updates
const SHELL = ["/", "/manifest.webmanifest", "/assets/img/favicon.svg", "/assets/img/brand/kavora-logo-horizontal.svg", "/assets/img/brand/kavora-logo-horizontal-dark.svg", "/data/articles.json", "/saved.html", "/settings.html", "/assets/img/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/studio")) return;
  // hashed build assets never change — serve from cache first
  if (u.pathname.startsWith("/_next/static/")) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; })));
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === "navigate" ? caches.match("/saved.html").then((o) => o || caches.match("/")) : Response.error())))
  );
});
