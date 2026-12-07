/* ==========================================================
   Kavora Studio — news desk for kavoranewslk.github.io
   Supabase (DB + Auth + Storage + Edge Functions) · GitHub Pages · YouTube
   ========================================================== */
(() => {
  "use strict";

  const CFG = {
    url: "https://vsxrvnhqafnvxsxaovuv.supabase.co",
    key: "sb_publishable_Xl4zTylcAV3Yn-f-4CPRQg_wAluAiu7", // public key — data is protected by Row Level Security
    site: "https://kavoranewslk.github.io",
    bucket: "media",
  };
  const CATS = {
    local: "Local · දේශීය", world: "World · ලෝක", business: "Business · ව්‍යාපාර", sports: "Sports · ක්‍රීඩා",
    tech: "Tech · තාක්ෂණ", entertainment: "Entertainment · විනෝදාස්වාද", health: "Health · සෞඛ්‍ය", politics: "Politics · දේශපාලන",
  };
  const sb = supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

  /* ---------- helpers ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s = "") => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const view = () => $("#view");
  const toast = (msg, type = "") => {
    const el = document.createElement("div"); el.className = `toast ${type}`; el.textContent = msg;
    $("#toasts").append(el); setTimeout(() => el.remove(), type === "bad" ? 6000 : 3200);
  };
  const SL_OFF = 330 * 60000; // Asia/Colombo UTC+5:30 (no DST)
  const toSL = (iso) => (iso ? new Date(new Date(iso).getTime() + SL_OFF).toISOString().slice(0, 16) : "");
  const fromSL = (v) => (v ? new Date(`${v}:00+05:30`).toISOString() : null);
  const fmt = (iso) => {
    if (!iso) return "—";
    const d = new Date(new Date(iso).getTime() + SL_OFF);
    return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
  };
  const ago = (iso) => {
    const s = (Date.now() - new Date(iso)) / 1000;
    if (s < 0) return "in " + (s > -3600 ? `${Math.ceil(-s / 60)}m` : s > -86400 ? `${Math.ceil(-s / 3600)}h` : `${Math.ceil(-s / 86400)}d`);
    if (s < 60) return "just now"; if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`; if (s < 30 * 86400) return `${Math.floor(s / 86400)}d ago`;
    return fmt(iso).slice(0, 10);
  };
  const statusOf = (a) => (a.status === "draft" ? "draft" : new Date(a.published_at) > new Date() ? "scheduled" : "published");
  const slugify = (s) => String(s).normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
  const autoSlug = (title) => {
    const s = slugify(title);
    if (s.length >= 6) return s;
    const d = new Date(Date.now() + SL_OFF).toISOString();
    return `news-${d.slice(0, 10).replace(/-/g, "")}-${d.slice(11, 16).replace(":", "")}${s ? "-" + s : ""}`;
  };
  const ytId = (s) => {
    s = String(s || "").trim();
    if (/^[\w-]{11}$/.test(s)) return s;
    const m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/);
    return m ? m[1] : null;
  };
  const ytThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const imgUrl = (u) => (!u ? "" : u.startsWith("http") ? u : `/${u.replace(/^\//, "")}`);
  const articleUrl = (a) => `${CFG.site}/news/${a.slug}.html`;
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  async function fn(action, body = {}) {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(`${CFG.url}/functions/v1/studio`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}`, apikey: CFG.key },
      body: JSON.stringify({ action, ...body }),
    });
    const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
    if (!r.ok && !j.error) j.error = `HTTP ${r.status}`;
    return j;
  }

  function modal(title, bodyHTML, { footer = "", wide = false } = {}) {
    const m = document.createElement("div");
    m.className = "modal";
    m.innerHTML = `<div class="modal-box" style="${wide ? "width:min(760px,100%)" : ""}" role="dialog" aria-modal="true">
      <header><h3>${title}</h3><button class="icon" data-x aria-label="Close">✕</button></header>
      <div class="body">${bodyHTML}</div>${footer ? `<footer>${footer}</footer>` : ""}</div>`;
    const close = () => { m.remove(); removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape" && !m.dataset.busy) close(); };
    m.addEventListener("click", (e) => { if (!m.dataset.busy && (e.target === m || e.target.closest("[data-x]"))) close(); });
    addEventListener("keydown", onKey);
    document.body.append(m);
    m.close = close;
    return m;
  }
  const confirmBox = (title, text, okLabel = "Delete") => new Promise((res) => {
    const m = modal(title, `<p style="margin:0">${text}</p>`, { footer: `<button class="btn" data-x>Cancel</button><button class="btn primary" id="cfOk">${okLabel}</button>` });
    $("#cfOk", m).onclick = () => { m.close(); res(true); };
    m.addEventListener("click", (e) => { if (e.target.closest("[data-x]") || e.target === m) res(false); });
  });

  /* ---------- state ---------- */
  let ME = null;        // { id, email, role, display_name }
  let SETTINGS = {};    // key → value
  let dirty = false;

  /* ---------- auth ---------- */
  function showLogin(mode = "login") {
    $("#boot").hidden = true; $("#app").hidden = true; $("#login").hidden = false;
    $("#loginForm").hidden = mode !== "login"; $("#resetForm").hidden = mode !== "reset";
    $("#loginErr").textContent = "";
  }
  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, btn = $("button[type=submit]", f);
    btn.disabled = true; btn.textContent = "Signing in…"; $("#loginErr").textContent = "";
    const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
    btn.disabled = false; btn.textContent = "Sign in";
    if (error) $("#loginErr").textContent = error.message === "Invalid login credentials" ? "Email or password is wrong · Email/මුරපදය වැරදියි" : error.message;
  });
  $("#forgotBtn").addEventListener("click", async () => {
    const email = $("#loginForm").email.value.trim();
    if (!email) { $("#loginErr").textContent = "Type your email first, then click again."; return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${CFG.site}/studio/` });
    $("#loginErr").textContent = error ? error.message : "✓ Reset link sent — check your email inbox / spam.";
  });
  $("#resetForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: e.target.password.value });
    if (error) { $("#loginErr").textContent = error.message; return; }
    toast("Password updated ✓", "ok"); recovering = false; history.replaceState(null, "", location.pathname + "#/dashboard"); ME = null; start();
  });
  $("#logoutBtn").addEventListener("click", async () => { await sb.auth.signOut(); location.hash = ""; showLogin(); });

  let recovering = false;
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === "PASSWORD_RECOVERY") { recovering = true; showLogin("reset"); return; }
    if (ev === "SIGNED_IN" && !recovering && !ME) start();
    if (ev === "SIGNED_OUT") { ME = null; showLogin(); }
  });

  let starting = null;
  const start = () => starting || (starting = _start().finally(() => { starting = null; }));
  async function _start() {
    if (ME) return;
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return showLogin();
    const { data: prof } = await sb.from("profiles").select("id,email,role,display_name").eq("id", session.user.id).maybeSingle();
    if (!prof) {
      await sb.auth.signOut(); showLogin();
      $("#loginErr").textContent = "This account is not a Studio staff member.";
      return;
    }
    ME = prof;
    await loadSettings();
    $("#login").hidden = true; $("#boot").hidden = true; $("#app").hidden = false;
    $("#me").innerHTML = `<span class="av">${esc((ME.display_name || ME.email)[0].toUpperCase())}</span><div><b>${esc(ME.display_name || ME.email.split("@")[0])}</b><span class="role">${esc(ME.role)} · ${esc(ME.email)}</span></div>`;
    $$("[data-admin]").forEach((a) => (a.hidden = ME.role !== "admin"));
    route();
    refreshBuild();
    window.KVPendingCount && window.KVPendingCount();
    if (!window._kvComTimer) window._kvComTimer = setInterval(() => !document.hidden && window.KVPendingCount && window.KVPendingCount(), 60000);
    if (!window._kvBuildTimer) window._kvBuildTimer = setInterval(refreshBuild, 45000);
  }
  async function loadSettings() {
    const { data } = await sb.from("settings").select("key,value");
    SETTINGS = Object.fromEntries((data || []).map((r) => [r.key, r.value]));
  }

  /* ---------- GitHub build / publish ---------- */
  let buildWatch = null;
  async function refreshBuild() {
    if (document.hidden) return;
    const r = await fn("build_status").catch(() => null);
    const el = $("#buildPill");
    if (!r?.ok || !r.run) { el.textContent = ""; return; }
    const { status, conclusion, created_at, url } = r.run;
    const running = status !== "completed";
    el.className = `build ${running ? "run" : conclusion === "success" ? "ok" : "bad"}`;
    el.innerHTML = `<a href="${esc(url)}" target="_blank" style="color:inherit;text-decoration:none">${running ? "⟳ Site updating…" : conclusion === "success" ? "● Site live" : "✖ Build failed"} · ${ago(created_at)}</a>`;
    if (running && !buildWatch) buildWatch = setInterval(refreshBuild, 8000);
    if (!running && buildWatch) { clearInterval(buildWatch); buildWatch = null; }
  }
  const rebuild = debounce(async (quiet = false) => {
    const r = await fn("rebuild");
    if (r.ok) { if (!quiet) toast("Website update started — static pages ready in ~1 minute", "ok"); setTimeout(refreshBuild, 4000); }
    else toast("Couldn't start website build: " + (r.error || ""), "bad");
  }, 1500);

  /* ---------- router ---------- */
  const ROUTES = { channel: (a) => window.KVChannel(a), analytics: () => window.KVAnalytics(), comments: () => window.KVComments(), social: (a) => window.KVSocial(a), dashboard: Dashboard, articles: Articles, new: () => Editor(null), edit: (id) => Editor(id), videos: Videos, media: Media, settings: Settings, team: Team };
  const TITLES = { channel: "YouTube channel", analytics: "Analytics", comments: "Comments", social: "Social post maker", dashboard: "Dashboard", articles: "Articles", new: "New article", edit: "Edit article", videos: "Videos · YouTube", media: "Media library", settings: "Settings", team: "Team" };
  function route() {
    if (!ME) return;
    const [r = "dashboard", arg] = location.hash.replace(/^#\/?/, "").split("/");
    const name = ROUTES[r] ? r : "dashboard";
    $$("#nav a, .side-new").forEach((a) => a.classList.toggle("on", a.dataset.r === name || (name === "edit" && a.dataset.r === "articles")));
    $("#pageTitle").textContent = TITLES[name];
    const grp = $(`#nav a[data-r="${name === "edit" || name === "new" ? "articles" : name}"]`);
    let h = grp && grp.previousElementSibling; while (h && !h.classList.contains("nav-h")) h = h.previousElementSibling;
    $("#pageCrumb").textContent = `Kavora Studio${h ? " / " + h.textContent : ""}`;
    document.title = `${TITLES[name]} · Kavora Studio`;
    $("#side").classList.remove("open");
    const fresh = view().cloneNode(false); view().replaceWith(fresh);   // drop old page listeners
    fresh.innerHTML = `<div class="empty"><span class="spin sm"></span></div>`;
    lastHash = location.hash;
    scrollTo(0, 0);
    ROUTES[name](arg);
  }
  let lastHash = location.hash, suppress = false;
  addEventListener("hashchange", () => {
    if (suppress) { suppress = false; return; }
    if (dirty && !confirm("You have unsaved changes. Leave anyway?")) { suppress = true; location.hash = lastHash; return; }
    dirty = false; route();
  });
  addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  $("#menuBtn").addEventListener("click", () => $("#side").classList.toggle("open"));
  $("#scrim").addEventListener("click", () => $("#side").classList.remove("open"));

  /* ---------- theme ---------- */
  const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>';
  const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const setTheme = (th) => { document.documentElement.dataset.theme = th; try { localStorage.setItem("kv-theme", th); } catch {} $("#themeBtn").innerHTML = th === "dark" ? SUN : MOON; };
  setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  const toggleTheme = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  $("#themeBtn").addEventListener("click", toggleTheme);

  /* ---------- command palette (Ctrl/⌘ K) ---------- */
  const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
  addEventListener("keydown", (e) => {
    if (!ME) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); cmdk(); return; }
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || $(".modal, .cmdk-ov")) return;
    if (e.key === "n" || e.key === "N") { e.preventDefault(); location.hash = "#/new"; }
    if (e.key === "/") { e.preventDefault(); cmdk(); }
  });
  $("#cmdkBtn").addEventListener("click", () => cmdk());
  function cmdk() {
    if ($(".cmdk-ov")) return;
    const ACTIONS = [
      ...$$("#nav a[data-r]").filter((a) => !a.hidden).map((a) => ({ g: "Go to", t: a.textContent.trim(), ic: a.querySelector("i")?.innerHTML || "", run: () => (location.hash = a.getAttribute("href")) })),
      { g: "Actions", t: "New article", k: "N", ic: "＋", run: () => (location.hash = "#/new") },
      { g: "Actions", t: "Add YouTube video", ic: "▶", run: () => { location.hash = "#/videos"; setTimeout(() => addVideoDialog(), 300); } },
      { g: "Actions", t: "Sync YouTube channel now", ic: "⟳", run: async () => { const r = await fn("youtube_sync"); r.ok ? toast(`YouTube: ${r.added} new video(s)`, "ok") : toast(r.error, "bad"); } },
      { g: "Actions", t: "Rebuild website", ic: "🚀", run: () => rebuild() },
      { g: "Actions", t: "Make a social post", ic: "📱", run: () => (location.hash = "#/social") },
      { g: "Actions", t: "Toggle dark mode", ic: "◐", run: toggleTheme },
      { g: "Actions", t: "View website", ic: "↗", run: () => open("/", "_blank") },
      { g: "Actions", t: "Sign out", ic: "⎋", run: () => $("#logoutBtn").click() },
    ];
    const ov = document.createElement("div"); ov.className = "cmdk-ov";
    ov.innerHTML = `<div class="cmdk-box" role="dialog" aria-modal="true" aria-label="Command palette">
      <div class="cmdk-in"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input placeholder="Search articles, pages and actions…" aria-label="Search"><kbd>Esc</kbd></div>
      <div class="cmdk-list"></div>
      <div class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>Enter</kbd> open</span><span><kbd>N</kbd> new article</span></div></div>`;
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add("show"));
    const inp = $("input", ov), list = $(".cmdk-list", ov);
    let items = [], sel = 0, arts = [], seq = 0;
    const close = () => { ov.remove(); };
    const draw = () => {
      const q = inp.value.trim().toLowerCase();
      const acts = ACTIONS.filter((a) => !q || a.t.toLowerCase().includes(q));
      items = [...arts.map((a) => ({ g: "Articles", t: a.title, sub: `${a.lang.toUpperCase()} · ${statusOf(a)}`, ic: a.lang.toUpperCase(), art: true, run: () => (location.hash = `#/edit/${a.id}`) })), ...acts];
      sel = Math.min(sel, Math.max(0, items.length - 1));
      let g = "";
      list.innerHTML = items.length ? items.map((it, i) => `${it.g !== g ? `<div class="cmdk-g">${(g = it.g)}</div>` : ""}<button class="cmdk-it ${i === sel ? "on" : ""}" data-i="${i}"><span class="ci ${it.art ? "art" : ""}">${it.ic}</span><span class="ct">${esc(it.t)}${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</span>${it.k ? `<kbd>${it.k}</kbd>` : ""}</button>`).join("") : `<div class="cmdk-empty">No results for “${esc(inp.value)}”</div>`;
      const on = $(".cmdk-it.on", list); on && on.scrollIntoView({ block: "nearest" });
    };
    const search = debounce(async () => {
      const q = inp.value.trim(), my = ++seq;
      if (q.length < 2) { arts = []; draw(); return; }
      const { data } = await sb.from("articles").select("id,title,lang,status,published_at").ilike("title", `%${q.replace(/[%,()]/g, " ")}%`).order("updated_at", { ascending: false }).limit(6);
      if (my === seq) { arts = data || []; draw(); }
    }, 180);
    inp.addEventListener("input", () => { sel = 0; draw(); search(); });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); sel = (sel + 1) % Math.max(1, items.length); draw(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = (sel - 1 + items.length) % Math.max(1, items.length); draw(); }
      else if (e.key === "Enter") { e.preventDefault(); const it = items[sel]; if (it) { close(); it.run(); } }
      else if (e.key === "Escape") close();
    });
    list.addEventListener("click", (e) => { const b = e.target.closest(".cmdk-it"); if (b) { close(); items[+b.dataset.i].run(); } });
    ov.addEventListener("mousedown", (e) => { if (e.target === ov) close(); });
    draw(); inp.focus();
  }

  /* =====================================================
     DASHBOARD
     ===================================================== */
  async function Dashboard() {
    const dayKey = (off) => new Date(Date.now() + SL_OFF - off * 86400000).toISOString().slice(0, 10);
    const [s, recent, daily, pend] = await Promise.all([
      fn("stats"),
      sb.from("articles").select("id,slug,title,status,published_at,lang,updated_at,image_url,category,author_name").order("updated_at", { ascending: false }).limit(6),
      sb.from("article_views_daily").select("day,views").gte("day", dayKey(27)).limit(5000),
      sb.from("comments").select("id", { count: "exact", head: true }).eq("status", "pending"),
    ]);
    if (!s.ok) { view().innerHTML = `<div class="card">Error: ${esc(s.error)}</div>`; return; }
    const tot = {}; (daily.data || []).forEach((r) => (tot[r.day] = (tot[r.day] || 0) + r.views));
    const series = (n, off = 0) => [...Array(n)].map((_, i) => tot[dayKey(off + n - 1 - i)] || 0);
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    const d14 = series(14), wk = sum(series(7)), prev = sum(series(7, 7)), today = tot[dayKey(0)] || 0, yest = tot[dayKey(1)] || 0;
    const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : a ? 100 : 0);
    const delta = (a, b) => { const p = pct(a, b); return `<span class="delta ${p > 0 ? "up" : p < 0 ? "down" : ""}">${p > 0 ? "▲" : p < 0 ? "▼" : "•"} ${Math.abs(p)}%</span>`; };
    const spark = (arr, color) => { const m = Math.max(1, ...arr), w = 120, h = 36; const pts = arr.map((v, i) => [(i / (arr.length - 1)) * w, h - 3 - (v / m) * (h - 6)]); const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
      return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${d} L${w} ${h} L0 ${h}Z" fill="${color}" opacity=".12"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`; };
    const SI_M = ["ජනවාරි", "පෙබරවාරි", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි", "ජූලි", "අගෝස්තු", "සැප්තැම්බර්", "ඔක්තෝබර්", "නොවැම්බර්", "දෙසැම්බර්"], SI_D = ["ඉරිදා", "සඳුදා", "අඟහරුවාදා", "බදාදා", "බ්‍රහස්පතින්දා", "සිකුරාදා", "සෙනසුරාදා"];
    const now = new Date(Date.now() + SL_OFF), hour = now.getUTCHours();
    const hi = hour < 12 ? "සුබ උදෑසනක්" : hour < 17 ? "සුබ දහවලක්" : "සුබ සන්ධ්‍යාවක්";
    const pending = pend.count || 0;
    const yt = SETTINGS.youtube || {}, soc = SETTINGS.social || {};
    const checks = [
      { ok: s.published > 0, t: "Publish your first story", href: "#/new" },
      { ok: !!yt.channel_id, t: "Connect the YouTube channel", href: "#/settings" },
      { ok: s.videos > 0, t: "Upload or import a video", href: "#/videos" },
      { ok: !!(soc.facebook || soc.whatsapp || soc.tiktok), t: "Add Facebook / WhatsApp / TikTok links", href: "#/settings" },
      { ok: pending === 0, t: pending ? `Moderate ${pending} waiting comment${pending > 1 ? "s" : ""}` : "Comments all moderated", href: "#/comments" },
    ];
    const done = checks.filter((c) => c.ok).length;
    // 14-day area chart
    const W = 640, H = 190, m14 = Math.max(4, ...d14), step = W / 13;
    const pts = d14.map((v, i) => [i * step, H - 18 - (v / m14) * (H - 40)]);
    const path = pts.map((p, i) => (i ? `C${(pts[i - 1][0] + step / 2).toFixed(1)} ${pts[i - 1][1].toFixed(1)} ${(p[0] - step / 2).toFixed(1)} ${p[1].toFixed(1)} ${p[0].toFixed(1)} ${p[1].toFixed(1)}` : `M0 ${p[1].toFixed(1)}`)).join(" ");
    const chart = `<svg viewBox="0 0 ${W} ${H}" class="area" preserveAspectRatio="none">
      <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8102e" stop-opacity=".28"/><stop offset="1" stop-color="#c8102e" stop-opacity="0"/></linearGradient></defs>
      ${[0.25, 0.5, 0.75, 1].map((f) => `<line x1="0" x2="${W}" y1="${H - 18 - f * (H - 40)}" y2="${H - 18 - f * (H - 40)}" class="gl"/>`).join("")}
      <path d="${path} L${W} ${H - 18} L0 ${H - 18}Z" fill="url(#ag)"/><path d="${path}" fill="none" stroke="#c8102e" stroke-width="2.5" stroke-linecap="round"/>
      ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === 13 ? 5 : 3}" class="${i === 13 ? "now" : "pt"}"><title>${dayKey(13 - i)}: ${d14[i]} reads</title></circle>`).join("")}
    </svg><div class="area-x">${[13, 9, 5, 1, 0].map((o) => `<span>${o ? dayKey(o).slice(5).replace("-", "/") : "Today"}</span>`).join("")}</div>`;

    view().innerHTML = `
      <section class="d-hero">
        <div class="dh-l">
          <span class="dh-date">${now.getUTCFullYear()} ${SI_M[now.getUTCMonth()]} ${now.getUTCDate()}, ${SI_D[now.getUTCDay()]}</span>
          <h1>${hi}, ${esc((ME.display_name || "").split(" ")[0] || "editor")} 👋</h1>
          <p>${wk ? `Your stories were read <b>${wk.toLocaleString()}</b> times this week ${delta(wk, prev)}.` : "Your newsroom is ready. Publish a story and share it to start the numbers rolling."}${pending ? ` <a href="#/comments">${pending} comment${pending > 1 ? "s" : ""} waiting →</a>` : ""}</p>
          <div class="dh-acts">
            <a class="btn primary lg" href="#/new">＋ New article</a>
            <a class="btn glass" href="#/social">📱 Social post</a>
            <button class="btn glass" id="qVid">▶ Add video</button>
          </div>
        </div>
        <div class="dh-r">
          <div class="dh-ring" style="--p:${Math.round((done / checks.length) * 100)}"><b>${done}/${checks.length}</b><span>setup</span></div>
        </div>
      </section>

      <div class="kpis">
        <a class="kpi" href="#/analytics"><div class="k-top"><span class="k-ic r">👁</span>${delta(today, yest)}</div><b>${today.toLocaleString()}</b><span>Reads today</span>${spark(d14, "#c8102e")}</a>
        <a class="kpi" href="#/analytics"><div class="k-top"><span class="k-ic b">📈</span>${delta(wk, prev)}</div><b>${wk.toLocaleString()}</b><span>Reads · 7 days</span>${spark(series(14).map((_, i, a) => sum(a.slice(Math.max(0, i - 6), i + 1))), "#2563eb")}</a>
        <a class="kpi" href="#/articles"><div class="k-top"><span class="k-ic g">📰</span><span class="muted small">${s.drafts} draft · ${s.scheduled} sched.</span></div><b>${s.published}</b><span>Published stories</span><div class="k-bar"><i style="width:${Math.min(100, (s.published / Math.max(1, s.published + s.drafts + s.scheduled)) * 100)}%"></i></div></a>
        <a class="kpi" href="#/comments"><div class="k-top"><span class="k-ic y">💬</span>${pending ? `<span class="pill draft">${pending} waiting</span>` : `<span class="pill published">clear</span>`}</div><b>${pending}</b><span>Comments to review</span><div class="k-sub">${s.views.toLocaleString()} all-time reads · ${s.videos} videos</div></a>
      </div>

      <div class="d-grid">
        <div class="card d-chart"><h3>Reads · last 14 days <a class="btn sm ghost" href="#/analytics">Analytics →</a></h3>${chart}</div>
        <div class="card"><h3>Most read 🔥 <span class="muted small">all time</span></h3>
          ${s.top.length ? `<ol class="d-top">${s.top.map((a, i) => `<li><span class="n">${i + 1}</span><a href="${articleUrl(a)}" target="_blank">${esc(a.title)}</a><b>${a.views.toLocaleString()}</b></li>`).join("")}</ol>` : `<div class="empty"><b>📊</b>No reads yet</div>`}
        </div>
      </div>

      <div class="d-grid">
        <div class="card"><h3>Recently edited <a class="btn sm ghost" href="#/articles">All articles →</a></h3>
          ${(recent.data || []).length ? `<div class="d-recent">${recent.data.map((a) => `<a class="dr" href="#/edit/${a.id}"><span class="dr-th">${a.image_url ? `<img src="${esc(imgUrl(a.image_url))}" alt="" loading="lazy">` : `<i>${esc(a.lang.toUpperCase())}</i>`}</span><span class="dr-t"><b>${esc(a.title)}</b><small>${esc((CATS[a.category] || a.category || "").split(" · ")[0])} · ${esc(a.author_name || "")} · ${ago(a.updated_at)}</small></span><span class="pill ${statusOf(a)}">${statusOf(a)}</span></a>`).join("")}</div>` : `<div class="empty"><b>📝</b>No articles yet — <a href="#/new">write the first one</a></div>`}
        </div>
        <div>
          <div class="card"><h3>Getting set up <span class="muted small">${done} of ${checks.length}</span></h3>
            <div class="k-bar big"><i style="width:${(done / checks.length) * 100}%"></i></div>
            <ul class="checks">${checks.map((c) => `<li class="${c.ok ? "ok" : ""}"><span class="ck">${c.ok ? "✓" : ""}</span>${c.ok ? `<span>${esc(c.t)}</span>` : `<a href="${c.href}">${esc(c.t)} →</a>`}</li>`).join("")}</ul>
          </div>
          <div class="card"><h3>Quick tools</h3>
            <div class="tools">
              <button class="tool" id="qBuild"><span>🚀</span><b>Rebuild site</b><small>Refresh SEO pages</small></button>
              <button class="tool" id="qSync"><span>⟳</span><b>Sync YouTube</b><small>Import new videos</small></button>
              <a class="tool" href="#/channel"><span>◉</span><b>Channel</b><small>Branding &amp; banner</small></a>
              <a class="tool" href="/" target="_blank"><span>↗</span><b>View site</b><small>kavoranewslk.github.io</small></a>
            </div>
          </div>
        </div>
      </div>`;
    $("#qVid").onclick = () => addVideoDialog();
    $("#qSync").onclick = async (e) => { const b = e.currentTarget; b.disabled = true; const r = await fn("youtube_sync"); b.disabled = false; r.ok ? toast(`YouTube: ${r.added} new video(s)`, "ok") : toast(r.error, "bad"); };
    $("#qBuild").onclick = () => rebuild();
  }

  /* =====================================================
     ARTICLES LIST
     ===================================================== */
  const PAGE = 25;
  let listState = { q: "", lang: "", status: "", cat: "", page: 0 };
  async function Articles() {
    view().innerHTML = `
      <div class="toolbar">
        <input type="search" id="fq" placeholder="Search titles…" value="${esc(listState.q)}">
        <select id="fl"><option value="">All languages</option><option value="si">සිංහල</option><option value="en">English</option></select>
        <select id="fs"><option value="">All statuses</option><option value="published">Published</option><option value="scheduled">Scheduled</option><option value="draft">Drafts</option></select>
        <select id="fc"><option value="">All categories</option>${Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
        <span style="flex:1"></span><a class="btn primary" href="#/new">＋ New article</a>
      </div>
      <div class="card" style="padding:6px 10px"><div class="tbl-wrap" id="tblWrap"></div></div>
      <div class="pager" id="pager"></div>`;
    $("#fl").value = listState.lang; $("#fs").value = listState.status; $("#fc").value = listState.cat;
    const reload = () => { listState.page = 0; loadList(); };
    $("#fq").addEventListener("input", debounce(() => { listState.q = $("#fq").value.trim(); reload(); }, 300));
    $("#fl").onchange = () => { listState.lang = $("#fl").value; reload(); };
    $("#fs").onchange = () => { listState.status = $("#fs").value; reload(); };
    $("#fc").onchange = () => { listState.cat = $("#fc").value; reload(); };
    loadList();
  }
  async function loadList() {
    const st = listState, now = new Date().toISOString();
    let q = sb.from("articles").select("id,slug,title,lang,category,status,published_at,updated_at,image_url,youtube_id,views,featured,breaking,author_name", { count: "exact" });
    if (st.q) q = q.ilike("title", `%${st.q}%`);
    if (st.lang) q = q.eq("lang", st.lang);
    if (st.cat) q = q.eq("category", st.cat);
    if (st.status === "draft") q = q.eq("status", "draft");
    if (st.status === "published") q = q.eq("status", "published").lte("published_at", now);
    if (st.status === "scheduled") q = q.eq("status", "published").gt("published_at", now);
    const { data, count, error } = await q.order("published_at", { ascending: false, nullsFirst: true }).order("updated_at", { ascending: false }).range(st.page * PAGE, st.page * PAGE + PAGE - 1);
    const w = $("#tblWrap"); if (!w) return;
    if (error) { w.innerHTML = `<p>${esc(error.message)}</p>`; return; }
    if (!data.length) { w.innerHTML = `<div class="empty"><b>🗞️</b>No articles found</div>`; $("#pager").innerHTML = ""; return; }
    w.innerHTML = `<table class="tbl"><thead><tr><th></th><th>Title</th><th class="hide-m">Category</th><th>Status</th><th class="hide-m">Date (SL)</th><th class="hide-m">Reads</th><th></th></tr></thead><tbody>
      ${data.map((a) => {
        const s = statusOf(a), th = a.image_url ? imgUrl(a.image_url) : a.youtube_id ? ytThumb(a.youtube_id) : "";
        return `<tr data-id="${a.id}">
          <td>${th ? `<img class="thumb" src="${esc(th)}" alt="" loading="lazy">` : `<div class="thumb"></div>`}</td>
          <td><a class="t" href="#/edit/${a.id}">${esc(a.title)}</a>
            <div class="small muted" style="margin-top:3px"><span class="pill lang">${a.lang}</span> ${a.featured ? "⭐ " : ""}${a.breaking ? "⚡ " : ""}${a.youtube_id ? '<span class="pill yt">▶ video</span> ' : ""}${esc(a.author_name || "")}</div></td>
          <td class="hide-m">${esc((CATS[a.category] || a.category).split(" · ")[0])}</td>
          <td><span class="pill ${s}">${s}</span></td>
          <td class="hide-m small">${fmt(a.published_at)}</td>
          <td class="hide-m">${a.views}</td>
          <td class="acts">
            <a class="btn sm" href="#/edit/${a.id}">Edit</a>
            <a class="btn sm ghost" href="#/social/${a.slug}" title="Make a Facebook / WhatsApp post">📱</a>
            ${s === "published" ? `<a class="btn sm ghost" href="${articleUrl(a)}" target="_blank" title="View">↗</a>` : ""}
            <button class="btn sm ghost" data-dup title="Duplicate">⧉</button>
            ${ME.role !== "writer" ? `<button class="btn sm danger" data-del title="Delete">🗑</button>` : ""}
          </td></tr>`;
      }).join("")}</tbody></table>`;
    const pages = Math.ceil(count / PAGE);
    $("#pager").innerHTML = pages > 1 ? `<button class="btn sm" id="pp" ${st.page ? "" : "disabled"}>← Prev</button><span class="muted small">Page ${st.page + 1} / ${pages} · ${count} articles</span><button class="btn sm" id="pn" ${st.page + 1 < pages ? "" : "disabled"}>Next →</button>` : `<span class="muted small">${count} article(s)</span>`;
    if ($("#pp")) { $("#pp").onclick = () => { st.page--; loadList(); }; $("#pn").onclick = () => { st.page++; loadList(); }; }
    $$("[data-del]", w).forEach((b) => b.onclick = async () => {
      const tr = b.closest("tr"), title = $(".t", tr).textContent;
      if (!(await confirmBox("Delete article?", `“${esc(title)}” will be removed from the website permanently.`))) return;
      const { error } = await sb.from("articles").delete().eq("id", tr.dataset.id);
      if (error) return toast(error.message, "bad");
      toast("Deleted", "ok"); tr.remove(); rebuild(true);
    });
    $$("[data-dup]", w).forEach((b) => b.onclick = async () => {
      const { data: a } = await sb.from("articles").select("*").eq("id", b.closest("tr").dataset.id).single();
      const copy = { ...a, title: a.title + " (copy)", slug: `${a.slug}-copy-${Date.now().toString(36).slice(-4)}`, status: "draft", published_at: null, views: 0, author_id: ME.id };
      delete copy.id; delete copy.created_at; delete copy.updated_at;
      const { data: n, error } = await sb.from("articles").insert(copy).select("id").single();
      if (error) return toast(error.message, "bad");
      location.hash = `#/edit/${n.id}`;
    });
  }

  /* =====================================================
     EDITOR
     ===================================================== */
  async function Editor(id) {
    let a = {
      title: "", slug: "", summary: "", body: "", lang: SETTINGS.youtube?.default_lang || "si", category: "local",
      image_url: "", image_caption: "", youtube_id: "", author_name: ME.display_name || "Kavora News",
      status: "draft", featured: false, breaking: false, published_at: null,
    };
    const pre = sessionStorage.getItem("kv-prefill");
    if (!id && pre) { Object.assign(a, JSON.parse(pre)); sessionStorage.removeItem("kv-prefill"); }
    if (id) {
      const { data, error } = await sb.from("articles").select("*").eq("id", id).single();
      if (error) { view().innerHTML = `<div class="card">Article not found. <a href="#/articles">Back</a></div>`; return; }
      a = data;
    }
    const draftKey = `kv-draft-${id || "new"}`;
    const local = JSON.parse(localStorage.getItem(draftKey) || "null");
    let slugTouched = !!id;

    view().innerHTML = `
      <div class="editor">
        <div>
          <div class="card">
            <input class="ed-title" id="eTitle" type="text" placeholder="Headline · සිරස්තලය…" value="${esc(a.title)}" maxlength="300">
            <div class="slug-row" style="margin-top:8px">🔗 ${CFG.site}/news/<input id="eSlug" value="${esc(a.slug)}" spellcheck="false">.html</div>
            <label>Summary · සාරාංශය <span class="hint" style="display:inline">(shown on cards &amp; Google — ~160 chars)</span>
              <textarea id="eSummary" rows="2" maxlength="400" placeholder="One or two sentences that sum up the story">${esc(a.summary)}</textarea></label>
            <div class="wc" style="margin:-8px 0 12px"><span></span><span id="sumCount"></span></div>
            <div class="mdbar" id="mdbar">
              <button type="button" data-md="b" title="Bold (Ctrl+B)"><b>B</b></button>
              <button type="button" data-md="i" title="Italic (Ctrl+I)"><i>I</i></button>
              <button type="button" data-md="h2" title="Heading">H2</button>
              <button type="button" data-md="h3" title="Sub-heading">H3</button>
              <button type="button" data-md="q" title="Quote">❝</button>
              <button type="button" data-md="ul" title="Bullet list">•</button>
              <button type="button" data-md="ol" title="Numbered list">1.</button>
              <button type="button" data-md="a" title="Link">🔗</button>
              <button type="button" data-md="img" title="Insert image">🖼</button>
              <button type="button" data-md="hr" title="Divider">―</button>
              <span class="sp"></span>
              <button type="button" class="tab on" data-tab="w">Write</button>
              <button type="button" class="tab" data-tab="p">Preview</button>
            </div>
            <textarea class="md" id="eBody" placeholder="Write the story here… (Markdown: **bold**, ## heading, - list)">${esc(a.body)}</textarea>
            <div class="preview" id="ePrev" hidden></div>
            <div class="wc"><span id="wc"></span><span class="saved-note" id="savedNote"></span></div>
          </div>
        </div>

        <div class="panel">
          <div class="card">
            <h3>Publish</h3>
            <div class="status-line">Status: <span class="pill ${id ? statusOf(a) : "draft"}" id="eStatus">${id ? statusOf(a) : "new"}</span>
              ${id && statusOf(a) === "published" ? `<a class="small" href="${articleUrl(a)}" target="_blank">View ↗</a>` : ""}</div>
            <label>Publish time (Sri Lanka) <input type="datetime-local" id="eDate" value="${esc(toSL(a.published_at))}">
              <span class="hint">Empty = now. Future time = auto-scheduled ⏰</span></label>
            <div class="pub-btns">
              <button class="btn primary" id="bPublish">Publish</button>
              <button class="btn" id="bDraft">Save draft</button>
              <button class="btn ghost" id="bPreview">Preview</button>
            </div>
            ${id && ME.role !== "writer" ? `<button class="linkbtn" id="bDelete" style="color:var(--red);margin-top:8px">🗑 Delete article</button>` : ""}
          </div>

          <div class="card">
            <h3>Details</h3>
            <div class="grid2">
              <label>Language<select id="eLang"><option value="si">සිංහල</option><option value="en">English</option></select></label>
              <label>Category<select id="eCat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v.split(" · ")[0]}</option>`).join("")}</select></label>
            </div>
            <label>Author<input type="text" id="eAuthor" value="${esc(a.author_name)}"></label>
            <label class="check"><input type="checkbox" id="eFeat" ${a.featured ? "checked" : ""}> ⭐ Featured (top story)</label>
            <label class="check"><input type="checkbox" id="eBreak" ${a.breaking ? "checked" : ""}> ⚡ Breaking (ticker)</label>
          </div>

          <div class="card">
            <h3>Cover image</h3>
            <div class="drop" id="eDrop"></div>
            <input type="file" id="eFile" accept="image/*" hidden>
            <div class="img-acts"><input type="url" id="eImg" placeholder="…or paste image URL" value="${esc(a.image_url)}"></div>
            <label style="margin:8px 0 0">Caption<input type="text" id="eCap" value="${esc(a.image_caption)}" placeholder="Photo: …"></label>
          </div>

          <div class="card">
            <h3>YouTube video <span class="pill yt">▶</span></h3>
            <input type="url" id="eYt" placeholder="Paste YouTube link" value="${a.youtube_id ? `https://youtu.be/${esc(a.youtube_id)}` : ""}">
            <div id="eYtPrev"></div>
            <span class="hint">The video plays at the top of the article.</span>
            <button class="btn yt sm block" id="eYtUp" style="margin-top:10px">⬆ Upload a new video to YouTube</button>
          </div>
        </div>
      </div>`;

    const E = (s) => $(s, view());
    E("#eLang").value = a.lang; E("#eCat").value = a.category;
    if (!CATS[a.category]) E("#eCat").insertAdjacentHTML("beforeend", `<option value="${esc(a.category)}" selected>${esc(a.category)}</option>`);

    const body = E("#eBody");
    const collect = () => ({
      title: E("#eTitle").value.trim(), slug: E("#eSlug").value.trim(), summary: E("#eSummary").value.trim(), body: body.value,
      lang: E("#eLang").value, category: E("#eCat").value, author_name: E("#eAuthor").value.trim() || "Kavora News",
      image_url: E("#eImg").value.trim(), image_caption: E("#eCap").value.trim(),
      youtube_id: ytId(E("#eYt").value) || null, featured: E("#eFeat").checked, breaking: E("#eBreak").checked,
    });

    // restore local autosave
    if (local && local.savedAt > new Date(a.updated_at || 0).getTime() && JSON.stringify(local.data) !== JSON.stringify(collect())) {
      const n = document.createElement("div");
      n.className = "note info"; n.innerHTML = `💾 An unsaved version from ${ago(new Date(local.savedAt).toISOString())} was found on this device. <a href="#" id="restore">Restore it</a> · <a href="#" id="discard">Discard</a>`;
      view().prepend(n);
      $("#restore").onclick = (e) => { e.preventDefault(); const d = local.data; E("#eTitle").value = d.title; E("#eSlug").value = d.slug; E("#eSummary").value = d.summary; body.value = d.body; E("#eLang").value = d.lang; E("#eCat").value = d.category; E("#eAuthor").value = d.author_name; E("#eImg").value = d.image_url; E("#eCap").value = d.image_caption; E("#eYt").value = d.youtube_id ? `https://youtu.be/${d.youtube_id}` : ""; E("#eFeat").checked = d.featured; E("#eBreak").checked = d.breaking; n.remove(); refresh(); dirty = true; };
      $("#discard").onclick = (e) => { e.preventDefault(); localStorage.removeItem(draftKey); n.remove(); };
    }

    // live bits
    const refresh = () => {
      const words = body.value.trim() ? body.value.trim().split(/\s+/).length : 0;
      E("#wc").textContent = `${words} words · ~${Math.max(1, Math.round(words / 200))} min read`;
      const sl = E("#eSummary").value.length;
      E("#sumCount").textContent = `${sl} chars`; E("#sumCount").style.color = sl > 200 ? "var(--warn)" : "";
      const img = E("#eImg").value.trim(), drop = E("#eDrop");
      drop.classList.toggle("has", !!img);
      drop.innerHTML = img ? `<img src="${esc(imgUrl(img))}" alt="">` : `📷 Click or drop an image here<br><span class="hint">JPG / PNG / WebP — auto-resized</span>`;
      const vid = ytId(E("#eYt").value);
      E("#eYtPrev").innerHTML = vid ? `<div class="yt-prev"><img src="${ytThumb(vid)}" alt=""><span>Video ID: <code>${vid}</code><br><a href="https://youtu.be/${vid}" target="_blank">Open ↗</a></span></div>`
        : E("#eYt").value.trim() ? `<p class="err">Not a valid YouTube link</p>` : "";
      const fut = E("#eDate").value && new Date(fromSL(E("#eDate").value)) > new Date();
      E("#bPublish").textContent = fut ? "⏰ Schedule" : id && a.status === "published" ? "Update" : "Publish now";
    };
    const autosave = debounce(() => {
      localStorage.setItem(draftKey, JSON.stringify({ savedAt: Date.now(), data: collect() }));
      E("#savedNote") && (E("#savedNote").textContent = "Autosaved on this device ✓");
    }, 1200);
    view().addEventListener("input", (e) => {
      if (e.target.id === "eTitle" && !slugTouched) E("#eSlug").value = autoSlug(e.target.value);
      if (e.target.id === "eSlug") slugTouched = true;
      dirty = true; refresh(); autosave();
    });
    view().addEventListener("change", () => { dirty = true; refresh(); });
    refresh();

    // youtube link → fetch title suggestion
    E("#eYt").addEventListener("change", async () => {
      const vid = ytId(E("#eYt").value); if (!vid) return;
      const o = await fn("oembed", { url: `https://www.youtube.com/watch?v=${vid}` });
      if (o.ok && !E("#eTitle").value.trim()) { E("#eTitle").value = o.title; if (!slugTouched) E("#eSlug").value = autoSlug(o.title); refresh(); }
    });
    E("#eYtUp").onclick = () => uploadDialog({ title: E("#eTitle").value, description: E("#eSummary").value, onDone: (vid) => { E("#eYt").value = `https://youtu.be/${vid}`; dirty = true; refresh(); } });

    // cover image upload
    const drop = E("#eDrop"), file = E("#eFile");
    drop.onclick = () => file.click();
    file.onchange = async () => { if (file.files[0]) await setCover(file.files[0]); file.value = ""; };
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", async (e) => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) await setCover(f); });
    async function setCover(f) {
      drop.innerHTML = `<span class="spin sm"></span> Uploading…`;
      try { E("#eImg").value = await uploadImage(f); dirty = true; toast("Image uploaded ✓", "ok"); } catch (err) { toast("Upload failed: " + err.message, "bad"); }
      refresh();
    }

    // markdown toolbar
    const wrap = (pre, post = pre, ph = "text") => {
      const s = body.selectionStart, e = body.selectionEnd, sel = body.value.slice(s, e) || ph;
      body.setRangeText(pre + sel + post, s, e, "select");
      body.selectionStart = s + pre.length; body.selectionEnd = s + pre.length + sel.length;
      body.focus(); body.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const linePrefix = (p) => {
      const s = body.value.lastIndexOf("\n", body.selectionStart - 1) + 1;
      const e = body.selectionEnd, chunk = body.value.slice(s, e) || "text";
      const out = chunk.split("\n").map((l, i) => (typeof p === "function" ? p(i) : p) + l).join("\n");
      body.setRangeText(out, s, e, "end"); body.focus(); body.dispatchEvent(new Event("input", { bubbles: true }));
    };
    E("#mdbar").addEventListener("click", async (ev) => {
      const b = ev.target.closest("button"); if (!b) return;
      if (b.dataset.tab) {
        $$(".tab", E("#mdbar")).forEach((x) => x.classList.toggle("on", x === b));
        const p = b.dataset.tab === "p";
        body.hidden = p; E("#ePrev").hidden = !p;
        if (p) E("#ePrev").innerHTML = marked.parse(body.value || "*Nothing to preview yet.*");
        return;
      }
      const m = b.dataset.md;
      if (m === "b") wrap("**"); else if (m === "i") wrap("*");
      else if (m === "h2") linePrefix("## "); else if (m === "h3") linePrefix("### ");
      else if (m === "q") linePrefix("> "); else if (m === "ul") linePrefix("- "); else if (m === "ol") linePrefix((i) => `${i + 1}. `);
      else if (m === "hr") wrap("\n\n---\n\n", "", "");
      else if (m === "a") { const u = prompt("Link URL:", "https://"); if (u) wrap("[", `](${u})`, "link text"); }
      else if (m === "img") {
        const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
        inp.onchange = async () => {
          const f = inp.files[0]; if (!f) return;
          toast("Uploading image…");
          try { const u = await uploadImage(f); wrap(`\n![`, `](${u})\n`, "photo description"); } catch (err) { toast(err.message, "bad"); }
        };
        inp.click();
      }
    });
    body.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "b") { e.preventDefault(); wrap("**"); }
      if ((e.ctrlKey || e.metaKey) && e.key === "i") { e.preventDefault(); wrap("*"); }
    });
    const onSaveKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); save(a.status === "published" ? "published" : "draft"); } };
    addEventListener("keydown", onSaveKey);
    addEventListener("hashchange", () => removeEventListener("keydown", onSaveKey), { once: true });

    // save
    async function save(status) {
      const d = collect();
      if (d.title.length < 3) { toast("Please write a headline first", "bad"); E("#eTitle").focus(); return; }
      if (!d.slug) d.slug = autoSlug(d.title);
      d.slug = slugify(d.slug) || autoSlug(d.title);
      E("#eSlug").value = d.slug;
      if (E("#eYt").value.trim() && !d.youtube_id) { toast("YouTube link is not valid", "bad"); return; }
      if (status === "published" && !d.summary) d.summary = body.value.replace(/[#*>\[\]()!_`-]/g, "").replace(/\s+/g, " ").trim().slice(0, 180);
      const when = fromSL(E("#eDate").value);
      const payload = { ...d, status, published_at: status === "published" ? when || (a.status === "published" && a.published_at && new Date(a.published_at) <= new Date() ? a.published_at : new Date().toISOString()) : when };
      $$(".pub-btns .btn", view()).forEach((x) => (x.disabled = true));
      let res;
      if (id) res = await sb.from("articles").update(payload).eq("id", id).select().single();
      else res = await sb.from("articles").insert({ ...payload, author_id: ME.id }).select().single();
      $$(".pub-btns .btn", view()).forEach((x) => (x.disabled = false));
      if (res.error) {
        toast(res.error.code === "23505" ? "This link (slug) is already used by another article — change it." : res.error.message, "bad");
        return;
      }
      dirty = false; localStorage.removeItem(draftKey);
      const s = statusOf(res.data);
      toast(s === "published" ? "Published! It's live on the website now ✓" : s === "scheduled" ? `Scheduled for ${fmt(res.data.published_at)} ⏰` : "Draft saved ✓", "ok");
      if (status === "published" || a.status === "published") rebuild(true);
      if (!id) { location.hash = `#/edit/${res.data.id}`; return; }
      a = res.data;
      E("#eStatus").className = `pill ${s}`; E("#eStatus").textContent = s;
      E("#eDate").value = toSL(a.published_at); refresh();
      E("#savedNote").textContent = `Saved ${fmt(new Date().toISOString())}`;
    }
    E("#bPublish").onclick = () => save("published");
    E("#bDraft").onclick = () => save("draft");
    E("#bPreview").onclick = () => {
      const d = collect();
      const m = modal("Preview", `<div class="preview" style="border:0;padding:0;min-height:0">
        ${d.youtube_id ? `<div style="position:relative;aspect-ratio:16/9;margin-bottom:14px"><iframe style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:10px" src="https://www.youtube-nocookie.com/embed/${d.youtube_id}" allowfullscreen></iframe></div>` : d.image_url ? `<img src="${esc(imgUrl(d.image_url))}" alt="">` : ""}
        <h1 style="font-size:26px;line-height:1.35">${esc(d.title)}</h1><p class="muted" style="font-size:17px">${esc(d.summary)}</p>${marked.parse(d.body)}</div>`, { wide: true });
      m.querySelector(".modal-box").style.width = "min(820px,100%)";
    };
    if (E("#bDelete")) E("#bDelete").onclick = async () => {
      if (!(await confirmBox("Delete article?", "This removes the story from the website permanently."))) return;
      const { error } = await sb.from("articles").delete().eq("id", id);
      if (error) return toast(error.message, "bad");
      dirty = false; localStorage.removeItem(draftKey); toast("Deleted", "ok"); rebuild(true); location.hash = "#/articles";
    };
    if (!id) E("#eTitle").focus();
  }

  /* ---------- image upload (auto-resize → WebP) ---------- */
  async function compress(file, max = 1600, q = 0.85) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    const bmp = await createImageBitmap(file).catch(() => null);
    if (!bmp) return file;
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 400 * 1024) return file;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/webp", q));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" }) : file;
  }
  async function uploadImage(file) {
    if (!file.type.startsWith("image/")) throw new Error("Please choose an image file");
    const f = await compress(file);
    if (f.size > 10 * 1024 * 1024) throw new Error("Image is larger than 10 MB");
    const ext = (f.name.match(/\.(\w+)$/) || [, "jpg"])[1].toLowerCase();
    const base = slugify(f.name.replace(/\.\w+$/, "")).slice(0, 40) || "image";
    const d = new Date(Date.now() + SL_OFF).toISOString();
    const path = `uploads/${d.slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 7)}-${base}.${ext}`;
    const { error } = await sb.storage.from(CFG.bucket).upload(path, f, { contentType: f.type, cacheControl: "31536000", upsert: false });
    if (error) throw error;
    return sb.storage.from(CFG.bucket).getPublicUrl(path).data.publicUrl;
  }

  /* =====================================================
     VIDEOS
     ===================================================== */
  async function Videos() {
    const yt = SETTINGS.youtube || {}, last = SETTINGS.youtube_last_sync;
    view().innerHTML = `
      <div class="toolbar">
        <button class="btn primary" id="vAdd">＋ Add video by link</button>
        <button class="btn yt" id="vUp">⬆ Upload to YouTube</button>
        <button class="btn" id="vSync" ${yt.channel_id ? "" : "disabled"}>⟳ Sync channel now</button>
        <span class="muted small">${yt.channel_id ? `Channel <code>${esc(yt.channel_id)}</code> · auto-sync ${yt.auto_sync === false ? "off" : "every 30 min"}${last ? ` · last ${ago(last.at)}` : ""}` : `No channel connected — <a href="#/settings">connect in Settings</a> to auto-import your videos.`}</span>
      </div>
      <div id="vList" class="vgrid"></div>`;
    $("#vAdd").onclick = () => addVideoDialog(loadVids);
    $("#vUp").onclick = () => uploadDialog({ onDone: loadVids });
    $("#vSync").onclick = async (e) => {
      e.target.disabled = true; e.target.textContent = "Syncing…";
      const r = await fn("youtube_sync"); e.target.disabled = false; e.target.textContent = "⟳ Sync channel now";
      r.ok ? toast(`Found ${r.found}, added ${r.added} new`, "ok") : toast(r.error, "bad");
      await loadSettings(); loadVids();
    };
    loadVids();
  }
  async function loadVids() {
    const { data, error } = await sb.from("videos").select("*").order("published_at", { ascending: false }).limit(200);
    const el = $("#vList"); if (!el) return;
    if (error) { el.innerHTML = esc(error.message); return; }
    if (!data.length) { el.outerHTML = `<div class="card empty" id="vList"><b>🎬</b>No videos yet. Add a YouTube link, upload a video, or connect your channel.</div>`; return; }
    el.innerHTML = data.map((v) => `
      <div class="vitem" data-id="${v.id}">
        <div class="vt ${v.visible ? "" : "off"}"><img src="${esc(v.thumbnail || ytThumb(v.youtube_id))}" alt="" loading="lazy"><span class="pill ${v.source === "channel" ? "yt" : v.source === "upload" ? "scheduled" : ""}">${v.source}</span></div>
        <div class="vb"><b title="${esc(v.title)}">${esc(v.title)}</b>
          <span class="small muted"><span class="pill lang">${v.lang}</span> ${ago(v.published_at)} ${v.featured ? "· ⭐" : ""}</span>
          <div class="vacts">
            <button class="btn sm" data-vis>${v.visible ? "👁 Shown" : "🚫 Hidden"}</button>
            <button class="btn sm" data-lang title="Switch language">${v.lang === "si" ? "→ EN" : "→ සිං"}</button>
            <button class="btn sm" data-art title="Write an article for this video">📝</button>
            <a class="btn sm ghost" href="https://youtu.be/${esc(v.youtube_id)}" target="_blank">↗</a>
            <button class="btn sm danger" data-del>🗑</button>
          </div></div></div>`).join("");
    const row = (b) => data.find((v) => v.id === b.closest(".vitem").dataset.id);
    $$("[data-vis]", el).forEach((b) => b.onclick = async () => { const v = row(b); await sb.from("videos").update({ visible: !v.visible }).eq("id", v.id); loadVids(); });
    $$("[data-lang]", el).forEach((b) => b.onclick = async () => { const v = row(b); await sb.from("videos").update({ lang: v.lang === "si" ? "en" : "si" }).eq("id", v.id); loadVids(); });
    $$("[data-del]", el).forEach((b) => b.onclick = async () => {
      const v = row(b);
      if (!(await confirmBox("Remove video?", `“${esc(v.title)}” will be removed from the website (it stays on YouTube).${v.source === "channel" ? "<br><br>Tip: use <b>Hidden</b> instead — deleted channel videos may come back on the next sync." : ""}`, "Remove"))) return;
      await sb.from("videos").delete().eq("id", v.id); toast("Removed", "ok"); loadVids();
    });
    $$("[data-art]", el).forEach((b) => b.onclick = () => {
      const v = row(b);
      sessionStorage.setItem("kv-prefill", JSON.stringify({ title: v.title, youtube_id: v.youtube_id, lang: v.lang, summary: (v.description || "").split("\n")[0].slice(0, 200), body: v.description || "" }));
      location.hash = "#/new";
    });
  }
  function addVideoDialog(after) {
    const m = modal("Add YouTube video", `
      <label>YouTube link<input type="url" id="avUrl" placeholder="https://www.youtube.com/watch?v=…" autofocus></label>
      <div id="avPrev"></div>
      <label>Title<input type="text" id="avTitle"></label>
      <div class="grid2">
        <label>Language<select id="avLang"><option value="si">සිංහල</option><option value="en">English</option></select></label>
        <label>Category<select id="avCat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v.split(" · ")[0]}</option>`).join("")}</select></label>
      </div>
      <label class="check"><input type="checkbox" id="avFeat"> ⭐ Featured</label>`,
    { footer: `<button class="btn" data-x>Cancel</button><button class="btn primary" id="avSave">Add to website</button>` });
    $("#avLang", m).value = SETTINGS.youtube?.default_lang || "si";
    let info = null;
    $("#avUrl", m).addEventListener("input", debounce(async () => {
      const id = ytId($("#avUrl", m).value);
      if (!id) { $("#avPrev", m).innerHTML = $("#avUrl", m).value ? `<p class="err">Not a valid YouTube link</p>` : ""; return; }
      $("#avPrev", m).innerHTML = `<div class="yt-prev"><img src="${ytThumb(id)}" alt=""><span class="spin sm"></span></div>`;
      info = await fn("oembed", { url: `https://www.youtube.com/watch?v=${id}` });
      $("#avPrev", m).innerHTML = `<div class="yt-prev"><img src="${ytThumb(id)}" alt=""><span>${info.ok ? esc(info.title) + `<br><span class="muted">${esc(info.author)}</span>` : "⚠ " + esc(info.error)}</span></div>`;
      if (info.ok && !$("#avTitle", m).value) $("#avTitle", m).value = info.title;
    }, 350));
    $("#avSave", m).onclick = async () => {
      const id = ytId($("#avUrl", m).value);
      if (!id) return toast("Paste a valid YouTube link", "bad");
      const { error } = await sb.from("videos").upsert({
        youtube_id: id, title: $("#avTitle", m).value.trim() || info?.title || "Video", thumbnail: ytThumb(id),
        lang: $("#avLang", m).value, category: $("#avCat", m).value, featured: $("#avFeat", m).checked, source: "manual", visible: true, published_at: new Date().toISOString(),
      }, { onConflict: "youtube_id" });
      if (error) return toast(error.message, "bad");
      m.close(); toast("Video added — it's on the website now ✓", "ok"); after && after();
    };
  }

  /* ---------- Upload to YouTube (Google OAuth in the browser) ---------- */
  let gisLoaded = null;
  const loadGIS = () => gisLoaded || (gisLoaded = new Promise((res, rej) => {
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.onload = res; s.onerror = () => rej(new Error("Couldn't load Google sign-in")); document.head.append(s);
  }));
  const YT_UPLOAD = "https://www.googleapis.com/auth/youtube.upload", YT_FULL = "https://www.googleapis.com/auth/youtube";
  const gTokens = (() => { try { return JSON.parse(sessionStorage.getItem("kv-gtok") || "{}"); } catch { return {}; } })(); // scope → { access_token, exp }
  const saveTokens = () => { try { sessionStorage.setItem("kv-gtok", JSON.stringify(gTokens)); } catch {} };
  const hasToken = (scope = YT_FULL) => { const c = gTokens[scope] || gTokens[YT_FULL]; return !!(c && c.exp > Date.now() + 60000); };
  const dropTokens = () => { for (const k in gTokens) delete gTokens[k]; saveTokens(); };
  async function googleToken(clientId, scope = YT_UPLOAD) {
    const c = gTokens[scope] || gTokens[YT_FULL];
    if (c && c.exp > Date.now() + 60000) return c.access_token;
    await loadGIS();
    return new Promise((res, rej) => {
      const tc = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope,
        callback: (r) => { if (r.error) return rej(new Error(r.error_description || r.error)); gTokens[scope] = { access_token: r.access_token, exp: Date.now() + r.expires_in * 1000 }; saveTokens(); sessionStorage.setItem("kv-gok", "1"); res(r.access_token); },
        error_callback: (e) => rej(new Error(e.message || e.type || "Google sign-in cancelled")),
      });
      tc.requestAccessToken({ prompt: sessionStorage.getItem("kv-gok") ? "" : "consent" });
    });
  }
  function uploadDialog({ title = "", description = "", onDone } = {}) {
    const clientId = SETTINGS.youtube?.google_client_id;
    if (!clientId) {
      modal("Upload to YouTube — setup needed", `<div class="note">To upload videos straight from Studio, YouTube needs a <b>Google OAuth Client ID</b> (free). It takes about 10 minutes, one time only.</div>
        <p>Go to <b>Settings → YouTube</b> and paste your <b>Google OAuth Client ID</b>. The step-by-step guide is right there.</p>
        <p class="muted small">Until then you can upload on youtube.com / YouTube Studio as usual — new channel videos are imported automatically, or use “Add video by link”.</p>`,
      { footer: `<button class="btn" data-x>Close</button><a class="btn primary" href="#/settings" data-x>Open Settings</a>` });
      return;
    }
    const m = modal("Upload video to YouTube", `
      <div class="note info">You'll be asked to sign in with the Google account that owns the <b>Kavora News YouTube channel</b>.</div>
      <label>Video file<input type="file" id="upFile" accept="video/*"></label>
      <label>Title<input type="text" id="upTitle" maxlength="100" value="${esc(title ? (title.length > 84 ? title.slice(0, 84) : title) + " | Kavora News" : "")}" placeholder="සිරස්තලය | Kavora News"></label>
      <label>Description<textarea id="upDesc" rows="6" maxlength="5000">${esc(description ? "📰 " + description + "\n\n" : "")}━━━━━━━━━━━━━━━━━━
🌐 සම්පූර්ණ පුවත / Full story: ${CFG.site}
🔔 Subscribe: https://www.youtube.com/@kavoranewstv?sub_confirmation=1
📧 පුවතක් තිබේද? kavoranewslkofficial@gmail.com

#KavoraNews #SriLankaNews #SinhalaNews</textarea></label>
      <div class="grid2">
        <label>Privacy<select id="upPriv"><option value="public">Public</option><option value="unlisted">Unlisted</option><option value="private">Private</option></select></label>
        <label>Tags (comma separated)<input type="text" id="upTags" value="Kavora News, කවෝරා පුවත්, Sri Lanka news, Sinhala news, ශ්‍රී ලංකා පුවත්, සිංහල පුවත්, lanka news, news sinhala, අද පුවත්"></label>
      </div>
      <label class="check"><input type="checkbox" id="upSite" checked> Also show this video on the website</label>
      <div id="upProg" hidden><div class="progress"><i></i></div><span class="small muted" id="upTxt"></span></div>`,
    { footer: `<button class="btn" data-x id="upCancel">Cancel</button><button class="btn yt" id="upGo">⬆ Upload</button>` });
    $("#upGo", m).onclick = async () => {
      const f = $("#upFile", m).files[0], t = $("#upTitle", m).value.trim();
      if (!f) return toast("Choose a video file", "bad");
      if (!t) return toast("Write a title", "bad");
      let token;
      try { token = await googleToken(clientId); } catch (e) { return toast(e.message, "bad"); }
      m.dataset.busy = "1"; $("#upGo", m).disabled = true; $("#upCancel", m).disabled = true; $("#upProg", m).hidden = false;
      const txt = $("#upTxt", m), bar = $(".progress i", m);
      try {
        txt.textContent = "Starting upload…";
        const meta = {
          snippet: { title: t, description: $("#upDesc", m).value, tags: $("#upTags", m).value.split(",").map((x) => x.trim()).filter(Boolean), categoryId: "25", defaultLanguage: SETTINGS.youtube?.default_lang || "si" },
          status: { privacyStatus: $("#upPriv", m).value, selfDeclaredMadeForKids: false, embeddable: true },
        };
        const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": f.type || "video/*", "X-Upload-Content-Length": String(f.size) },
          body: JSON.stringify(meta),
        });
        if (!init.ok) { const j = await init.json().catch(() => ({})); throw new Error(j.error?.message || `YouTube error ${init.status}`); }
        const loc = init.headers.get("Location");
        if (!loc) throw new Error("YouTube did not return an upload URL");
        const video = await new Promise((res, rej) => {
          const x = new XMLHttpRequest();
          x.open("PUT", loc); x.setRequestHeader("Authorization", `Bearer ${token}`); x.setRequestHeader("Content-Type", f.type || "video/*");
          const t0 = Date.now();
          x.upload.onprogress = (e) => {
            if (!e.lengthComputable) return;
            const p = e.loaded / e.total, sp = e.loaded / ((Date.now() - t0) / 1000);
            bar.style.width = `${(p * 100).toFixed(1)}%`;
            txt.textContent = `${(p * 100).toFixed(0)}% · ${(e.loaded / 1048576).toFixed(1)} / ${(e.total / 1048576).toFixed(1)} MB · ${sp > 0 ? Math.ceil((e.total - e.loaded) / sp / 60) : "?"} min left`;
          };
          x.onload = () => (x.status >= 200 && x.status < 300 ? res(JSON.parse(x.responseText)) : rej(new Error(`Upload failed (${x.status}): ${x.responseText.slice(0, 200)}`)));
          x.onerror = () => rej(new Error("Network error during upload"));
          x.send(f);
        });
        txt.textContent = "✓ Uploaded! YouTube is now processing the video.";
        if ($("#upSite", m).checked) {
          await sb.from("videos").upsert({ youtube_id: video.id, title: t, description: meta.snippet.description, thumbnail: ytThumb(video.id), lang: SETTINGS.youtube?.default_lang || "si", source: "upload", visible: meta.status.privacyStatus !== "private", published_at: new Date().toISOString() }, { onConflict: "youtube_id" });
        }
        delete m.dataset.busy; m.close();
        const st = video.status?.uploadStatus, priv = video.status?.privacyStatus;
        modal("Uploaded to YouTube ✓", `<p><b>${esc(t)}</b></p><p>Video ID: <code>${esc(video.id)}</code> · <a href="https://youtu.be/${esc(video.id)}" target="_blank">Open on YouTube ↗</a></p>
          <p class="muted small">Status: ${esc(st || "uploaded")} · ${esc(priv || "")}. HD versions can take a few minutes to process.</p>
          ${priv === "private" && meta.status.privacyStatus !== "private" ? `<div class="note">YouTube set this video to <b>private</b> — this happens until your Google Cloud app passes Google's audit. You can make it public in YouTube Studio.</div>` : ""}`,
        { footer: `<button class="btn primary" data-x>Done</button>` });
        onDone && onDone(video.id);
      } catch (e) {
        delete m.dataset.busy; $("#upGo", m).disabled = false; $("#upCancel", m).disabled = false;
        txt.textContent = "✖ " + e.message; toast(e.message, "bad");
        if (/auth|token|credential/i.test(e.message)) dropTokens();
      }
    };
  }

  /* =====================================================
     MEDIA
     ===================================================== */
  async function Media() {
    view().innerHTML = `
      <div class="toolbar"><button class="btn primary" id="mUp">⬆ Upload images</button><input type="file" id="mFile" accept="image/*" multiple hidden>
        <span class="muted small">Images are auto-resized to max 1600px (WebP). Click “Copy” to use an image anywhere.</span></div>
      <div id="mList" class="mgrid"></div>`;
    $("#mUp").onclick = () => $("#mFile").click();
    $("#mFile").onchange = async (e) => {
      const files = [...e.target.files]; e.target.value = "";
      for (const f of files) { try { await uploadImage(f); } catch (err) { toast(`${f.name}: ${err.message}`, "bad"); } }
      toast(`${files.length} image(s) uploaded ✓`, "ok"); loadMedia();
    };
    loadMedia();
  }
  async function loadMedia() {
    const { data, error } = await sb.storage.from(CFG.bucket).list("uploads", { limit: 200, sortBy: { column: "created_at", order: "desc" } });
    const el = $("#mList"); if (!el) return;
    if (error) { el.innerHTML = esc(error.message); return; }
    const files = (data || []).filter((f) => f.id);
    if (!files.length) { el.innerHTML = `<div class="card empty" style="grid-column:1/-1"><b>🖼</b>No images uploaded yet</div>`; return; }
    el.innerHTML = files.map((f) => {
      const url = sb.storage.from(CFG.bucket).getPublicUrl(`uploads/${f.name}`).data.publicUrl;
      return `<div class="mitem" data-name="${esc(f.name)}" data-url="${esc(url)}"><a href="${esc(url)}" target="_blank"><img src="${esc(url)}" alt="" loading="lazy"></a>
        <small>${esc(f.name)} · ${Math.round((f.metadata?.size || 0) / 1024)} KB</small>
        <div><button class="btn sm" data-copy style="flex:1">Copy URL</button>${ME.role !== "writer" ? `<button class="btn sm danger" data-del>🗑</button>` : ""}</div></div>`;
    }).join("");
    $$("[data-copy]", el).forEach((b) => b.onclick = async () => { await navigator.clipboard.writeText(b.closest(".mitem").dataset.url); toast("URL copied ✓", "ok"); });
    $$("[data-del]", el).forEach((b) => b.onclick = async () => {
      const it = b.closest(".mitem");
      if (!(await confirmBox("Delete image?", "Articles using this image will show no picture."))) return;
      const { error } = await sb.storage.from(CFG.bucket).remove([`uploads/${it.dataset.name}`]);
      error ? toast(error.message, "bad") : (it.remove(), toast("Deleted", "ok"));
    });
  }

  /* ---------- One-click YouTube channel setup (branding via YouTube Data API) ---------- */
  const YT_KIT = {
    channelId: "UCY3ryRcnur5o3bZSLpEIcsQ",
    banner: "/assets/img/brand/youtube/kavora-youtube-banner-2560x1440.jpg",
    watermark: "/assets/img/brand/youtube/kavora-youtube-watermark-150.png",
    profile: "/assets/img/brand/youtube/kavora-youtube-profile-800.png",
    description: `📰 Kavora News — ශ්‍රී ලංකාවේ නවතම පුවත් සිංහලෙන් සහ English වලින්.

දේශීය පුවත්, ලෝක පුවත්, දේශපාලන, ව්‍යාපාර, ක්‍රීඩා, තාක්ෂණ සහ විනෝදාස්වාද පුවත් — නිවැරදිව, ඉක්මනින්, සරලව. පුවත් වීඩියෝ, විශේෂ වාර්තා සහ කෙටි පුවත් (Shorts) දිනපතා ඔබ වෙත.

🔔 Subscribe කරලා 🔔 Bell icon එක ඔබන්න — අලුත්ම පුවත් මුලින්ම ඔබට!

Kavora News is an independent Sri Lankan news channel bringing you the latest local and world news, politics, business, sports and technology — in Sinhala and English. Accurate. Fast. Simple.

🌐 Website: https://kavoranewslk.github.io
📧 පුවතක් තිබේද? / Got a story? kavoranewslkofficial@gmail.com

#KavoraNews #SriLankaNews #SinhalaNews #LankaNews`,
    keywords: `"Kavora News" "කවෝරා පුවත්" "Sri Lanka news" "Sinhala news" "ශ්‍රී ලංකා පුවත්" "සිංහල පුවත්" "lanka news" "news sinhala" "breaking news sri lanka" "අද පුවත්" "ප්‍රවෘත්ති" "sri lanka today" "කවෝරා"`,
    playlists: [
      ["📰 දිනපතා පුවත් | Daily News", "දිනපතා ශ්‍රී ලංකාවේ වැදගත්ම පුවත්. Sri Lanka's most important news, every day."],
      ["⚡ උණුසුම් පුවත් | Breaking News", "මේ මොහොතේ සිදුවන ප්‍රධාන සිදුවීම්. Breaking news as it happens."],
      ["🌍 ලෝක පුවත් | World News", "ලොව වටා සිදුවන දේ සිංහලෙන්. World news in Sinhala."],
      ["🏏 ක්‍රීඩා | Sports", "ක්‍රිකට් සහ අනෙකුත් ක්‍රීඩා පුවත්. Cricket and sports news."],
      ["💻 තාක්ෂණ | Tech", "අලුත්ම තාක්ෂණ පුවත් සහ tips. The latest tech news and tips."],
      ["🎙️ විශේෂ වාර්තා | Special Reports", "ගැඹුරින් විග්‍රහ කරන විශේෂ වාර්තා. In-depth special reports."],
    ],
  };
  async function ytApi(token, path, { method = "GET", body, upload = false, headers = {} } = {}) {
    const r = await fetch(`https://www.googleapis.com/${upload ? "upload/" : ""}youtube/v3/${path}`, {
      method, body, headers: { Authorization: `Bearer ${token}`, ...(body && typeof body === "string" ? { "Content-Type": "application/json" } : {}), ...headers },
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const reason = j.error?.errors?.[0]?.reason || "";
      const msg = j.error?.message || `HTTP ${r.status}`;
      const err = new Error(reason === "accessNotConfigured" || /has not been used|is disabled/i.test(msg) ? "API_DISABLED" : msg.replace(/<[^>]+>/g, ""));
      err.raw = msg; err.status = r.status; err.reason = reason;
      if (r.status === 401) dropTokens();
      throw err;
    }
    return j;
  }
  function ytSetupDialog() {
    const clientId = SETTINGS.youtube?.google_client_id;
    if (!clientId) return toast("Paste your Google OAuth Client ID below and Save first", "bad");
    const m = modal("⚡ Auto-setup YouTube channel", `
      <div class="note info">Studio will set up <b>@kavoranewstv</b> automatically using the YouTube API. Sign in with the Google account that owns the channel and click <b>Allow</b>.</div>
      <label class="check"><input type="checkbox" id="ys1" checked> Banner image (2560×1440)</label>
      <label class="check"><input type="checkbox" id="ys2" checked> Channel description, keywords, country (Sri Lanka), language (Sinhala)</label>
      <label class="check"><input type="checkbox" id="ys3" checked> Video watermark (subscribe logo on every video)</label>
      <label class="check"><input type="checkbox" id="ys4" checked> 6 playlists (Daily News, Breaking, World, Sports, Tech, Special Reports)</label>
      <ol id="ysLog" class="small" style="padding-left:18px;margin:12px 0 0;line-height:1.8"></ol>`,
    { footer: `<button class="btn" data-x id="ysCancel">Close</button><button class="btn yt" id="ysGo">⚡ Start setup</button>` });
    const log = (t, cls = "") => { const li = document.createElement("li"); li.innerHTML = t; if (cls) li.style.color = cls; $("#ysLog", m).append(li); return li; };
    $("#ysGo", m).onclick = async () => {
      let token;
      try { token = await googleToken(clientId, YT_FULL); } catch (e) { return toast(e.message, "bad"); }
      m.dataset.busy = "1"; $("#ysGo", m).disabled = true; $("#ysCancel", m).disabled = true; $("#ysLog", m).innerHTML = "";
      const ok = (li, t) => { li.innerHTML = "✅ " + t; li.style.color = "var(--ok)"; };
      const bad = (li, t) => { li.innerHTML = "❌ " + t; li.style.color = "var(--red)"; };
      let ch, li;
      try {
        li = log("⏳ Checking channel…");
        const r = await ytApi(token, "channels?part=id,snippet,brandingSettings&mine=true");
        ch = r.items?.[0];
        if (!ch) throw new Error("This Google account has no YouTube channel. Sign in with the channel's account.");
        if (ch.id !== YT_KIT.channelId && !confirm(`You signed in to “${ch.snippet.title}” (${ch.id}), not @kavoranewstv. Continue with this channel?`)) throw new Error("Cancelled — sign in with the @kavoranewstv account.");
        ok(li, `Channel: <b>${esc(ch.snippet.title)}</b>`);

        let bannerUrl = null;
        if ($("#ys1", m).checked) {
          li = log("⏳ Uploading banner…");
          try {
            const img = await fetch(YT_KIT.banner).then((x) => x.blob());
            const b = await ytApi(token, "channelBanners/insert?uploadType=media", { method: "POST", upload: true, body: img, headers: { "Content-Type": img.type || "image/jpeg" } });
            bannerUrl = b.url; ok(li, "Banner uploaded");
          } catch (e) { if (e.message === "API_DISABLED") throw e; bad(li, "Banner: " + esc(e.message)); }
        }
        if ($("#ys2", m).checked || bannerUrl) {
          li = log("⏳ Updating description & settings…");
          try {
            const bs = ch.brandingSettings || {};
            const channel = { ...(bs.channel || {}) };
            if ($("#ys2", m).checked) Object.assign(channel, { description: YT_KIT.description, keywords: YT_KIT.keywords, country: "LK", defaultLanguage: "si" });
            const body = { id: ch.id, brandingSettings: { channel, image: { ...(bs.image || {}), ...(bannerUrl ? { bannerExternalUrl: bannerUrl } : {}) } } };
            if (!Object.keys(body.brandingSettings.image).length) delete body.brandingSettings.image;
            await ytApi(token, "channels?part=brandingSettings", { method: "PUT", body: JSON.stringify(body) });
            ok(li, ($("#ys2", m).checked ? "Description, keywords, country &amp; language saved" : "") + (bannerUrl ? ($("#ys2", m).checked ? " + banner applied" : "Banner applied") : ""));
          } catch (e) { if (e.message === "API_DISABLED") throw e; bad(li, "Settings: " + esc(e.message)); }
        }
        if ($("#ys3", m).checked) {
          li = log("⏳ Setting video watermark…");
          try {
            const img = await fetch(YT_KIT.watermark).then((x) => x.blob());
            const meta = { timing: { type: "offsetFromStart", offsetMs: 0, durationMs: 0 }, position: { type: "corner", cornerPosition: "bottomRight" } };
            // YouTube expects multipart/related; build it by hand
            const boundary = "kavora" + Math.random().toString(36).slice(2);
            const pre = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: image/png\r\n\r\n`;
            const body = new Blob([pre, img, `\r\n--${boundary}--`]);
            await ytApi(token, `watermarks/set?channelId=${ch.id}&uploadType=multipart`, { method: "POST", upload: true, body, headers: { "Content-Type": `multipart/related; boundary=${boundary}` } });
            ok(li, "Watermark set");
          } catch (e) { if (e.message === "API_DISABLED") throw e; bad(li, "Watermark: " + esc(e.message) + " — set it manually in YouTube Studio → Customization → Branding"); }
        }
        if ($("#ys4", m).checked) {
          li = log("⏳ Creating playlists…");
          try {
            const have = new Set(((await ytApi(token, "playlists?part=snippet&mine=true&maxResults=50")).items || []).map((x) => x.snippet.title));
            let n = 0;
            for (const [title, description] of YT_KIT.playlists) {
              if (have.has(title)) continue;
              await ytApi(token, "playlists?part=snippet,status", { method: "POST", body: JSON.stringify({ snippet: { title, description, defaultLanguage: "si" }, status: { privacyStatus: "public" } }) });
              n++; li.innerHTML = `⏳ Creating playlists… ${n}`;
            }
            ok(li, n ? `${n} playlist(s) created` : "Playlists already exist");
          } catch (e) { if (e.message === "API_DISABLED") throw e; bad(li, "Playlists: " + esc(e.message)); }
        }
        log(`<b>Almost done!</b> YouTube doesn't allow these through the API — do them in <a href="https://studio.youtube.com/channel/${esc(ch.id)}/editing/images" target="_blank">YouTube Studio → Customization</a> (2 min):`);
        log(`🖼 <b>Profile picture</b> → Branding → Picture → <a href="${YT_KIT.profile}" download>download kavora-youtube-profile-800.png</a>`);
        log(`🔗 <b>Links</b> → Basic info → Links → Website: <code>${CFG.site}</code> · Contact email: <code>kavoranewslkofficial@gmail.com</code>`);
        log(`⚙ <b>Upload defaults</b> → see <a href="https://github.com/kavoranewslk/kavoranewslk.github.io/blob/main/assets/img/brand/youtube/README.md" target="_blank">kit README</a>`);
        toast("YouTube channel set up ✓", "ok"); window.dispatchEvent(new Event("kv-channel-changed"));
      } catch (e) {
        if (e.message === "API_DISABLED") {
          log(`❌ <b>YouTube Data API v3 is not enabled</b> in your Google Cloud project. <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com?project=kavoranewslk" target="_blank">Open it → click ENABLE</a>, wait 2 minutes, then try again.`, "var(--red)");
        } else log("❌ " + esc(e.message), "var(--red)");
      } finally {
        delete m.dataset.busy; $("#ysGo", m).disabled = false; $("#ysGo", m).textContent = "↻ Run again"; $("#ysCancel", m).disabled = false;
      }
    };
  }

  /* =====================================================
     SETTINGS
     ===================================================== */
  async function Settings() {
    await loadSettings();
    const so = SETTINGS.social || {}, yt = SETTINGS.youtube || {}, site = SETTINGS.site || {};
    const canEdit = ME.role !== "writer";
    const origin = location.origin;
    view().innerHTML = `
      ${canEdit ? "" : `<div class="note">Only editors and admins can change site settings.</div>`}
      <div class="cols">
        <div>
          ${canEdit ? `<div class="card" style="border:2px solid #ff0033"><h3>⚡ Auto-setup YouTube channel</h3>
            <p class="muted small" style="margin:-6px 0 12px">One click: banner, description, keywords, watermark and playlists for <b>@kavoranewstv</b>. Needs the Google OAuth Client ID below.</p>
            <div class="row"><a class="btn yt" href="#/channel">◉ Open YouTube channel manager</a><button class="btn" id="sYtSetup" ${yt.google_client_id ? "" : "disabled"}>⚡ Quick auto-setup</button></div></div>` : ""}
          <div class="card"><h3>YouTube channel <span class="pill yt">▶ auto-import</span></h3>
            <p class="muted small" style="margin-top:-6px">New videos on your channel appear on the website automatically (every 30 minutes). No API key needed.</p>
            <label>Channel link, @handle or channel ID
              <div class="row"><input class="grow" type="text" id="sCh" value="${esc(yt.channel || yt.channel_id || "")}" placeholder="@kavoranews  or  https://www.youtube.com/@kavoranews"><button class="btn dark" id="sFind">Connect</button></div>
              <span class="hint" id="sChId">${yt.channel_id ? `✓ Connected: <code>${esc(yt.channel_id)}</code>` : "Not connected"}</span></label>
            <div class="grid2">
              <label>Default video language<select id="sYLang"><option value="si">සිංහල</option><option value="en">English</option></select></label>
              <label style="align-self:end"><span class="check"><input type="checkbox" id="sAuto" ${yt.auto_sync === false ? "" : "checked"}> Auto-import new videos</span></label>
            </div>
            <hr style="border:0;border-top:1px solid var(--line);margin:8px 0 14px">
            <h3 style="margin-bottom:6px">Upload from Studio <span class="pill">optional</span></h3>
            <label>Google OAuth Client ID<input type="text" id="sGid" value="${esc(yt.google_client_id || "")}" placeholder="1234567890-abc...apps.googleusercontent.com" spellcheck="false"></label>
            <details><summary style="cursor:pointer;font-weight:700;color:var(--red)">How do I get a Client ID? (step by step)</summary>
              <ol class="small" style="padding-left:18px;line-height:1.7">
                <li>Open <a href="https://console.cloud.google.com/projectcreate" target="_blank">console.cloud.google.com</a> with the Google account that owns your YouTube channel → create a project named <b>Kavora Studio</b>.</li>
                <li><a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank">APIs &amp; Services → Library → <b>YouTube Data API v3</b></a> → <b>Enable</b>.</li>
                <li><a href="https://console.cloud.google.com/auth/branding" target="_blank">Google Auth Platform → Branding</a> (OAuth consent screen): App name <b>Kavora Studio</b>, your email → Audience: <b>External</b> → Save.</li>
                <li>Audience → <b>Test users</b> → add <code>${esc(ME.email)}</code> (and the channel's Google account).</li>
                <li><a href="https://console.cloud.google.com/auth/clients" target="_blank">Clients → Create client</a> → type <b>Web application</b>.<br>
                  Authorized JavaScript origins: <code>${esc(CFG.site)}</code>${origin !== CFG.site ? ` and <code>${esc(origin)}</code>` : ""}<br>No redirect URI needed.</li>
                <li>Copy the <b>Client ID</b> (ends with <code>.apps.googleusercontent.com</code>) → paste above → Save.</li>
              </ol>
              <div class="note">While the app is in “Testing” mode, uploaded videos may be locked as <b>private</b>. To upload public videos directly, submit the app for Google's verification/audit (YouTube API Services audit). You can always change privacy in YouTube Studio.</div>
            </details>
          </div>
        </div>
        <div>
          <div class="card"><h3>Social links</h3>
            <p class="muted small" style="margin-top:-6px">Shown in the website header/footer. Leave empty to hide.</p>
            ${["facebook", "youtube", "whatsapp", "tiktok", "x", "telegram"].map((k) => `<label>${k[0].toUpperCase() + k.slice(1)}<input type="url" data-soc="${k}" value="${esc(so[k] || "")}" placeholder="https://"></label>`).join("")}
            <label>Contact email<input type="email" id="sEmail" value="${esc(site.email || "")}"></label>
          </div>
          <div class="card"><h3>My account</h3>
            <label>Display name (default author)<input type="text" id="sName" value="${esc(ME.display_name || "")}"></label>
            <button class="btn" id="sSaveMe">Save name</button>
            <hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
            <label>New password<input type="password" id="sPw" minlength="8" autocomplete="new-password" placeholder="min 8 characters"></label>
            <button class="btn" id="sSavePw">Change password</button>
          </div>
        </div>
      </div>
      ${canEdit ? `<div style="position:sticky;bottom:0;padding:14px 0;background:linear-gradient(transparent,var(--bg) 30%)"><button class="btn primary" id="sSave">💾 Save settings</button></div>` : ""}`;
    $("#sYLang").value = yt.default_lang || "si";
    if (!canEdit) $$("#view .cols input:not(#sName):not(#sPw), #view select, #sFind").forEach((x) => (x.disabled = true));

    if ($("#sYtSetup")) $("#sYtSetup").onclick = () => ytSetupDialog();
    $("#sFind").onclick = async () => {
      const v = $("#sCh").value.trim(); if (!v) return;
      $("#sChId").innerHTML = `<span class="spin sm"></span> Looking up…`;
      const r = await fn("resolve_channel", { input: v });
      $("#sChId").innerHTML = r.ok ? `✓ Connected: <code>${esc(r.channel_id)}</code>` : `<span class="err">${esc(r.error)}</span>`;
      if (r.ok) {
        await loadSettings(); toast("Channel connected ✓ importing videos…", "ok");
        const s = await fn("youtube_sync"); if (s.ok) toast(`Imported ${s.added} video(s)`, "ok");
      }
    };
    if ($("#sSave")) $("#sSave").onclick = async () => {
      const social = Object.fromEntries($$("[data-soc]").map((i) => [i.dataset.soc, i.value.trim()]));
      await loadSettings();
      const ytv = { ...(SETTINGS.youtube || {}), default_lang: $("#sYLang").value, auto_sync: $("#sAuto").checked, google_client_id: $("#sGid").value.trim() };
      const now = new Date().toISOString();
      const { error } = await sb.from("settings").upsert([
        { key: "social", value: social, updated_at: now },
        { key: "youtube", value: ytv, updated_at: now },
        { key: "site", value: { ...(SETTINGS.site || {}), email: $("#sEmail").value.trim() }, updated_at: now },
      ]);
      if (error) return toast(error.message, "bad");
      await loadSettings(); toast("Settings saved ✓", "ok");
    };
    $("#sSaveMe").onclick = async () => {
      const name = $("#sName").value.trim(); if (!name) return;
      const { error } = await sb.from("profiles").update({ display_name: name }).eq("id", ME.id);
      if (error) return toast(error.message, "bad");
      ME.display_name = name; toast("Saved ✓", "ok");
    };
    $("#sSavePw").onclick = async () => {
      const pw = $("#sPw").value; if (pw.length < 8) return toast("Password must be at least 8 characters", "bad");
      const { error } = await sb.auth.updateUser({ password: pw });
      error ? toast(error.message, "bad") : (toast("Password changed ✓", "ok"), ($("#sPw").value = ""));
    };
  }

  /* =====================================================
     TEAM (admin)
     ===================================================== */
  async function Team() {
    if (ME.role !== "admin") { view().innerHTML = `<div class="card">Admins only.</div>`; return; }
    const r = await fn("list_users");
    if (!r.ok) { view().innerHTML = `<div class="card">${esc(r.error)}</div>`; return; }
    view().innerHTML = `
      <div class="cols">
        <div class="card"><h3>Team members</h3>
          <table class="tbl"><thead><tr><th>Name</th><th>Role</th><th></th></tr></thead><tbody>
          ${r.users.map((u) => `<tr data-id="${u.id}"><td><b>${esc(u.display_name || "")}</b><div class="small muted">${esc(u.email)}</div></td>
            <td>${u.id === ME.id ? `<span class="pill lang">${u.role}</span> (you)` : `<select data-role style="width:auto">${["admin", "editor", "writer"].map((x) => `<option ${x === u.role ? "selected" : ""}>${x}</option>`).join("")}</select>`}</td>
            <td class="acts">${u.id === ME.id ? "" : `<button class="btn sm danger" data-del>Remove</button>`}</td></tr>`).join("")}
          </tbody></table>
          <p class="small muted"><b>admin</b> – everything incl. team · <b>editor</b> – all articles, delete, settings · <b>writer</b> – write &amp; publish articles</p>
        </div>
        <div class="card"><h3>Add a member</h3>
          <label>Name<input type="text" id="tName"></label>
          <label>Email<input type="email" id="tEmail"></label>
          <label>Temporary password<input type="text" id="tPw" value="Kv-${Math.random().toString(36).slice(2, 10)}"></label>
          <label>Role<select id="tRole"><option>writer</option><option>editor</option><option>admin</option></select></label>
          <button class="btn primary" id="tAdd">Add member</button>
          <p class="small muted">Share the email + password with them; they can change it in Settings → My account.</p>
        </div>
      </div>`;
    $$("[data-role]").forEach((s) => s.onchange = async () => {
      const x = await fn("set_role", { id: s.closest("tr").dataset.id, role: s.value });
      x.ok ? toast("Role updated ✓", "ok") : toast(x.error, "bad");
    });
    $$("[data-del]").forEach((b) => b.onclick = async () => {
      if (!(await confirmBox("Remove member?", "They will no longer be able to sign in. Their articles stay.", "Remove"))) return;
      const x = await fn("delete_user", { id: b.closest("tr").dataset.id });
      x.ok ? (toast("Removed", "ok"), Team()) : toast(x.error, "bad");
    });
    $("#tAdd").onclick = async () => {
      const x = await fn("create_user", { email: $("#tEmail").value.trim(), password: $("#tPw").value, role: $("#tRole").value, display_name: $("#tName").value.trim() });
      x.ok ? (toast("Member added ✓", "ok"), Team()) : toast(x.error, "bad");
    };
  }

  /* ---------- shared API for studio/channel.js ---------- */
  window.KV = {
    imgUrl, articleUrl, sb, CFG, CATS, $, $$, esc, toast, modal, confirmBox, view, fmt, ago, toSL, fromSL, debounce, ytThumb, fn, loadSettings, uploadImage,
    get SETTINGS() { return SETTINGS; }, get ME() { return ME; },
    googleToken, hasToken, dropTokens, ytApi, YT_FULL, YT_KIT, ytSetupDialog, uploadDialog,
  };

  /* ---------- boot ---------- */
  (async () => {
    const h = location.hash;
    if (/type=recovery/.test(h)) { recovering = true; return; } // onAuthStateChange → PASSWORD_RECOVERY
    if (/error_description=/.test(h)) {
      showLogin(); $("#loginErr").textContent = decodeURIComponent((h.match(/error_description=([^&]+)/) || [])[1] || "").replace(/\+/g, " ");
      history.replaceState(null, "", location.pathname); return;
    }
    await start();
  })();
})();
