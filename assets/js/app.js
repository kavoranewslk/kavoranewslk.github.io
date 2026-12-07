/* ==========================================================
   Kavora News — front-end
   ========================================================== */
(() => {
  "use strict";

  /* ---------- 1. Site settings (edit these) ---------- */
  const SITE = {
    name: "Kavora News",
    url: "https://kavoranewslk.github.io",
    email: "kavoranewslkofficial@gmail.com",       // ← ඔබගේ email එක දාන්න
    social: {                              // ← links දාන්න; හිස් ඒවා පෙන්වන්නේ නැහැ
      facebook: "",
      youtube: "https://www.youtube.com/@kavoranewstv",
      whatsapp: "",
      tiktok: "",
      x: "",
      telegram: "",
    },
  };
  // Menu එකේ පෙන්වන අංශ (පුවත් නැති අංශත් පෙන්වයි)
  const CATS = ["local", "world", "business", "sports", "tech"];
  const BASE = "/";
  // Kavora Studio (Supabase) — publishable key is public by design (read-only via Row Level Security)
  const SB = { url: "https://vsxrvnhqafnvxsxaovuv.supabase.co", key: "sb_publishable_Xl4zTylcAV3Yn-f-4CPRQg_wAluAiu7" };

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
      videos: "වීඩියෝ", videoNews: "වීඩියෝ පුවත්", watch: "නරඹන්න", noVideos: "තවම වීඩියෝ නැත",
      ytSub: "YouTube චැනලයට Subscribe වන්න", close: "වසන්න", notFound: "මෙම පුවත හමු නොවීය", views: (n) => `${n} වරක් කියවා ඇත`,
      mostRead: "වැඩියෙන්ම කියවූ", lkToday: "ශ්‍රී ලංකාව අද", weather: "කාලගුණය", rates: "විනිමය අනුපාත", ratesNote: "රු. — දළ වශයෙන්",
      cities: { colombo: "කොළඹ", kandy: "මහනුවර", galle: "ගාල්ල", jaffna: "යාපනය" },
      comments: "අදහස්", commentsN: (n) => `අදහස් ${n}`, beFirst: "පළමු අදහස ඔබ ලියන්න!", yourName: "ඔබගේ නම", yourComment: "ඔබගේ අදහස ලියන්න…",
      post: "පළ කරන්න", reply: "පිළිතුරු", cancel: "අවලංගු", sending: "යවමින්…", pendingMsg: "ස්තුතියි! ඔබගේ අදහස පරීක්ෂා කිරීමෙන් පසු පළ වේ.", postedMsg: "ඔබගේ අදහස පළ විය ✓",
      commentRules: "කරුණාකර ගෞරවාන්විතව ලියන්න. අපහාස, වෛරී ප්‍රකාශ සහ spam ඉවත් කෙරේ.", commentsClosed: "මෙම පුවතට අදහස් වසා ඇත.", team: "Kavora කණ්ඩායම",
      listen: "අසන්න", stop: "නවත්වන්න", textSize: "අකුරු ප්‍රමාණය", install: "Kavora News app එක install කරන්න", installBtn: "Install", notNow: "පසුව",
      terms: "භාවිත කොන්දේසි", corrections: "නිවැරදි කිරීම්",
      menu: "මෙනුව", searchBtn: "සොයන්න", topStories: "ප්‍රධාන පුවත්", tv: "Kavora TV", tvLive: "වීඩියෝ පුවත් · විශේෂ වාර්තා",
      tvText: "ශ්‍රී ලංකාවේ නවතම වීඩියෝ පුවත්, විශේෂ වාර්තා සහ සම්මුඛ සාකච්ඡා — අපගේ YouTube චැනලයෙන්.", subscribe: "Subscribe කරන්න", watchAll: "සියලු වීඩියෝ →",
      appTitle: "Kavora News ඔබේ දුරකථනයට", appText: "Install කරන්න — app store අවශ්‍ය නැත. නවතම පුවත් එක tap එකකින්.", typeToSearch: "පුවතක්, මාතෘකාවක් හෝ නමක් ටයිප් කරන්න…", seeAll: "සියලු ප්‍රතිඵල →",
      pages: "පිටු", followUs: "අපව follow කරන්න", appearance: "පෙනුම", language: "භාෂාව", endOfStory: "පුවතේ අවසානය",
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
      videos: "Videos", videoNews: "Video News", watch: "Watch", noVideos: "No videos yet",
      ytSub: "Subscribe on YouTube", close: "Close", notFound: "Story not found", views: (n) => `${n} reads`,
      mostRead: "Most read", lkToday: "Sri Lanka today", weather: "Weather", rates: "Exchange rates", ratesNote: "LKR — indicative",
      cities: { colombo: "Colombo", kandy: "Kandy", galle: "Galle", jaffna: "Jaffna" },
      comments: "Comments", commentsN: (n) => `${n} comments`, beFirst: "Be the first to comment!", yourName: "Your name", yourComment: "Write your comment…",
      post: "Post", reply: "Reply", cancel: "Cancel", sending: "Sending…", pendingMsg: "Thanks! Your comment will appear after review.", postedMsg: "Your comment is live ✓",
      commentRules: "Please be respectful. Abuse, hate speech and spam are removed.", commentsClosed: "Comments are closed for this story.", team: "Kavora team",
      listen: "Listen", stop: "Stop", textSize: "Text size", install: "Install the Kavora News app", installBtn: "Install", notNow: "Not now",
      terms: "Terms of use", corrections: "Corrections",
      menu: "Menu", searchBtn: "Search", topStories: "Top stories", tv: "Kavora TV", tvLive: "Video news · Special reports",
      tvText: "Sri Lanka's latest video news, special reports and interviews — on our YouTube channel.", subscribe: "Subscribe", watchAll: "All videos →",
      appTitle: "Kavora News on your phone", appText: "Install it — no app store needed. The latest news in one tap.", typeToSearch: "Type a story, topic or name…", seeAll: "See all results →",
      pages: "Pages", followUs: "Follow us", appearance: "Appearance", language: "Language", endOfStory: "End of story",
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
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.3-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5Z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  };
  const LOGO_IMG = (dark = false) => `<img class="logo-img${dark ? "" : " lt"}" src="${BASE}assets/img/brand/kavora-logo-horizontal${dark ? "-dark" : ""}.svg" alt="Kavora News" width="336" height="55">`;

  /* ---------- 5. Theme ---------- */
  const applyTheme = (th) => {
    document.documentElement.dataset.theme = th;
    const b = $("#themeBtn"); if (b) { b.innerHTML = th === "dark" ? I.sun : I.moon; b.title = th === "dark" ? t("lightMode") : t("darkMode"); }
    const m = $('meta[name="theme-color"]'); if (m) m.content = th === "dark" ? "#0d1016" : "#0b1f3a";
  };

  /* ---------- 6. Data ---------- */
  // Static JSON (built by GitHub Actions) + live rows from Kavora Studio, merged.
  let ARTS = { items: [] }, VIDS = [];
  const sbGet = (path) => fetch(`${SB.url}/rest/v1/${path}`, { headers: { apikey: SB.key }, cache: "no-store" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
  const ytThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  async function loadData(bust = false) {
    const q = bust ? `?t=${Date.now()}` : `?v=${Math.floor(Date.now() / 300000)}`;
    const [stat, live, vids, sets, svids] = await Promise.all([
      fetch(`${BASE}data/articles.json${q}`).then((r) => (r.ok ? r.json() : { items: [] })).catch(() => ({ items: [] })),
      sbGet("articles?select=slug,title,summary,lang,category,image_url,image_caption,youtube_id,author_name,featured,breaking,published_at,views&order=published_at.desc&limit=400").catch(() => null),
      sbGet("videos?select=youtube_id,title,description,thumbnail,lang,category,featured,published_at&order=published_at.desc&limit=60").catch(() => null),
      sbGet("settings?select=key,value&key=in.(social,site,comments)").catch(() => null),
      fetch(`${BASE}data/videos.json${q}`).then((r) => (r.ok ? r.json() : { items: [] })).catch(() => ({ items: [] })),
    ]);
    const bySlug = Object.fromEntries((stat.items || []).map((a) => [a.slug, a]));
    if (live) {
      ARTS = { items: live.map((r) => {
        const s = bySlug[r.slug];
        return {
          id: "k-" + r.slug, slug: r.slug, title: r.title, summary: r.summary, lang: r.lang, category: r.category,
          image: r.image_url || (r.youtube_id ? ytThumb(r.youtube_id) : ""), image_caption: r.image_caption,
          author: r.author_name, featured: r.featured, breaking: r.breaking, published: r.published_at, views: r.views || 0,
          youtube_id: r.youtube_id || "", read_min: s ? s.read_min : 0,
          url: s ? s.url : `read.html?s=${encodeURIComponent(r.slug)}`,
        };
      }) };
    } else ARTS = stat;
    VIDS = vids || svids.items || [];
    (sets || []).forEach(({ key, value }) => {
      if (key === "social") Object.entries(value || {}).forEach(([k, v]) => { if (v) SITE.social[k] = v; });
      if (key === "site" && value && value.email) SITE.email = value.email;
      if (key === "comments") SITE.comments = value || {};
    });
  }
  const all = () => (ARTS.items || []).map((a) => ({ ...a, link: BASE + a.url }));
  const pool = (l = lang) => all().filter((i) => i.lang === l).sort((a, b) => (b.published || "").localeCompare(a.published || ""));
  const vpool = () => { const v = VIDS.filter((x) => x.lang === lang); return v.length ? v : VIDS; };

  /* ---------- 7. Layout (header + footer) ---------- */
  const page = document.body.dataset.page || "home";
  const curCat = params.get("cat") || (page === "article" ? document.body.dataset.cat : "");

  function renderHeader() {
    const h = $("#kn-header"); if (!h) return;
    const cats = [...new Set([...CATS, ...pool().map((i) => i.category)])];
    const home = !curCat && page === "home" && !params.get("q");
    const nav = [`<a href="${BASE}" class="${home ? "on" : ""}">${t("home")}</a>`]
      .concat(cats.map((c) => `<a href="${BASE}?cat=${c}" class="${curCat === c ? "on" : ""}" style="--c:var(--c-${esc(c)}, var(--brand))">${esc(t(c))}</a>`))
      .concat([`<a href="${VIDS.length ? `${BASE}?cat=videos` : esc(SITE.social.youtube || "#")}" ${VIDS.length ? "" : 'target="_blank" rel="noopener"'} class="nav-vid ${curCat === "videos" ? "on" : ""}">${I.play}${t("videos")}</a>`]).join("");
    const mini = Object.entries(SITE.social).filter(([, u]) => u).map(([k, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${k}">${I[k]}</a>`).join("");
    h.innerHTML = `
      <a class="skip" href="#main">Skip to content</a>
      <div class="topbar"><div class="wrap">
        <div class="left"><span class="tb-date">${esc(fullDate())}</span><span class="tb-wx" hidden></span><span class="tb-fx" hidden></span></div>
        <div class="right">
          <span class="tb-social hide-sm">${mini}</span>
          <div class="seg" role="group" aria-label="Language">
            <button data-lang="si" lang="si" class="${lang === "si" ? "on" : ""}">සිං</button><button data-lang="en" class="${lang === "en" ? "on" : ""}">EN</button>
          </div>
          <button class="icon-btn" id="themeBtn" aria-label="Toggle theme"></button>
        </div>
      </div></div>
      <header class="masthead"><div class="wrap">
        <div class="mh-l">
          <button class="mh-btn" data-open="menu" aria-label="${t("menu")}">${I.menu}<span>${t("menu")}</span></button>
          <button class="mh-btn hide-sm" data-open="search" aria-label="${t("searchBtn")}">${I.search}<span>${t("searchBtn")}</span></button>
        </div>
        <a class="logo" href="${BASE}" aria-label="Kavora News home">
          <span class="logo-stack">${LOGO_IMG()}${LOGO_IMG(true).replace('class="logo-img"', 'class="logo-img dk"')}<small>${t("tagline")}</small></span></a>
        <div class="mh-r">
          <button class="mh-btn only-sm" data-open="search" aria-label="${t("searchBtn")}">${I.search}</button>
          ${SITE.social.youtube ? `<a class="tv-btn" href="${esc(SITE.social.youtube)}" target="_blank" rel="noopener"><span class="rec"></span>${I.youtube}<b>Kavora TV</b></a>` : ""}
        </div>
      </div></header>
      <nav class="nav" aria-label="Sections"><div class="wrap">
        <a class="nav-mini" href="${BASE}" aria-label="Kavora News"><img src="${BASE}assets/img/brand/kavora-icon.svg" alt="" width="30" height="30"></a>
        <div class="nav-links">${nav}</div>
        <button class="nav-search" data-open="search" aria-label="${t("searchBtn")}">${I.search}</button>
      </div></nav>
      <div class="ticker" hidden><div class="wrap"><span class="label">${t("breaking")}</span><div class="track"><div class="items"></div></div></div></div>`;

    $$(".seg button", h).forEach((b) => b.addEventListener("click", () => switchLang(b.dataset.lang)));
    $("#themeBtn").addEventListener("click", toggleTheme);
    applyTheme(document.documentElement.dataset.theme || "light");
    $$("[data-open=search]", h).forEach((b) => b.onclick = openSearch);
    $$("[data-open=menu]", h).forEach((b) => b.onclick = openDrawer);

    const navEl = $(".nav", h);
    new IntersectionObserver(([e]) => navEl.classList.toggle("stuck", !e.isIntersecting)).observe($(".masthead", h));
    const on = $(".nav a.on", h); if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
    queueMicrotask(fillTopbar);
  }
  function toggleTheme() {
    const th = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    store.set("kn-theme", th); applyTheme(th);
  }

  /* search overlay — instant results */
  function openSearch() {
    if ($(".search-ov")) return;
    const ov = document.createElement("div"); ov.className = "search-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
    ov.innerHTML = `<div class="so-box"><form class="so-form" role="search" action="${BASE}">${I.search}
        <input name="q" type="search" placeholder="${t("typeToSearch")}" autocomplete="off" value="${esc(params.get("q") || "")}" aria-label="${t("search")}">
        <button type="button" class="so-x" aria-label="${t("close")}">${I.close}</button></form>
      <div class="so-res"></div></div>`;
    document.body.append(ov); document.body.style.overflow = "hidden";
    requestAnimationFrame(() => ov.classList.add("show"));
    const inp = $("input", ov), res = $(".so-res", ov);
    const close = () => { ov.classList.remove("show"); document.body.style.overflow = ""; setTimeout(() => ov.remove(), 200); removeEventListener("keydown", key); };
    const key = (e) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", key);
    ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest(".so-x")) close(); });
    const run = () => {
      const q = inp.value.trim().toLowerCase();
      const items = all().sort((a, b) => (b.published || "").localeCompare(a.published || ""));
      let list;
      if (!q) list = items.filter((i) => i.lang === lang).slice(0, 5);
      else { const w = q.split(/\s+/); list = items.filter((i) => { const s = `${i.title} ${i.summary} ${i.author} ${t(i.category)} ${i.category}`.toLowerCase(); return w.every((x) => s.includes(x)); }).slice(0, 7); }
      res.innerHTML = (q ? "" : `<div class="so-h">${t("latest")}</div>`) + (list.length ? list.map((i) => `<a class="so-item" href="${esc(i.link)}"><span class="so-th">${ph(i)}${img(i)}</span><span><small style="--c:var(--c-${esc(i.category)}, var(--brand))">${esc(t(i.category))} · ${ago(i.published)}</small><b>${esc(i.title)}</b></span></a>`).join("")
        : `<p class="so-empty">${t("noResults")} — ${t("tryOther")}</p>`) + (q && list.length ? `<a class="so-all" href="${BASE}?q=${encodeURIComponent(inp.value.trim())}">${t("seeAll")}</a>` : "");
    };
    inp.addEventListener("input", run); run(); setTimeout(() => inp.focus(), 60);
  }

  /* mobile / menu drawer */
  function openDrawer() {
    if ($(".drawer")) return;
    const cats = [...new Set([...CATS, ...pool().map((i) => i.category)])];
    const d = document.createElement("div"); d.className = "drawer";
    d.innerHTML = `<div class="dr-panel" role="dialog" aria-modal="true" aria-label="${t("menu")}">
        <div class="dr-head"><img src="${BASE}assets/img/brand/kavora-logo-horizontal-dark.svg" alt="Kavora News" height="34"><button class="dr-x" aria-label="${t("close")}">${I.close}</button></div>
        <button class="dr-search" data-open="search">${I.search}<span>${t("search")}</span></button>
        <div class="dr-h">${t("sections")}</div>
        <nav class="dr-nav"><a href="${BASE}">${t("home")}${I.arrow}</a>${cats.map((c) => `<a href="${BASE}?cat=${c}" style="--c:var(--c-${esc(c)}, var(--brand))"><i></i>${esc(t(c))}${I.arrow}</a>`).join("")}
          <a href="${VIDS.length ? `${BASE}?cat=videos` : esc(SITE.social.youtube || "#")}"><i style="background:#ff0033"></i>${t("videos")}${I.arrow}</a></nav>
        <div class="dr-h">${t("pages")}</div>
        <nav class="dr-nav sm"><a href="${BASE}about.html">${t("about")}</a><a href="${BASE}contact.html">${t("contact")}</a><a href="${BASE}privacy.html">${t("privacy")}</a><a href="${BASE}terms.html">${t("terms")}</a></nav>
        <div class="dr-row"><div><div class="dr-h">${t("language")}</div><div class="seg dark"><button data-lang="si" class="${lang === "si" ? "on" : ""}">සිංහල</button><button data-lang="en" class="${lang === "en" ? "on" : ""}">English</button></div></div>
          <div><div class="dr-h">${t("appearance")}</div><button class="dr-theme">${document.documentElement.dataset.theme === "dark" ? I.sun : I.moon}</button></div></div>
        <div class="dr-h">${t("followUs")}</div>${socialLinks()}
      </div>`;
    document.body.append(d); document.body.style.overflow = "hidden";
    requestAnimationFrame(() => d.classList.add("show"));
    const close = () => { d.classList.remove("show"); document.body.style.overflow = ""; setTimeout(() => d.remove(), 260); };
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest(".dr-x")) close(); });
    $(".dr-search", d).onclick = () => { close(); setTimeout(openSearch, 220); };
    $$(".dr-row .seg button", d).forEach((b) => b.onclick = () => { close(); switchLang(b.dataset.lang); });
    $(".dr-theme", d).onclick = (e) => { toggleTheme(); e.currentTarget.innerHTML = document.documentElement.dataset.theme === "dark" ? I.sun : I.moon; };
    addEventListener("keydown", function k(e) { if (e.key === "Escape") { close(); removeEventListener("keydown", k); } });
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
    const latest = pool().slice(0, 4);
    f.innerHTML = `
      <footer class="footer">
        <div class="ft-top"><div class="wrap">
          <a class="foot-logo" href="${BASE}">${LOGO_IMG(true)}</a>
          <p class="ft-tag">${t("tagline")}</p>
          ${SITE.social.youtube ? `<a class="tv-btn big" href="${esc(SITE.social.youtube)}" target="_blank" rel="noopener"><span class="rec"></span>${I.youtube}<b>${t("subscribe")}</b></a>` : ""}
        </div></div>
        <div class="wrap">
        <div class="cols">
          <div><h4>Kavora News</h4><p>${t("footAbout")}</p>${socialLinks()}</div>
          <div><h4>${t("sections")}</h4><ul>${CATS.map((c) => `<li><a href="${BASE}?cat=${c}">${t(c)}</a></li>`).join("")}<li><a href="${VIDS.length ? `${BASE}?cat=videos` : esc(SITE.social.youtube || "#")}">${t("videos")}</a></li></ul></div>
          <div><h4>${t("info")}</h4><ul>
            <li><a href="${BASE}about.html">${t("about")}</a></li>
            <li><a href="${BASE}contact.html">${t("contact")}</a></li>
            <li><a href="${BASE}terms.html#corrections">${t("corrections")}</a></li>
            <li><a href="${BASE}feed.xml">${t("rss")}</a></li>
            ${SITE.email ? `<li><a href="${BASE}contact.html#tip">${t("sendNews")}</a></li>` : ""}</ul></div>
          <div><h4>${t("latest")}</h4><ul class="foot-latest">${latest.map((i) => `<li><a href="${esc(i.link)}">${esc(i.title)}</a><time datetime="${esc(i.published)}">${ago(i.published)}</time></li>`).join("")}</ul></div>
        </div>
        <div class="bottom"><span>© ${new Date().getFullYear()} Kavora News. ${t("rights")}</span>
          <span class="legal"><a href="${BASE}privacy.html">${t("privacy")}</a><a href="${BASE}terms.html">${t("terms")}</a><a href="${BASE}contact.html">${t("contact")}</a></span></div>
      </div></footer>
      <button class="to-top" aria-label="${t("toTop")}">${I.up}</button>`;
    const tt = $(".to-top", f);
    tt.addEventListener("click", () => scrollTo({ top: 0, behavior: "smooth" }));
    addEventListener("scroll", () => tt.classList.toggle("show", scrollY > 700), { passive: true });
  }

  /* ---------- 8. Card templates ---------- */
  const img = (i) => i.image ? `<img src="${esc(i.image.startsWith("http") ? i.image : BASE + i.image.replace(/^\//, ""))}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : "";
  const ph = (i) => `<div class="ph ph-${esc(i.category)}">KAVORA</div>${i.youtube_id ? `<span class="play-badge" aria-hidden="true">${I.play}</span>` : ""}`;
  const meta = (i, withAuthor = true) => `<div class="meta">${withAuthor ? `<span class="src">${esc(i.author)}</span><span class="sep"></span>` : ""}
      <time datetime="${esc(i.published)}" title="${esc(fullDate(new Date(i.published), { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }))}">${ago(i.published)}</time>
      ${i.read_min ? `<span class="sep"></span><span>${t("minRead", i.read_min)}</span>` : ""}</div>`;
  const badge = (i) => `<span class="badge">${esc(t(i.category))}</span>`;

  const cc = (i) => `style="--c:var(--c-${esc(i.category)}, var(--brand))"`;
  const kicker = (i) => `<span class="kicker">${i.breaking ? `<em>${t("breaking")}</em>` : ""}${esc(t(i.category))}</span>`;
  const card = (i, { cls = "", showBadge = true, summary = true } = {}) => `
    <article class="card ${cls}" ${cc(i)}>
      <div class="thumb">${ph(i)}${img(i)}</div>
      <div class="card-body">${showBadge ? kicker(i) : ""}
        <h3><a class="stretched" href="${esc(i.link)}">${esc(i.title)}</a></h3>
        ${summary && i.summary ? `<p>${esc(i.summary)}</p>` : ""}
        ${meta(i)}
      </div>
    </article>`;
  const heroCard = (i) => `
    <article class="card hero-main" ${cc(i)}>
      <div class="thumb">${ph(i)}${img(i)}</div><div class="overlay"></div>${badge(i)}
      <div class="card-body"><h3><a class="stretched" href="${esc(i.link)}">${esc(i.title)}</a></h3>
        ${i.summary ? `<p>${esc(i.summary)}</p>` : ""}${meta(i)}</div>
    </article>`;
  const listItem = (i) => `
    <div class="list-item" ${cc(i)}><div class="lt">${ph(i)}${img(i)}</div>
      <div><h4><a class="stretched" href="${esc(i.link)}">${esc(i.title)}</a></h4>${meta(i, false)}</div></div>`;

  const vCard = (v) => `
    <article class="card vcard">
      <div class="thumb"><div class="ph ph-local">KAVORA</div><img src="${esc(v.thumbnail || ytThumb(v.youtube_id))}" alt="" loading="lazy" decoding="async" onerror="this.remove()">
        <span class="play-badge big" aria-hidden="true">${I.play}</span></div>
      <div class="card-body"><h3><button class="stretched vplay" data-yt="${esc(v.youtube_id)}" data-title="${esc(v.title)}">${esc(v.title)}</button></h3>
        <div class="meta"><span class="src">YouTube</span><span class="sep"></span><time datetime="${esc(v.published_at)}">${ago(v.published_at)}</time></div></div>
    </article>`;
  function openVideo(id, title) {
    if (!/^[\w-]{11}$/.test(id)) return;
    const m = document.createElement("div");
    m.className = "vmodal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", title || "Video");
    m.innerHTML = `<div class="vbox"><div class="vhead"><b>${esc(title || "")}</b><button class="vclose" aria-label="${t("close")}">✕</button></div>
      <div class="yt-frame"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" title="${esc(title || "")}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>
      <div class="vfoot"><a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">${I.youtube} YouTube</a>${SITE.social.youtube ? `<a class="sub" href="${esc(SITE.social.youtube)}" target="_blank" rel="noopener">${t("ytSub")}</a>` : ""}</div></div>`;
    const close = () => { m.remove(); document.body.style.overflow = ""; removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    m.addEventListener("click", (e) => { if (e.target === m || e.target.closest(".vclose")) close(); });
    addEventListener("keydown", onKey);
    document.body.append(m); document.body.style.overflow = "hidden"; $(".vclose", m).focus();
  }
  document.addEventListener("click", (e) => { const b = e.target.closest(".vplay"); if (b) { e.preventDefault(); openVideo(b.dataset.yt, b.dataset.title); } });
  const videoSection = (n = 4) => {
    const v = vpool().slice(0, n);
    return v.length ? `<section class="section videos-sec">${sectionHead(t("videoNews"), `${BASE}?cat=videos`)}<div class="grid vgrid">${v.map(vCard).join("")}</div></section>` : "";
  };

  /* ---------- 8b. Most read · Sri Lanka today widgets ---------- */
  const POP = {};
  function mostReadWidget(l = lang) {
    queueMicrotask(() => fillMostRead(l));
    return `<section class="widget most-read" data-l="${l}"><h3>${t("mostRead")}</h3><ol class="mr-list"><li class="sk" style="height:120px;list-style:none"></li></ol></section>`;
  }
  async function fillMostRead(l) {
    if (!POP[l]) POP[l] = fetch(`${SB.url}/functions/v1/api/popular?lang=${l}&limit=5&days=7`).then((r) => (r.ok ? r.json() : null)).then((j) => (j && j.data) || null).catch(() => null);
    const data = await POP[l];
    const byS = Object.fromEntries(all().map((i) => [i.slug, i]));
    let list = (data || []).map((a) => byS[a.slug] ? { ...byS[a.slug], views: a.views } : null).filter(Boolean);
    if (!list.length) list = pool(l).slice().sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
    const me = document.body.dataset.slug;
    list = list.filter((i) => i.slug !== me).slice(0, 5);
    $$(`.most-read[data-l="${l}"]`).forEach((w) => {
      if (!list.length) { w.remove(); return; }
      $(".mr-list", w).innerHTML = list.map((i, n) => `<li><span class="n">${n + 1}</span><a href="${esc(i.link)}">${esc(i.title)}</a>${i.views ? `<small>${t("views", i.views.toLocaleString("en-US"))}</small>` : ""}</li>`).join("");
    });
  }
  const WX = { 0: ["☀️", "පැහැදිලි", "Clear"], 1: ["🌤️", "බොහෝ දුරට පැහැදිලි", "Mostly clear"], 2: ["⛅", "වලාකුළු සහිත", "Partly cloudy"], 3: ["☁️", "වලාකුළු", "Cloudy"], 45: ["🌫️", "මීදුම", "Fog"], 48: ["🌫️", "මීදුම", "Fog"], 51: ["🌦️", "පොද වැසි", "Drizzle"], 53: ["🌦️", "පොද වැසි", "Drizzle"], 55: ["🌧️", "පොද වැසි", "Drizzle"], 61: ["🌧️", "සුළු වැසි", "Light rain"], 63: ["🌧️", "වැසි", "Rain"], 65: ["🌧️", "තද වැසි", "Heavy rain"], 80: ["🌦️", "වැසි", "Showers"], 81: ["🌧️", "වැසි", "Showers"], 82: ["⛈️", "තද වැසි", "Heavy showers"], 95: ["⛈️", "ගිගුරුම් සහිත වැසි", "Thunderstorm"], 96: ["⛈️", "ගිගුරුම් සහිත වැසි", "Thunderstorm"], 99: ["⛈️", "ගිගුරුම් සහිත වැසි", "Thunderstorm"] };
  const CITIES = [["colombo", 6.93, 79.85], ["kandy", 7.29, 80.63], ["galle", 6.03, 80.22], ["jaffna", 9.66, 80.02]];
  let LK = null;
  const cached = async (key, ttl, fn) => {
    try { const c = JSON.parse(store.get(key) || "null"); if (c && Date.now() - c.t < ttl) return c.v; } catch {}
    const v = await fn(); if (v) store.set(key, JSON.stringify({ t: Date.now(), v })); return v;
  };
  function lkWidget(strip = false) {
    queueMicrotask(fillLk);
    if (strip) return `<section class="lk-today lk-strip"><div class="lk-title"><h3>${t("lkToday")}</h3><div class="lk-date">${fullDate()}</div></div><div class="lk-body"><div class="sk" style="height:64px"></div></div></section>`;
    return `<section class="widget lk-today"><h3>${t("lkToday")}</h3><div class="lk-date">${fullDate()}</div><div class="lk-body"><div class="sk" style="height:150px"></div></div></section>`;
  }
  async function fillTopbar() {
    const [wx, fx] = await getLK();
    const w = $(".tb-wx"), f = $(".tb-fx");
    if (w && wx && wx[0]) { const k = WX[wx[0].c] || WX[Math.floor(wx[0].c / 10) * 10] || ["🌡️"]; w.innerHTML = `${k[0]} ${t("cities").colombo} <b>${Math.round(wx[0].t)}°C</b>`; w.hidden = false; }
    if (f && fx) { f.innerHTML = `USD <b>රු. ${fx.lkr.toFixed(2)}</b>`; f.hidden = false; }
  }
  function getLK() {
    if (!LK) LK = Promise.all([
      cached("kn-wx", 30 * 60e3, () => fetch(`https://api.open-meteo.com/v1/forecast?latitude=${CITIES.map((c) => c[1]).join(",")}&longitude=${CITIES.map((c) => c[2]).join(",")}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=Asia%2FColombo`).then((r) => r.ok ? r.json() : null).then((j) => j && (Array.isArray(j) ? j : [j]).map((x) => ({ t: x.current.temperature_2m, c: x.current.weather_code, hi: x.daily.temperature_2m_max[0], lo: x.daily.temperature_2m_min[0], p: x.daily.precipitation_probability_max[0] }))).catch(() => null)),
      cached("kn-fx", 6 * 3600e3, () => fetch("https://open.er-api.com/v6/latest/USD").then((r) => r.ok ? r.json() : null).then((j) => j && j.result === "success" ? { lkr: j.rates.LKR, r: j.rates, at: j.time_last_update_unix } : null).catch(() => null)),
    ]);
    return LK;
  }
  async function fillLk() {
    const [wx, fx] = await getLK();
    const html = [];
    if (wx) html.push(`<div class="lk-h">${t("weather")}</div><ul class="wx">${wx.map((w, i) => { const k = WX[w.c] || WX[Math.floor(w.c / 10) * 10] || ["🌡️", "", ""]; return `<li title="${esc(lang === "si" ? k[1] : k[2])}${w.p != null ? ` · ☔ ${w.p}%` : ""}"><span class="ic">${k[0]}</span><b>${t("cities")[CITIES[i][0]]}</b><span class="tmp">${Math.round(w.t)}°</span><small>${Math.round(w.hi)}° / ${Math.round(w.lo)}°</small></li>`; }).join("")}</ul>`);
    if (fx) { const cur = [["USD", "🇺🇸", 1], ["EUR", "🇪🇺"], ["GBP", "🇬🇧"], ["INR", "🇮🇳"], ["AED", "🇦🇪"], ["JPY", "🇯🇵"]]; html.push(`<div class="lk-h">${t("rates")} <small>${t("ratesNote")}</small></div><ul class="fx">${cur.map(([c, f]) => { const v = fx.lkr / fx.r[c]; return `<li><span>${f} ${c}</span><b>${v >= 10 ? v.toFixed(2) : v.toFixed(3)}</b></li>`; }).join("")}</ul>`); }
    $$(".lk-today").forEach((w) => { if (!html.length) { w.remove(); return; } $(".lk-body", w).innerHTML = html.join(""); });
  }

  /* ---------- 8c. Comments ---------- */
  const API = () => `${SB.url}/functions/v1/api`;
  function mountComments() {
    const slug = document.body.dataset.slug, anchor = $("#readNext");
    if (!slug || !anchor || $("#comments")) return;
    const aL = document.documentElement.lang === "en" ? "en" : "si", L = (k, ...a) => { const v = T[aL][k]; return typeof v === "function" ? v(...a) : v; };
    const sec = document.createElement("section"); sec.id = "comments"; sec.className = "comments";
    anchor.before(sec);
    const opened = Date.now();
    const form = (parent = "") => `<form class="cm-form" data-parent="${parent}" novalidate>
        <input type="text" name="name" maxlength="60" placeholder="${L("yourName")}" autocomplete="name" required value="${esc(store.get("kn-cname") || "")}">
        <textarea name="body" maxlength="2000" rows="${parent ? 2 : 3}" placeholder="${L("yourComment")}" required></textarea>
        <input type="text" name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
        <div class="cm-row"><small class="muted">${parent ? "" : L("commentRules")}</small><span>${parent ? `<button type="button" class="btn ghost sm cm-cancel">${L("cancel")}</button>` : ""}<button class="btn sm" type="submit">${L("post")}</button></span></div>
        <div class="cm-msg" role="status"></div></form>`;
    const one = (c, kids) => `<li class="cm ${c.is_staff ? "staff" : ""}" id="c-${c.id}"><div class="av">${esc(c.name[0].toUpperCase())}</div><div class="cm-main">
        <div class="cm-h"><b>${esc(c.name)}</b>${c.is_staff ? `<span class="badge">${L("team")}</span>` : ""}<time datetime="${esc(c.created_at)}">${ago(c.created_at)}</time></div>
        <p>${esc(c.body).replace(/\n/g, "<br>")}</p>${c.parent_id ? "" : `<button class="cm-reply" data-id="${c.id}">↩ ${L("reply")}</button>`}
        ${kids.length ? `<ul class="cm-kids">${kids.map((k) => one(k, [])).join("")}</ul>` : ""}</div></li>`;
    const load = async () => {
      let d = null; try { d = await fetch(`${API()}/comments?slug=${encodeURIComponent(slug)}&t=${Math.floor(Date.now() / 20000)}`).then((r) => (r.ok ? r.json() : null)); } catch {}
      if (!d) { sec.remove(); return; }
      const top = d.data.filter((c) => !c.parent_id), kids = (id) => d.data.filter((c) => c.parent_id === id);
      sec.innerHTML = `<h2 class="rn-title">💬 ${d.count ? L("commentsN", d.count) : L("comments")}</h2>
        ${d.enabled === false ? `<p class="muted">${L("commentsClosed")}</p>` : form()}
        ${top.length ? `<ul class="cm-list">${top.map((c) => one(c, kids(c.id))).join("")}</ul>` : d.enabled !== false ? `<p class="muted cm-empty">${L("beFirst")}</p>` : ""}`;
      bind();
    };
    const bind = () => {
      $$(".cm-form", sec).forEach((f) => { if (f._b) return; f._b = 1; f.addEventListener("submit", submit); const c = $(".cm-cancel", f); if (c) c.onclick = () => f.remove(); });
      $$(".cm-reply", sec).forEach((b) => b.onclick = () => { const host = b.closest(".cm-main"); if ($(".cm-form", host)) return; b.insertAdjacentHTML("afterend", form(b.dataset.id)); bind(); $("textarea", host).focus(); });
    };
    async function submit(e) {
      e.preventDefault();
      const f = e.target, btn = $("button[type=submit]", f), msg = $(".cm-msg", f);
      const name = f.name.value.trim(), body = f.body.value.trim();
      if (name.length < 2) { f.name.focus(); return; } if (body.length < 2) { f.body.focus(); return; }
      store.set("kn-cname", name);
      btn.disabled = true; btn.textContent = L("sending"); msg.className = "cm-msg";
      await new Promise((r) => setTimeout(r, Math.max(0, 3200 - (Date.now() - opened))));
      try {
        const r = await fetch(`${API()}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, name, body, parent_id: f.dataset.parent || null, website: f.website.value, t: opened }) });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error || "Error");
        f.body.value = ""; msg.className = "cm-msg ok"; msg.textContent = j.status === "approved" ? L("postedMsg") : L("pendingMsg");
        if (j.status === "approved") setTimeout(load, 800);
      } catch (err) { msg.className = "cm-msg bad"; msg.textContent = err.message; }
      btn.disabled = false; btn.textContent = L("post");
    }
    // load when the reader gets near the end
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "600px" });
    io.observe(sec);
    if (location.hash === "#comments") load().then(() => sec.scrollIntoView());
  }

  /* ---------- 8d. Article tools: text size · listen ---------- */
  function mountArticleTools() {
    const by = $(".article .byline"); if (!by || $(".a-tools")) return;
    const aL = document.documentElement.lang === "en" ? "en" : "si", L = (k) => T[aL][k];
    const bar = document.createElement("div"); bar.className = "a-tools";
    const canTTS = "speechSynthesis" in window;
    bar.innerHTML = `<div class="fs" role="group" aria-label="${L("textSize")}"><button data-fs="-1" aria-label="A-">A−</button><button data-fs="0" aria-label="A">A</button><button data-fs="1" aria-label="A+">A+</button></div>
      ${canTTS ? `<button class="tts" hidden>🔊 <span>${L("listen")}</span></button>` : ""}
      <a class="cm-jump" href="#comments">💬 ${L("comments")}</a>`;
    by.after(bar);
    const apply = () => { const n = +(store.get("kn-fs") || 0); document.documentElement.style.setProperty("--prose-scale", String(1 + n * 0.1)); $$("[data-fs]", bar).forEach((b) => b.classList.toggle("on", +b.dataset.fs === n && n !== 0)); };
    $$("[data-fs]", bar).forEach((b) => b.onclick = () => { const d = +b.dataset.fs, n = d === 0 ? 0 : Math.max(-1, Math.min(3, +(store.get("kn-fs") || 0) + d)); store.set("kn-fs", n); apply(); });
    apply();
    $(".cm-jump", bar).onclick = (e) => { const c = $("#comments"); if (c) { e.preventDefault(); c.scrollIntoView({ behavior: "smooth" }); } };
    if (!canTTS) return;
    const btn = $(".tts", bar), want = aL === "si" ? "si" : "en";
    const pickVoice = () => speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(want));
    const check = () => { btn.hidden = !pickVoice(); };
    check(); speechSynthesis.addEventListener?.("voiceschanged", check);
    let speaking = false;
    btn.onclick = () => {
      if (speaking) { speechSynthesis.cancel(); return; }
      const text = [$(".article h1"), $(".article .lede"), ...$$(".article .prose > p, .article .prose > h2, .article .prose > li, .article .prose li")].filter(Boolean).map((e) => e.textContent.trim()).filter(Boolean);
      const v = pickVoice(); if (!v) return;
      speechSynthesis.cancel();
      text.forEach((chunk, i) => { const u = new SpeechSynthesisUtterance(chunk); u.voice = v; u.lang = v.lang; u.rate = 0.98; if (i === text.length - 1) u.onend = stop; speechSynthesis.speak(u); });
      speaking = true; btn.classList.add("on"); $("span", btn).textContent = L("stop");
    };
    const stop = () => { speaking = false; btn.classList.remove("on"); $("span", btn).textContent = L("listen"); };
    const origCancel = speechSynthesis.cancel.bind(speechSynthesis);
    speechSynthesis.cancel = () => { origCancel(); stop(); };
    addEventListener("pagehide", () => origCancel());
  }

  /* ---------- 8e. Install app prompt ---------- */
  let deferredInstall = null;
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); deferredInstall = e;
    if (store.get("kn-noinstall") && Date.now() - +store.get("kn-noinstall") < 14 * 86400e3) return;
    setTimeout(() => {
      if (!deferredInstall || $(".install-bar")) return;
      const b = document.createElement("div"); b.className = "install-bar";
      b.innerHTML = `<img src="${BASE}assets/img/apple-touch-icon.png" alt=""><span>${t("install")}</span><button class="btn sm" data-go>${t("installBtn")}</button><button class="x" aria-label="${t("notNow")}">✕</button>`;
      document.body.append(b); requestAnimationFrame(() => b.classList.add("show"));
      $("[data-go]", b).onclick = async () => { b.remove(); deferredInstall.prompt(); await deferredInstall.userChoice.catch(() => {}); deferredInstall = null; };
      $(".x", b).onclick = () => { store.set("kn-noinstall", String(Date.now())); b.remove(); };
    }, 25000);
  });

  /* ---------- 9. Pages ---------- */
  function sidebarHTML(items, row = false) {
    const counts = {};
    items.forEach((i) => (counts[i.category] = (counts[i.category] || 0) + 1));
    return `
      ${items.length && !row ? `<section class="widget"><h3>${t("latest")}</h3><ol class="latest-list">
        ${items.slice(0, 8).map((i) => `<li><a href="${esc(i.link)}">${esc(i.title)}</a><time datetime="${esc(i.published)}">${ago(i.published)}</time></li>`).join("")}
      </ol></section>` : ""}
      ${Object.keys(counts).length ? `<section class="widget"><h3>${t("sectionsW")}</h3><div class="chips">
        ${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([c, n]) => `<a class="chip ${curCat === c ? "on" : ""}" href="${BASE}?cat=${c}">${esc(t(c))}<span class="n">${n}</span></a>`).join("")}
      </div></section>` : ""}
      ${mostReadWidget()}
      ${page === "home" && !curCat && !params.get("q") ? "" : lkWidget()}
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
    const side = take(4);
    const topRail = side.length ? `<aside class="top-rail"><div class="tr-h"><span class="live-dot"></span>${t("topStories")}</div>
        <ol>${side.map((i, n) => `<li ${cc(i)}><a href="${esc(i.link)}">${n === 0 && i.image ? `<span class="tr-img">${ph(i)}${img(i)}</span>` : ""}<span class="tr-n">${n + 1}</span><span class="tr-t">${kicker(i)}<b>${esc(i.title)}</b><time datetime="${esc(i.published)}">${ago(i.published)}</time></span></a></li>`).join("")}</ol></aside>` : "";

    let html = `<div class="wrap">
      <section class="front ${side.length ? "" : "solo"}">${heroCard(lead)}${topRail}</section>
      ${lkWidget(true)}
      <div class="layout"><div>`;

    const mainStart = html.length;
    const latest = take(6);
    if (latest.length) html += `<section class="section">${sectionHead(t("latest"))}<div class="grid ${["", "one", "two", ""][latest.length] || ""}">${latest.map((i) => card(i)).join("")}</div></section>`;

    const cats = [...new Set(items.map((i) => i.category))];
    for (const c of cats) {
      const left = items.filter((i) => !used.has(i.id) && i.category === c);
      if (left.length < 2) continue;
      const big = take(1, (i) => i.category === c && !!i.image)[0] || take(1, (i) => i.category === c)[0];
      const rest = take(4, (i) => i.category === c);
      html += `<section class="section" style="--c:var(--c-${esc(c)}, var(--brand))">${sectionHead(t(c), `${BASE}?cat=${c}`)}
        <div class="cat-block">${card(big, { showBadge: false })}<div class="list">${rest.map(listItem).join("")}</div></div></section>`;
    }
    const remaining = items.filter((i) => !used.has(i.id));
    if (remaining.length) {
      html += `<section class="section">${sectionHead(t("allNews"))}<div class="grid" id="moreGrid"></div>
        <div class="load-more"><button class="btn ghost" id="moreBtn">${t("loadMore")}</button></div></section>`;
    }
    if (html.length === mainStart) html = html.replace(/<div class="layout"><div>$/, "") + `<section class="widget-row">${sidebarHTML(items, true)}</section></div>`;
    else html += `</div><aside class="sidebar">${sidebarHTML(items)}</aside></div></div>`;
    html += `
      ${tvBand()}
      <div class="wrap">${appBand()}</div>`;
    main.innerHTML = html;
    if (remaining.length) paginate(remaining, $("#moreGrid"), $("#moreBtn"), 9);
    bindAppBand();
  }

  /* Kavora TV — dark video band (videos, or a channel promo when there are none yet) */
  function tvBand() {
    const v = vpool().slice(0, 5), yt = SITE.social.youtube;
    if (!v.length && !yt) return "";
    const head = `<div class="tv-head"><div><span class="tv-logo"><span class="rec"></span>${t("tv")}</span><p>${t("tvLive")}</p></div>
      ${yt ? `<a class="tv-btn" href="${esc(yt)}" target="_blank" rel="noopener">${I.youtube}<b>${t("subscribe")}</b></a>` : ""}</div>`;
    if (!v.length) return `<section class="tv-band"><div class="wrap">${head}
      <a class="tv-promo" href="${esc(yt)}" target="_blank" rel="noopener"><span class="tp-img"><img src="${BASE}assets/img/brand/youtube/kavora-youtube-banner-2560x1440.jpg" alt="Kavora News YouTube" loading="lazy"></span>
        <span class="tp-body"><span class="tp-play">${I.play}</span><b>@kavoranewstv</b><span class="tp-txt">${t("tvText")}</span><span class="tp-cta">YouTube ${I.arrow}</span></span></a></div></section>`;
    const [big, ...rest] = v;
    return `<section class="tv-band"><div class="wrap">${head}<div class="tv-grid">
      <button class="tv-main vplay" data-yt="${esc(big.youtube_id)}" data-title="${esc(big.title)}"><span class="thumb"><img src="${esc(big.thumbnail || ytThumb(big.youtube_id))}" alt="" loading="lazy"></span><span class="tp-play">${I.play}</span><b>${esc(big.title)}</b></button>
      <div class="tv-list">${rest.map((x) => `<button class="tv-item vplay" data-yt="${esc(x.youtube_id)}" data-title="${esc(x.title)}"><span class="thumb"><img src="${esc(x.thumbnail || ytThumb(x.youtube_id))}" alt="" loading="lazy"><span class="mini-play">${I.play}</span></span><b>${esc(x.title)}</b></button>`).join("")}
        ${VIDS.length > 5 ? `<a class="tv-more" href="${BASE}?cat=videos">${t("watchAll")}</a>` : ""}</div></div></div></section>`;
  }
  function appBand() {
    return `<section class="app-band"><img src="${BASE}assets/img/apple-touch-icon.png" alt="" width="64" height="64">
      <div><b>${t("appTitle")}</b><p>${t("appText")}</p></div>
      <div class="ab-act"><button class="btn" id="abInstall" hidden>${t("installBtn")}</button>${socialLinks()}</div></section>`;
  }
  function bindAppBand() {
    const b = $("#abInstall"); if (!b) return;
    const show = () => { if (deferredInstall) b.hidden = false; };
    show(); addEventListener("beforeinstallprompt", () => setTimeout(show, 0));
    b.onclick = async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice.catch(() => {}); deferredInstall = null; b.hidden = true; };
  }

  function renderVideos(main) {
    const v = vpool();
    document.title = `${t("videoNews")} — Kavora News`;
    main.innerHTML = `<div class="wrap"><div class="layout"><div>
      <div class="page-title"><div><h1>${t("videoNews")}</h1></div><span class="time-pill">${v.length}</span></div>
      ${v.length ? `<div class="grid vgrid">${v.map(vCard).join("")}</div>` : `<div class="empty"><b>🎬</b><strong>${t("noVideos")}</strong></div>`}
      ${SITE.social.youtube ? `<div class="load-more"><a class="btn" href="${esc(SITE.social.youtube)}" target="_blank" rel="noopener">${t("ytSub")}</a></div>` : ""}
      </div><aside class="sidebar">${sidebarHTML(pool())}</aside></div></div>`;
  }

  /* Dynamic article page (read.html?s=slug) — for stories published in Studio
     before the next static build has finished. */
  async function renderRead(main) {
    const slug = params.get("s") || "";
    const known = all().find((i) => i.slug === slug);
    if (known && !known.url.startsWith("read.html")) { location.replace(BASE + known.url); return; }
    let a = null;
    try { a = (await fetch(`${SB.url}/functions/v1/api/articles/${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : null)))?.data; } catch {}
    if (!a) { main.innerHTML = `<div class="wrap"><div class="empty"><b>🗞️</b><strong>${t("notFound")}</strong><br><br><a class="btn" href="${BASE}">← Kavora News</a></div></div>`; return; }
    document.documentElement.lang = a.lang; document.body.dataset.cat = a.category; document.body.dataset.slug = a.slug;
    document.title = `${a.title} | Kavora News`;
    const L = (k) => (T[a.lang] || T.si)[k];
    const fig = a.youtube_id ? `<figure class="article-hero video-hero"><div class="yt-frame"><iframe src="https://www.youtube-nocookie.com/embed/${esc(a.youtube_id)}?rel=0" title="${esc(a.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div></figure>`
      : a.image_url ? `<figure class="article-hero"><img src="${esc(a.image_url)}" alt="${esc(a.title)}">${a.image_caption ? `<figcaption>${esc(a.image_caption)}</figcaption>` : ""}</figure>` : "";
    main.innerHTML = `<div class="wrap"><div class="article-wrap"><article class="article">
      <nav class="crumbs"><a href="${BASE}">${esc(L("home"))}</a><span>›</span><a href="${BASE}?cat=${esc(a.category)}">${esc(L(a.category) || a.category)}</a></nav>
      <a class="cat-tag" href="${BASE}?cat=${esc(a.category)}">${esc(L(a.category) || a.category)}</a>
      <h1>${esc(a.title)}</h1>${a.summary ? `<p class="lede">${esc(a.summary)}</p>` : ""}
      <div class="byline"><div class="who"><div class="av">${esc((a.author_name || "K")[0].toUpperCase())}</div><div><b>${esc(a.author_name)}</b><span><time datetime="${esc(a.published_at)}" data-full>${esc(a.published_at)}</time></span></div></div>
        <div class="share"><button class="cp" aria-label="Copy link"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg></button></div></div>
      ${fig}<div class="prose">${a.body_html}</div>
      <div class="article-foot"><a class="btn ghost" href="${BASE}">← Kavora News</a></div><section id="readNext"></section>
      </article><aside class="sidebar" id="articleSide"></aside></div></div>`;
    renderArticleExtras(); renderArticleSide(); countView(a.slug);
  }

  function countView(slug) {
    if (!slug || store.get("kn-v-" + slug)) return;
    store.set("kn-v-" + slug, "1");
    fetch(`${SB.url}/rest/v1/rpc/increment_view`, { method: "POST", headers: { apikey: SB.key, "Content-Type": "application/json" }, body: JSON.stringify({ p_slug: slug }), keepalive: true }).catch(() => {});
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
    const cat = document.body.dataset.cat; if (cat) document.body.style.setProperty("--c", `var(--c-${cat}, var(--brand))`);
    const prose = $(".article .prose");
    if (prose && !$(".end-card")) {
      const aL = document.documentElement.lang === "en" ? "en" : "si", L = (k) => T[aL][k];
      prose.insertAdjacentHTML("afterend", `<div class="end-mark"><span>${L("endOfStory")}</span></div>
        ${SITE.social.youtube ? `<a class="end-card" href="${esc(SITE.social.youtube)}" target="_blank" rel="noopener"><span class="ec-ic">${I.youtube}</span><span><b>${L("tv")}</b><small>${L("tvText")}</small></span><span class="tv-btn">${L("subscribe")}</span></a>` : ""}`);
    }
    mountArticleTools(); mountComments();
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
      ${mostReadWidget(aLang)}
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
        const sig = (x) => (x.items || []).map((i) => i.id).join();
        const before = sig(ARTS), prevA = ARTS, prevV = VIDS;
        await loadData(true);
        const changed = sig(ARTS) !== before;
        const fresh = ARTS, freshV = VIDS; ARTS = prevA; VIDS = prevV;   // apply only when the reader clicks
        if (changed && page === "home") {
          let p = $(".new-pill");
          if (!p) {
            p = document.createElement("button"); p.className = "new-pill"; document.body.append(p);
            p.addEventListener("click", () => { p.classList.remove("show"); ARTS = p._a; VIDS = p._v; render(); scrollTo({ top: 0, behavior: "smooth" }); });
          }
          p._a = fresh; p._v = freshV;
          p.textContent = t("newStories"); p.classList.add("show");
        }
      } catch {}
      $$("time[datetime]:not([data-full])").forEach((el) => (el.textContent = ago(el.getAttribute("datetime"))));
    }, 3 * 60 * 1000);
  }

  /* ---------- 11. Boot ---------- */
  let first = true;
  function render() {
    if (page !== "article" && page !== "read") document.documentElement.lang = lang;
    renderHeader(); renderFooter();
    const main = $("#main");
    if (page === "home") curCat === "videos" ? renderVideos(main) : (params.get("q") || curCat) ? renderList(main) : renderHome(main);
    else if (page === "article") { if (first) { renderArticleExtras(); countView(document.body.dataset.slug); } renderArticleSide(); }
    else if (page === "read") { if (first) renderRead(main); else renderArticleSide(); }
    renderTicker();
    $$("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
    first = false;
  }

  (async () => {
    renderHeader(); renderFooter();
    if (page === "home" || page === "read") skeleton($("#main"));
    if (!navigator.onLine) toast(t("offline"));
    await loadData();
    render();
    watchForUpdates();
  })();

  if ("serviceWorker" in navigator && location.hostname !== "localhost") {
    addEventListener("load", () => navigator.serviceWorker.register(`${BASE}sw.js`).catch(() => {}));
  }
})();
