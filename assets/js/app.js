/* ==========================================================
   Kavora News — front-end
   ========================================================== */
(() => {
  "use strict";

  /* ---------- 1. Site settings (edit these) ---------- */
  const SITE = {
    name: "Kavora News",
    url: "https://kavoranewslk.github.io",
    email: "kavoranewslk@gmail.com",       // ← ඔබගේ email එක දාන්න
    social: {                              // ← links දාන්න; හිස් ඒවා පෙන්වන්නේ නැහැ
      facebook: "",
      youtube: "",
      whatsapp: "",
      tiktok: "",
      x: "",
      telegram: "",
    },
  };
  // Menu එකේ පෙන්වන අංශ (පුවත් නැති අංශත් පෙන්වයි)
  const CATS = ["local", "world", "business", "sports", "tech"];
  const BASE = "/";

  /* ---------- 2. Translations ---------- */
  const T = {
    si: {
      tagline: "ශ්‍රී ලංකාවේ නවතම පුවත් එකම තැනකින්",
      home: "මුල් පිටුව", local: "දේශීය", world: "ලෝක", business: "ව්‍යාපාර", sports: "ක්‍රීඩා", tech: "තාක්ෂණ",
      entertainment: "විනෝදාස්වාද", health: "සෞඛ්‍ය", politics: "දේශපාලන",
      breaking: "නවතම", latest: "නවතම පුවත්", more: "තවත් →", loadMore: "තවත් පුවත් පෙන්වන්න",
      search: "පුවත් සොයන්න…", sectionsW: "අංශ", allNews: "සියලු පුවත්", popular: "අද විශේෂ",
      results: "සෙවුම් ප්‍රතිඵල", noResults: "කිසිදු පුවතක් හමු නොවීය", tryOther: "වෙනත් වචනයක් භාවිතා කර බලන්න.",
      noneYet: "මෙම අංශයේ තවම පුවත් නැත", noneLang: "සිංහල පුවත් ඉක්මනින්ම බලාපොරොත්තු වන්න!", seeOther: "English පුවත් බලන්න →",
      follow: "අප හා එක්වන්න", followText: "නවතම පුවත් ඔබේ දුරකථනයටම ලබා ගැනීමට අපව follow කරන්න.",
      about: "අප ගැන", contact: "සම්බන්ධ වන්න", privacy: "රහස්‍යතා ප්‍රතිපත්තිය", sections: "අංශ", info: "තොරතුරු",
      footAbout: "Kavora News යනු ශ්‍රී ලංකාවේ පාඨකයින් වෙනුවෙන් නිවැරදි, ස්වාධීන පුවත් සහ විශේෂාංග සිංහලෙන් සහ ඉංග්‍රීසියෙන් ඉදිරිපත් කරන පුවත් වෙබ් අඩවියකි.",
      sendNews: "ඔබ ළඟ පුවතක් තිබේද? අපට එවන්න", rights: "සියලු හිමිකම් ඇවිරිණි.",
      minRead: (n) => `මිනිත්තු ${n} කියවීම`, newStories: "↻ නව පුවත් ඇත",
      now: "මේ දැන්", m: (n) => `මිනිත්තු ${n}කට පෙර`, h: (n) => `පැය ${n}කට පෙර`, d: (n) => `දින ${n}කට පෙර`,
      copied: "Link එක copy කළා ✓", related: "තවත් කියවන්න", rss: "RSS",
      count: (n) => `පුවත් ${n}ක්`, toTop: "ඉහළට", lightMode: "Light mode", darkMode: "Dark mode",
      offline: "අන්තර්ජාල සම්බන්ධතාවය නැත — පසුව නැවත උත්සාහ කරන්න.", by: "ලියූවේ",
    },
    en: {
      tagline: "Sri Lanka's latest news, all in one place",
      home: "Home", local: "Local", world: "World", business: "Business", sports: "Sports", tech: "Tech",
      entertainment: "Entertainment", health: "Health", politics: "Politics",
      breaking: "Latest", latest: "Latest News", more: "More →", loadMore: "Load more stories",
      search: "Search news…", sectionsW: "Sections", allNews: "All Stories", popular: "Editor's Pick",
      results: "Search results", noResults: "No stories found", tryOther: "Try a different keyword.",
      noneYet: "No stories in this section yet", noneLang: "English stories are coming soon!", seeOther: "Read Sinhala news →",
      follow: "Follow us", followText: "Follow Kavora News to get the latest headlines on your phone.",
      about: "About", contact: "Contact", privacy: "Privacy Policy", sections: "Sections", info: "Info",
      footAbout: "Kavora News is an independent Sri Lankan news website bringing you accurate news and features in Sinhala and English.",
      sendNews: "Got a story? Send it to us", rights: "All rights reserved.",
      minRead: (n) => `${n} min read`, newStories: "↻ New stories",
      now: "just now", m: (n) => `${n} min ago`, h: (n) => `${n}h ago`, d: (n) => `${n}d ago`,
      copied: "Link copied ✓", related: "Read next", rss: "RSS",
      count: (n) => `${n} stories`, toTop: "Back to top", lightMode: "Light mode", darkMode: "Dark mode",
      offline: "You're offline — please try again later.", by: "By",
    },
  };

  /* ---------- 3. Helpers ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const params = new URLSearchParams(location.search);
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

  let lang = params.get("lang") || store.get("kn-lang") || document.documentElement.dataset.pageLang || "si";
  if (!T[lang]) lang = "si";
  const t = (k, ...a) => { const v = T[lang][k]; return typeof v === "function" ? v(...a) : v ?? k; };

  const SI_M = ["ජනවාරි", "පෙබරවාරි", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි", "ජූලි", "අගෝස්තු", "සැප්තැම්බර්", "ඔක්තෝබර්", "නොවැම්බර්", "දෙසැම්බර්"];
  const SI_D = ["ඉරිදා", "සඳුදා", "අඟහරුවාදා", "බදාදා", "බ්‍රහස්පතින්දා", "සිකුරාදා", "සෙනසුරාදා"];
  const fullDate = (d = new Date(), opts = { weekday: "long", year: "numeric", month: "long", day: "numeric" }) => {
    if (lang === "si") {  // hand-rolled: not every browser ships Sinhala locale data
      const c = new Date(d.getTime() + (330 + d.getTimezoneOffset()) * 60000); // Asia/Colombo
      let s = `${c.getFullYear()} ${SI_M[c.getMonth()]} ${c.getDate()}`;
      if (opts.weekday) s += `, ${SI_D[c.getDay()]}`;
      if (opts.hour) { const h = c.getHours(); s += ` · ${h < 12 ? "පෙ.ව." : "ප.ව."} ${((h + 11) % 12) + 1}:${String(c.getMinutes()).padStart(2, "0")}`; }
      return s;
    }
    try { return new Intl.DateTimeFormat("en-LK", { ...opts, timeZone: "Asia/Colombo" }).format(d); }
    catch { return d.toDateString(); }
  };
  const ago = (iso) => {
    if (!iso) return "";
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return t("now");
    if (s < 3600) return t("m", Math.floor(s / 60));
    if (s < 86400) return t("h", Math.floor(s / 3600));
    if (s < 7 * 86400) return t("d", Math.floor(s / 86400));
    return fullDate(new Date(iso), { year: "numeric", month: "long", day: "numeric" });
  };
  const toast = (msg) => {
    let el = $(".toast"); if (!el) { el = document.createElement("div"); el.className = "toast"; document.body.append(el); }
    el.textContent = msg; el.classList.add("show"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("show"), 2200);
  };

  /* ---------- 4. Icons ---------- */
  const I = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V22h3.4Z"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.4-1.6.5-4.8.5-4.8s0-3.2-.5-4.8ZM9.7 15V9l5.8 3-5.8 3Z"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1l-.9 1.2c-.2.2-.3.2-.6.1a8 8 0 0 1-4-3.5c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.3 5.2 4.6 1.9.8 2.7.9 3.7.7.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4l-.8-.6ZM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Z"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-1.8-2.5V9.7a5.7 5.7 0 1 0 4.9 5.7V9a7.4 7.4 0 0 0 4.3 1.4V7.3s-1.9.1-3.2-1.5Z"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z"/></svg>',
    telegram: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 4.3 18.7 19.5c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 9-8.1c.4-.3-.1-.5-.6-.2L6.5 13.3l-4.8-1.5c-1-.3-1-1 .2-1.5l18.8-7.2c.9-.3 1.6.2 1.2 1.2Z"/></svg>',
    rss: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="19" r="2.2"/><path d="M3 10.5v3a7.5 7.5 0 0 1 7.5 7.5h3A10.5 10.5 0 0 0 3 10.5Zm0-6v3A13.5 13.5 0 0 1 16.5 21h3A16.5 16.5 0 0 0 3 4.5Z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  };
  const LOGO = `<svg class="logo-mark" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#c8102e"/><path d="M19 14h8v15.5L39.5 14H49L35.5 30.5 50 50h-9.8L29.6 35.3 27 38.4V50h-8z" fill="#fff"/><circle cx="50" cy="14" r="5" fill="#f2b705"/></svg>`;

  /* ---------- 5. Theme ---------- */
  const applyTheme = (th) => {
    document.documentElement.dataset.theme = th;
    const b = $("#themeBtn"); if (b) { b.innerHTML = th === "dark" ? I.sun : I.moon; b.title = th === "dark" ? t("lightMode") : t("darkMode"); }
    const m = $('meta[name="theme-color"]'); if (m) m.content = th === "dark" ? "#0d1016" : "#c8102e";
  };

  /* ---------- 6. Data ---------- */
  let ARTS = { items: [] };
  async function loadData(bust = false) {
    const q = bust ? `?t=${Date.now()}` : `?v=${Math.floor(Date.now() / 300000)}`;
    ARTS = await fetch(`${BASE}data/articles.json${q}`).then((r) => r.ok ? r.json() : { items: [] }).catch(() => ({ items: [] }));
  }
  const all = () => (ARTS.items || []).map((a) => ({ ...a, link: BASE + a.url }));
  const pool = (l = lang) => all().filter((i) => i.lang === l).sort((a, b) => (b.published || "").localeCompare(a.published || ""));

  /* ---------- 7. Layout (header + footer) ---------- */
  const page = document.body.dataset.page || "home";
  const curCat = params.get("cat") || (page === "article" ? document.body.dataset.cat : "");

  function renderHeader() {
    const h = $("#kn-header"); if (!h) return;
    const cats = [...new Set([...CATS, ...pool().map((i) => i.category)])];
    const nav = [`<a href="${BASE}" class="${!curCat && page === "home" && !params.get("q") ? "on" : ""}">${t("home")}</a>`]
      .concat(cats.map((c) => `<a href="${BASE}?cat=${c}" class="${curCat === c ? "on" : ""}">${esc(t(c))}</a>`)).join("");
    h.innerHTML = `
      <a class="skip" href="#main">Skip to content</a>
      <div class="topbar"><div class="wrap">
        <div class="left"><span>${esc(fullDate())}</span></div>
        <div class="right">
          <div class="seg" role="group" aria-label="Language">
            <button data-lang="si" lang="si" class="${lang === "si" ? "on" : ""}">සිං</button><button data-lang="en" class="${lang === "en" ? "on" : ""}">EN</button>
          </div>
          <button class="icon-btn" id="themeBtn" aria-label="Toggle theme"></button>
        </div>
      </div></div>
      <header class="masthead"><div class="wrap">
        <a class="logo" href="${BASE}" aria-label="Kavora News home">${LOGO}
          <span class="logo-text"><b>KAVORA<span> NEWS</span></b><small>${t("tagline")}</small></span></a>
        <form class="search" role="search" action="${BASE}">
          <label class="sr-only" for="q">${t("search")}</label>
          <input id="q" name="q" type="search" placeholder="${t("search")}" value="${esc(params.get("q") || "")}" autocomplete="off">
          <button aria-label="Search">${I.search}</button>
        </form>
      </div></header>
      <nav class="nav" aria-label="Sections"><div class="wrap">${nav}</div></nav>
      <div class="ticker" hidden><div class="wrap"><span class="label">${t("breaking")}</span><div class="track"><div class="items"></div></div></div></div>`;

    $$(".seg button", h).forEach((b) => b.addEventListener("click", () => switchLang(b.dataset.lang)));
    $("#themeBtn").addEventListener("click", () => {
      const th = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      store.set("kn-theme", th); applyTheme(th);
    });
    applyTheme(document.documentElement.dataset.theme || "light");

    const navEl = $(".nav", h);
    new IntersectionObserver(([e]) => navEl.classList.toggle("stuck", !e.isIntersecting)).observe($(".masthead", h));
    const on = $(".nav a.on", h); if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
  }

  function switchLang(l) {
    lang = l; store.set("kn-lang", lang);
    const u = new URL(location.href); u.searchParams.delete("lang"); history.replaceState(null, "", u);
    render();
  }

  function socialLinks() {
    const links = Object.entries(SITE.social).filter(([, u]) => u).map(([k, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${k}">${I[k]}</a>`);
    links.push(`<a href="${BASE}feed.xml" aria-label="RSS">${I.rss}</a>`);
    if (SITE.email) links.push(`<a href="mailto:${SITE.email}" aria-label="Email">${I.mail}</a>`);
    return `<div class="social">${links.join("")}</div>`;
  }

  function renderFooter() {
    const f = $("#kn-footer"); if (!f) return;
    const latest = pool().slice(0, 5);
    f.innerHTML = `
      <footer class="footer"><div class="wrap">
        <div class="cols">
          <div><a class="logo" href="${BASE}">${LOGO}<span class="logo-text"><b>KAVORA<span> NEWS</span></b><small>kavoranewslk.github.io</small></span></a>
            <p>${t("footAbout")}</p>${socialLinks()}</div>
          <div><h4>${t("sections")}</h4><ul>${CATS.map((c) => `<li><a href="${BASE}?cat=${c}">${t(c)}</a></li>`).join("")}</ul></div>
          <div><h4>${t("info")}</h4><ul>
            <li><a href="${BASE}about.html">${t("about")}</a></li>
            <li><a href="${BASE}about.html#contact">${t("contact")}</a></li>
            <li><a href="${BASE}about.html#privacy">${t("privacy")}</a></li>
            <li><a href="${BASE}feed.xml">${t("rss")}</a></li>
            ${SITE.email ? `<li><a href="mailto:${SITE.email}">${t("sendNews")}</a></li>` : ""}</ul></div>
          <div><h4>${t("latest")}</h4><ul class="foot-latest">${latest.map((i) => `<li><a href="${esc(i.link)}">${esc(i.title)}</a></li>`).join("")}</ul></div>
        </div>
        <div class="bottom"><span>© ${new Date().getFullYear()} Kavora News. ${t("rights")}</span><span>kavoranewslk.github.io</span></div>
      </div></footer>
      <button class="to-top" aria-label="${t("toTop")}">${I.up}</button>`;
    const tt = $(".to-top", f);
    tt.addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" }));
    addEventListener("scroll", () => tt.classList.toggle("show", scrollY > 700), { passive: true });
  }

  /* ---------- 8. Card templates ---------- */
  const img = (i) => i.image ? `<img src="${esc(i.image.startsWith("http") ? i.image : BASE + i.image.replace(/^\//, ""))}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : "";
  const ph = (i) => `<div class="ph ph-${esc(i.category)}">KAVORA</div>`;
  const meta = (i, withAuthor = true) => `<div class="meta">${withAuthor ? `<span class="src">${esc(i.author)}</span><span class="sep"></span>` : ""}
      <time datetime="${esc(i.published)}" title="${esc(fullDate(new Date(i.published), { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }))}">${ago(i.published)}</time>
      ${i.read_min ? `<span class="sep"></span><span>${t("minRead", i.read_min)}</span>` : ""}</div>`;
  const badge = (i) => `<span class="badge">${esc(t(i.category))}</span>`;

  const card = (i, { cls = "", showBadge = true, summary = true } = {}) => `
    <article class="card ${cls}">
      <div class="thumb">${ph(i)}${img(i)}</div>${showBadge ? badge(i) : ""}
      <div class="card-body">
        <h3><a class="stretched" href="${esc(i.link)}">${esc(i.title)}</a></h3>
        ${summary && i.summary ? `<p>${esc(i.summary)}</p>` : ""}
        ${meta(i)}
      </div>
    </article>`;
  const heroCard = (i) => `
    <article class="card hero-main">
      <div class="thumb">${ph(i)}${img(i)}</div><div class="overlay"></div>${badge(i)}
      <div class="card-body"><h3><a class="stretched" href="${esc(i.link)}">${esc(i.title)}</a></h3>
        ${i.summary ? `<p>${esc(i.summary)}</p>` : ""}${meta(i)}</div>
    </article>`;
  const listItem = (i) => `
    <div class="list-item"><div class="lt">${ph(i)}${img(i)}</div>
      <div><h4><a class="stretched" href="${esc(i.link)}">${esc(i.title)}</a></h4>${meta(i, false)}</div></div>`;

  /* ---------- 9. Pages ---------- */
  function sidebarHTML(items) {
    const counts = {};
    items.forEach((i) => (counts[i.category] = (counts[i.category] || 0) + 1));
    return `
      ${items.length ? `<section class="widget"><h3>${t("latest")}</h3><ol class="latest-list">
        ${items.slice(0, 8).map((i) => `<li><a href="${esc(i.link)}">${esc(i.title)}</a><time datetime="${esc(i.published)}">${ago(i.published)}</time></li>`).join("")}
      </ol></section>` : ""}
      ${Object.keys(counts).length ? `<section class="widget"><h3>${t("sectionsW")}</h3><div class="chips">
        ${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([c, n]) => `<a class="chip ${curCat === c ? "on" : ""}" href="${BASE}?cat=${c}">${esc(t(c))}<span class="n">${n}</span></a>`).join("")}
      </div></section>` : ""}
      <section class="widget newsletter"><h3>${t("follow")}</h3><p>${t("followText")}</p>${socialLinks()}</section>`;
  }

  const sectionHead = (title, link) =>
    `<div class="section-head"><h2><span class="ic"></span>${esc(title)}</h2>${link ? `<a class="more" href="${link}">${t("more")}</a>` : ""}</div>`;

  const emptyLang = () => `<div class="empty"><b>📰</b><strong>${t("noneLang")}</strong><br><br>
      <button class="btn ghost" id="otherLang">${t("seeOther")}</button></div>`;
  const bindOtherLang = () => { const b = $("#otherLang"); if (b) b.addEventListener("click", () => switchLang(lang === "si" ? "en" : "si")); };

  function renderHome(main) {
    const items = pool();
    if (!items.length) { main.innerHTML = `<div class="wrap">${emptyLang()}</div>`; bindOtherLang(); return; }
    const used = new Set();
    const take = (n, pred = () => true) => {
      const out = [];
      for (const i of items) { if (out.length >= n) break; if (!used.has(i.id) && pred(i)) { used.add(i.id); out.push(i); } }
      return out;
    };
    const recent = (i) => Date.now() - new Date(i.published) < 3 * 86400e3;
    const lead = take(1, (i) => i.featured && recent(i))[0] || take(1, (i) => !!i.image)[0] || take(1)[0];
    const side = take(2);

    let html = `<div class="wrap"><div class="layout"><div>
      <section class="hero ${side.length ? "" : "solo"}">${heroCard(lead)}${side.length ? `<div class="hero-side ${side.length === 1 ? "single" : ""}">${side.map((i) => card(i, { summary: side.length === 1 })).join("")}</div>` : ""}</section>`;

    // Latest grid (next 6 stories)
    const latest = take(6);
    if (latest.length) html += `<section class="section">${sectionHead(t("latest"))}<div class="grid ${["", "one", "two", ""][latest.length] || ""}">${latest.map((i) => card(i)).join("")}</div></section>`;

    // Category blocks (only when there's enough left)
    const cats = [...new Set(items.map((i) => i.category))];
    for (const c of cats) {
      const left = items.filter((i) => !used.has(i.id) && i.category === c);
      if (left.length < 2) continue;
      const big = take(1, (i) => i.category === c && !!i.image)[0] || take(1, (i) => i.category === c)[0];
      const rest = take(4, (i) => i.category === c);
      html += `<section class="section">${sectionHead(t(c), `${BASE}?cat=${c}`)}
        <div class="cat-block">${card(big, { showBadge: false })}<div class="list">${rest.map(listItem).join("")}</div></div></section>`;
    }

    const remaining = items.filter((i) => !used.has(i.id));
    if (remaining.length) {
      html += `<section class="section">${sectionHead(t("allNews"))}<div class="grid" id="moreGrid"></div>
        <div class="load-more"><button class="btn ghost" id="moreBtn">${t("loadMore")}</button></div></section>`;
    }
    html += `</div><aside class="sidebar">${sidebarHTML(items)}</aside></div></div>`;
    main.innerHTML = html;
    if (remaining.length) paginate(remaining, $("#moreGrid"), $("#moreBtn"), 9);
  }

  function renderList(main) {
    const q = (params.get("q") || "").trim().toLowerCase();
    let items = pool(), title;
    if (q) {
      const words = q.split(/\s+/);
      items = items.filter((i) => { const s = `${i.title} ${i.summary} ${i.author} ${t(i.category)}`.toLowerCase(); return words.every((w) => s.includes(w)); });
      title = `${t("results")}: “${esc(params.get("q"))}”`;
    } else {
      items = items.filter((i) => i.category === curCat); title = esc(t(curCat));
    }
    document.title = `${title.replace(/<[^>]+>/g, "").replace(/&[^;]+;/g, "")} — Kavora News`;
    main.innerHTML = `<div class="wrap"><div class="layout"><div>
      <div class="page-title"><div><h1>${title}</h1></div><span class="time-pill">${t("count", items.length)}</span></div>
      ${items.length ? `<div class="grid" id="listGrid"></div><div class="load-more"><button class="btn ghost" id="listBtn">${t("loadMore")}</button></div>`
        : `<div class="empty"><b>${q ? "🔍" : "🗞️"}</b><strong>${q ? t("noResults") : t("noneYet")}</strong><br>${q ? t("tryOther") : ""}</div>`}
      </div><aside class="sidebar">${sidebarHTML(pool())}</aside></div></div>`;
    if (items.length) paginate(items, $("#listGrid"), $("#listBtn"), 12);
  }

  function paginate(items, grid, btn, step) {
    let n = 0;
    const more = () => {
      grid.insertAdjacentHTML("beforeend", items.slice(n, n + step).map((i) => card(i)).join(""));
      n += step; btn.parentElement.hidden = n >= items.length;
    };
    btn.addEventListener("click", more); more();
  }

  function renderArticleExtras() {
    const bar = document.createElement("div"); bar.className = "progress"; document.body.append(bar);
    const art = $(".article");
    addEventListener("scroll", () => {
      const r = art.getBoundingClientRect(), h = r.height - innerHeight;
      bar.style.width = `${Math.min(100, Math.max(0, (-r.top / (h > 0 ? h : 1)) * 100))}%`;
    }, { passive: true });
    $$(".cp").forEach((b) => b.addEventListener("click", async () => {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: document.title, url: location.href }); return; } catch {} }
      try { await navigator.clipboard.writeText(location.href); toast(t("copied")); } catch { prompt("Copy:", location.href); }
    }));
  }

  function renderArticleSide() {
    $$("time[data-full]").forEach((el) => (el.textContent = fullDate(new Date(el.getAttribute("datetime")), { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })));
    $$(".rm[data-min]").forEach((el) => (el.textContent = t("minRead", el.dataset.min)));
    const side = $("#articleSide"); if (!side) return;
    const me = document.body.dataset.slug, aLang = document.documentElement.lang, cat = document.body.dataset.cat;
    const others = pool(aLang).filter((i) => i.slug !== me);
    const rel = [...others.filter((i) => i.category === cat), ...others.filter((i) => i.category !== cat)].slice(0, 5);
    side.innerHTML = `${rel.length ? `<section class="widget"><h3>${t("related")}</h3><div class="list" style="box-shadow:none;padding:0">${rel.map(listItem).join("")}</div></section>` : ""}
      <section class="widget newsletter"><h3>${t("follow")}</h3><p>${t("followText")}</p>${socialLinks()}</section>`;
    const next = $("#readNext");
    if (next) next.innerHTML = rel.length ? `<h2 class="rn-title">${t("related")}</h2><div class="grid ${["", "one", "two", ""][Math.min(rel.length, 3)]}">${rel.slice(0, 3).map((i) => card(i)).join("")}</div>` : "";
  }

  function renderTicker() {
    const tk = $(".ticker"); if (!tk) return;
    const items = pool().filter((i) => i.breaking || Date.now() - new Date(i.published) < 7 * 86400e3).slice(0, 10);
    if (!items.length) { tk.hidden = true; return; }
    const box = $(".items", tk);
    box.innerHTML = items.map((i) => `<a href="${esc(i.link)}">${esc(i.title)}</a>`).join("");
    box.style.setProperty("--dur", `${Math.max(30, items.length * 9)}s`);
    tk.hidden = false;
  }

  function skeleton(main) {
    const sk = (h) => `<div class="sk" style="height:${h}px"></div>`;
    main.innerHTML = `<div class="wrap"><div class="layout"><div><div class="hero">${sk(470)}<div class="hero-side">${sk(226)}${sk(226)}</div></div>
      <div class="grid">${sk(260)}${sk(260)}${sk(260)}</div></div><aside class="sidebar">${sk(420)}</aside></div></div>`;
  }

  /* ---------- 10. Live refresh (new article published) ---------- */
  function watchForUpdates() {
    setInterval(async () => {
      if (document.hidden) return;
      try {
        const a = await fetch(`${BASE}data/articles.json?t=${Date.now()}`).then((r) => r.json());
        const sig = (x) => (x.items || []).map((i) => i.id).join();
        if (sig(a) !== sig(ARTS)) {
          let p = $(".new-pill");
          if (!p) {
            p = document.createElement("button"); p.className = "new-pill"; document.body.append(p);
            p.addEventListener("click", async () => { p.classList.remove("show"); await loadData(true); render(); scrollTo({ top: 0, behavior: "smooth" }); });
          }
          p.textContent = t("newStories"); p.classList.add("show");
        }
      } catch {}
      $$("time[datetime]:not([data-full])").forEach((el) => (el.textContent = ago(el.getAttribute("datetime"))));
    }, 5 * 60 * 1000);
  }

  /* ---------- 11. Boot ---------- */
  let first = true;
  function render() {
    if (page !== "article") document.documentElement.lang = lang;
    renderHeader(); renderFooter();
    const main = $("#main");
    if (page === "home") (params.get("q") || curCat) ? renderList(main) : renderHome(main);
    else if (page === "article") { if (first) renderArticleExtras(); renderArticleSide(); }
    renderTicker();
    $$("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
    first = false;
  }

  (async () => {
    renderHeader(); renderFooter();
    if (page === "home") skeleton($("#main"));
    if (!navigator.onLine) toast(t("offline"));
    await loadData();
    render();
    watchForUpdates();
  })();

  if ("serviceWorker" in navigator && location.hostname !== "localhost") {
    addEventListener("load", () => navigator.serviceWorker.register(`${BASE}sw.js`).catch(() => {}));
  }
})();
