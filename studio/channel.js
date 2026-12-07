/* ==========================================================
   Kavora Studio — YouTube channel manager  (#/channel)
   Full control of @kavoranewstv through the YouTube Data API v3:
   overview & health · banner designer · profile · watermark ·
   description/keywords/country/language/trailer · videos (edit,
   privacy, schedule, thumbnails, playlists, delete) · playlists ·
   thumbnail maker.
   Uses window.KV (exported by studio.js).
   ========================================================== */
(() => {
  "use strict";
  const K = () => window.KV;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => K().esc(s);
  const toast = (m, t) => K().toast(m, t);

  const KIT = "/assets/img/brand/youtube";
  const LOGO_DARK = "/assets/img/brand/kavora-logo-horizontal-dark.svg";
  const LOGO_LIGHT = "/assets/img/brand/kavora-logo-horizontal.svg";
  const LOGO_RATIO = 671 / 110;
  const C = { red: "#C8102E", navy: "#0B1F3A", gold: "#F2B705", dred: "#8E0B20" };
  const COUNTRIES = [["LK", "Sri Lanka"], ["IN", "India"], ["AE", "United Arab Emirates"], ["QA", "Qatar"], ["SA", "Saudi Arabia"], ["KW", "Kuwait"], ["IT", "Italy"], ["KR", "South Korea"], ["JP", "Japan"], ["AU", "Australia"], ["NZ", "New Zealand"], ["GB", "United Kingdom"], ["US", "United States"], ["CA", "Canada"]];
  const LANGS = [["si", "සිංහල · Sinhala"], ["en", "English"], ["ta", "தமிழ் · Tamil"]];
  const CATEGORIES = [["25", "News & Politics"], ["22", "People & Blogs"], ["17", "Sports"], ["28", "Science & Technology"], ["24", "Entertainment"], ["27", "Education"], ["19", "Travel & Events"], ["10", "Music"]];
  const TABS = [["overview", "📊 Overview"], ["branding", "🎨 Branding"], ["details", "✍️ Details"], ["videos", "🎬 Videos"], ["playlists", "📂 Playlists"], ["thumbs", "🖼 Thumbnail maker"]];
  const DEFAULT_TAGS = "Kavora News, කවෝරා පුවත්, Sri Lanka news, Sinhala news, ශ්‍රී ලංකා පුවත්, සිංහල පුවත්, lanka news, news sinhala, අද පුවත්";

  const S = { ch: null, uploads: null, upNext: null, playlists: null, tab: "overview" };

  /* ---------------- helpers ---------------- */
  const nf = (n) => { n = Number(n); if (!isFinite(n)) return "—"; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n); };
  const dur = (iso) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || ""); if (!m) return ""; const h = +m[1] || 0, mi = +m[2] || 0, se = +m[3] || 0; return (h ? `${h}:${String(mi).padStart(2, "0")}` : mi) + ":" + String(se).padStart(2, "0"); };
  const bannerFull = (u, w = 1280) => (u ? `${u}=w${w}-fcrop64=1,00000000ffffffff-k-c0xffffffff-no-nd-rj` : "");
  const chUrl = () => `https://www.youtube.com/channel/${S.ch.id}`;
  const studioUrl = (p = "") => `https://studio.youtube.com/channel/${S.ch.id}${p}`;
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast("Copied ✓", "ok"); } catch { prompt("Copy this:", t); } };
  const wide = (m, w = 1100) => { $(".modal-box", m).style.width = `min(${w}px,100%)`; return m; };
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => rej(new Error("Couldn't load image")); i.src = src; });
  const fileImg = (file) => new Promise((res, rej) => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Not an image file")); i.src = u; });
  const toBlob = (cv, type = "image/jpeg", q = 0.92) => new Promise((res) => cv.toBlob(res, type, q));
  const download = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  function cover(ctx, img, W, H, zoom = 1, ox = 0.5, oy = 0.5) {
    const r = Math.max(W / img.width, H / img.height) * zoom, w = img.width * r, h = img.height * r;
    ctx.drawImage(img, (W - w) * ox, (H - h) * oy, w, h);
  }
  function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  async function fonts() {
    try { await Promise.all([document.fonts.load('700 50px "Noto Sans Sinhala"', "ශ්‍රී ලංකා"), document.fonts.load('800 40px "Inter"', "Kavora"), document.fonts.load('600 20px "Inter"', "A")]); } catch {}
  }
  async function fitToBlob(img, W, H, maxBytes, type = "image/jpeg") {
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"); ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); cover(ctx, img, W, H);
    for (const q of [0.92, 0.85, 0.78, 0.7, 0.6]) { const b = await toBlob(cv, type, q); if (b.size <= maxBytes) return b; }
    throw new Error("Image is too large even after compression");
  }

  /* ---------------- YouTube API ---------------- */
  async function tok() {
    const k = K(), cid = k.SETTINGS.youtube?.google_client_id;
    if (!cid) throw Object.assign(new Error("No Google OAuth Client ID — add it in Settings → YouTube"), { code: "NO_CLIENT" });
    return k.googleToken(cid, k.YT_FULL);
  }
  async function api(path, opts) { const t = await tok(); return K().ytApi(t, path, opts); }
  function errHtml(e) {
    const m = String(e?.message || e || "Unknown error");
    if (m === "API_DISABLED") return `<b>YouTube Data API v3 is not enabled</b> in Google Cloud. <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com?project=kavoranewslk" target="_blank">Open it → click ENABLE</a>, wait 2 minutes, then try again.`;
    if (e?.status === 401) return `Google session expired. <a href="#" data-reconnect>Connect again</a>.`;
    if (e?.reason === "quotaExceeded" || /quota/i.test(m)) return `Today's free YouTube API quota is used up. It resets every day around <b>1:30 PM Sri Lanka time</b>.`;
    if (e?.reason === "insufficientPermissions" || /insufficient/i.test(m)) return `Google permission missing. <a href="#" data-reconnect>Connect again</a> and tick <b>all</b> checkboxes on the Google screen.`;
    if (/thumbnail/i.test(m) && (e?.status === 403 || /permission/i.test(m))) return `Custom thumbnails need a <b>verified channel</b>. Verify with your phone at <a href="https://www.youtube.com/verify" target="_blank">youtube.com/verify</a> (2 min), then try again.`;
    if (/bannerExternalUrl|banner/i.test(m) && /invalid|size|dimension/i.test(m)) return `YouTube rejected the banner image: ${esc(m)} — use a 16:9 image, at least 2048×1152, under 6 MB.`;
    return esc(m);
  }
  const errToast = (e) => toast(String(errHtml(e)).replace(/<[^>]+>/g, ""), "bad");
  function bindReconnect(el) {
    $$("[data-reconnect]", el).forEach((a) => a.onclick = async (ev) => { ev.preventDefault(); K().dropTokens(); try { await tok(); window.KVChannel(S.tab); } catch (e) { errToast(e); } });
  }

  async function loadChannel() {
    const r = await api("channels?part=snippet,statistics,brandingSettings,contentDetails,status&mine=true");
    S.ch = r.items?.[0] || null;
    if (!S.ch) throw new Error("This Google account has no YouTube channel. Disconnect and sign in with kavoranewslkofficial@gmail.com.");
  }
  async function loadPlaylists(force) {
    if (S.playlists && !force) return S.playlists;
    const out = []; let page = "";
    do {
      const r = await api(`playlists?part=snippet,status,contentDetails&mine=true&maxResults=50${page ? `&pageToken=${page}` : ""}`);
      out.push(...(r.items || [])); page = r.nextPageToken || "";
    } while (page && out.length < 200);
    return (S.playlists = out);
  }
  async function loadUploads(more = false) {
    if (S.uploads && !more) return S.uploads;
    const up = S.ch.contentDetails?.relatedPlaylists?.uploads;
    if (!more) { S.uploads = []; S.upNext = null; }
    if (!up || (+S.ch.statistics?.videoCount === 0 && !more)) return S.uploads;
    let pi;
    try { pi = await api(`playlistItems?part=contentDetails&maxResults=50&playlistId=${up}${more && S.upNext ? `&pageToken=${S.upNext}` : ""}`); }
    catch (e) { if (e.status === 404) return S.uploads; throw e; }
    S.upNext = pi.nextPageToken || null;
    const ids = (pi.items || []).map((x) => x.contentDetails.videoId);
    if (ids.length) {
      const v = await api(`videos?part=snippet,status,statistics,contentDetails&id=${ids.join(",")}&maxResults=50`);
      const byId = Object.fromEntries((v.items || []).map((x) => [x.id, x]));
      S.uploads.push(...ids.map((id) => byId[id]).filter(Boolean));
    }
    return S.uploads;
  }
  async function saveBranding({ channel = {}, image } = {}) {
    const bs = S.ch.brandingSettings || {};
    const body = { id: S.ch.id, brandingSettings: { channel: { ...(bs.channel || {}), ...channel } } };
    for (const k of Object.keys(body.brandingSettings.channel)) if (body.brandingSettings.channel[k] === null || body.brandingSettings.channel[k] === "") delete body.brandingSettings.channel[k];
    const im = { ...(bs.image || {}), ...(image || {}) };
    if (Object.keys(im).length) body.brandingSettings.image = im;
    const r = await api("channels?part=brandingSettings", { method: "PUT", body: JSON.stringify(body) });
    S.ch.brandingSettings = r.brandingSettings || body.brandingSettings;
    return r;
  }
  async function applyBanner(blob) {
    if (blob.size > 6 * 1048576) throw new Error("Banner must be under 6 MB");
    const b = await api("channelBanners/insert?uploadType=media", { method: "POST", upload: true, body: blob, headers: { "Content-Type": blob.type || "image/jpeg" } });
    if (!b.url) throw new Error("YouTube didn't return a banner URL");
    await saveBranding({ image: { bannerExternalUrl: b.url } });
    return b.url;
  }
  async function setThumbnail(videoId, blob) {
    if (blob.size > 2 * 1048576) throw new Error("Thumbnail must be under 2 MB");
    return api(`thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`, { method: "POST", upload: true, body: blob, headers: { "Content-Type": blob.type || "image/jpeg" } });
  }

  /* =====================================================
     PAGE
     ===================================================== */
  window.addEventListener("kv-channel-changed", () => { if (location.hash.startsWith("#/channel")) window.KVChannel(S.tab); });

  window.KVChannel = async function (arg) {
    const k = K(), v = k.view();
    if (arg && TABS.some(([t]) => t === arg)) S.tab = arg;
    const cid = k.SETTINGS.youtube?.google_client_id;
    if (!cid) {
      v.innerHTML = `<div class="card ch-connect"><div class="ch-yt">▶</div><h2>Connect your YouTube channel</h2>
        <p class="muted">Add your <b>Google OAuth Client ID</b> in Settings first (one-time setup).</p>
        <a class="btn primary" href="#/settings">Open Settings</a></div>`;
      return;
    }
    if (!k.hasToken()) {
      v.innerHTML = `<div class="card ch-connect"><div class="ch-yt">▶</div>
        <h2>Manage <span style="color:#ff0033">@kavoranewstv</span> from Studio</h2>
        <p class="muted">Banner · profile · watermark · description · keywords · videos · thumbnails · playlists — all in one place.</p>
        <button class="btn yt" id="chConnect" style="font-size:16px;padding:12px 22px">Connect with Google</button>
        <ol class="ch-steps small">
          <li>Choose <b>kavoranewslkofficial@gmail.com</b> (the channel owner).</li>
          <li>If Google says “<i>Google hasn't verified this app</i>” → click <b>Continue</b> (it's your own app).</li>
          <li>Tick <b>all</b> permissions → <b>Continue</b>. You stay connected until you close the browser tab.</li>
        </ol></div>`;
      $("#chConnect").onclick = async () => { try { await tok(); window.KVChannel(S.tab); } catch (e) { errToast(e); } };
      return;
    }
    v.innerHTML = `<div class="empty"><span class="spin sm"></span> Loading channel…</div>`;
    try { await loadChannel(); }
    catch (e) {
      v.innerHTML = `<div class="card"><h3>Couldn't load the channel</h3><div class="note">${errHtml(e)}</div>
        <div class="row"><button class="btn" id="chRetry">↻ Retry</button><button class="btn ghost" id="chOut2">Disconnect Google</button></div></div>`;
      bindReconnect(v);
      $("#chRetry").onclick = () => window.KVChannel(S.tab);
      $("#chOut2").onclick = () => { K().dropTokens(); window.KVChannel(S.tab); };
      return;
    }
    renderShell();
  };

  function renderShell() {
    const c = S.ch, sn = c.snippet, st = c.statistics || {}, ban = c.brandingSettings?.image?.bannerExternalUrl;
    const expected = K().SETTINGS.youtube?.channel_id;
    K().view().innerHTML = `
      ${expected && expected !== c.id ? `<div class="note">⚠ You're connected to <b>${esc(sn.title)}</b>, not the channel saved in Settings (<code>${esc(expected)}</code>). <a href="#" id="chSwitch">Switch Google account</a></div>` : ""}
      <div class="card ch-hero">
        <div class="ch-banner" style="${ban ? `background-image:url('${esc(bannerFull(ban, 2120))}')` : ""}">${ban ? "" : `<span>No banner yet — <a href="#" data-goto="branding">add one</a></span>`}</div>
        <div class="ch-id">
          <img class="ch-av" src="${esc(sn.thumbnails?.high?.url || sn.thumbnails?.default?.url || "")}" alt="" onerror="this.onerror=null;this.src='/assets/img/brand/youtube/kavora-youtube-profile-icon-800.png';this.style.opacity=.35">
          <div class="ch-meta"><h2>${esc(sn.title)}</h2>
            <div class="muted small">${esc(sn.customUrl || "")} · <b>${nf(st.subscriberCount)}</b> subscribers · <b>${nf(st.videoCount)}</b> videos · <b>${nf(st.viewCount)}</b> views</div></div>
          <div class="ch-acts">
            <button class="btn yt" id="chUp">⬆ Upload video</button>
            <a class="btn" href="${chUrl()}" target="_blank">View channel ↗</a>
            <a class="btn" href="${studioUrl()}" target="_blank">YouTube Studio ↗</a>
            <button class="btn ghost sm" id="chOut" title="Disconnect Google account">⏏</button>
          </div>
        </div>
      </div>
      <nav class="ch-tabs" id="chTabs">${TABS.map(([t, l]) => `<button data-t="${t}" class="${t === S.tab ? "on" : ""}">${l}</button>`).join("")}</nav>
      <div id="chBody"></div>`;
    $$("#chTabs button").forEach((b) => b.onclick = () => openTab(b.dataset.t));
    $$("[data-goto]").forEach((a) => a.onclick = (e) => { e.preventDefault(); openTab(a.dataset.goto); });
    $("#chUp").onclick = () => K().uploadDialog({ onDone: () => { S.uploads = null; setTimeout(() => window.KVChannel("videos"), 1500); } });
    $("#chOut").onclick = () => { K().dropTokens(); sessionStorage.removeItem("kv-gok"); S.ch = S.uploads = S.playlists = null; toast("Google disconnected", "ok"); window.KVChannel(); };
    if ($("#chSwitch")) $("#chSwitch").onclick = (e) => { e.preventDefault(); K().dropTokens(); sessionStorage.removeItem("kv-gok"); window.KVChannel(); };
    openTab(S.tab);
  }

  async function openTab(t) {
    S.tab = t;
    history.replaceState(null, "", `#/channel/${t}`);
    $$("#chTabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
    const body = $("#chBody"); if (!body) return;
    body.innerHTML = `<div class="empty"><span class="spin sm"></span></div>`;
    try { await ({ overview: Overview, branding: Branding, details: Details, videos: Videos, playlists: Playlists, thumbs: ThumbsTab })[t](body); }
    catch (e) { body.innerHTML = `<div class="card"><div class="note">${errHtml(e)}</div><button class="btn" id="chTabRetry">↻ Retry</button></div>`; bindReconnect(body); $("#chTabRetry").onclick = () => openTab(t); }
  }

  /* =====================================================
     OVERVIEW
     ===================================================== */
  async function Overview(body) {
    const [pls, ups] = await Promise.all([loadPlaylists().catch(() => []), loadUploads().catch(() => [])]);
    const c = S.ch, bc = c.brandingSettings?.channel || {}, img = c.brandingSettings?.image || {};
    const avUrl = c.snippet.thumbnails?.default?.url || "";
    const checks = [
      { ok: !!img.bannerExternalUrl, t: "Channel banner", s: "Banner එක", go: "branding" },
      { ok: avUrl && !/\/ytc\//.test(avUrl), t: "Profile picture", s: "Profile picture එක", go: "branding" },
      { ok: /^kavora\s+news$/i.test(c.snippet.title.trim()), t: `Channel name “Kavora News”`, s: `දැන් තියෙන්නේ: ${c.snippet.title}`, go: "details" },
      { ok: (bc.description || "").length >= 150, t: "Channel description", s: "Description එක", go: "details" },
      { ok: !!bc.keywords, t: "Search keywords", s: "Keywords", go: "details" },
      { ok: bc.country === "LK", t: "Country · Sri Lanka", s: "රට", go: "details" },
      { ok: !!bc.defaultLanguage, t: "Channel language", s: "භාෂාව", go: "details" },
      { ok: pls.length >= 3, t: "Playlists (3 or more)", s: `දැනට ${pls.length}`, go: "playlists" },
      { ok: +c.statistics?.videoCount > 0, t: "First video uploaded", s: "පළමු වීඩියෝව", go: "upload" },
      { ok: !!bc.unsubscribedTrailer, t: "Channel trailer for new visitors", s: "Trailer එක", go: "details" },
    ];
    const done = checks.filter((x) => x.ok).length, pct = Math.round((done / checks.length) * 100);
    const col = pct >= 80 ? "var(--ok)" : pct >= 50 ? "var(--warn)" : "var(--red)";
    body.innerHTML = `
      <div class="cols">
        <div class="card">
          <h3>Channel health <span class="muted small">${done}/${checks.length} done</span></h3>
          <div class="ch-score"><div class="ring" style="--p:${pct};--c:${col}"><b>${pct}%</b></div>
            <div><p style="margin:0 0 10px">${pct === 100 ? "🎉 Your channel is fully set up!" : "Fix the red items to make the channel look professional and rank better in search."}</p>
              <button class="btn yt" id="ovFix">⚡ Auto-fix with Kavora branding</button>
              <p class="muted small" style="margin:8px 0 0">Banner · description · keywords · country · language · watermark · playlists</p></div></div>
          <ul class="ch-checks">${checks.map((x) => `<li class="${x.ok ? "ok" : "no"}"><i>${x.ok ? "✓" : "✕"}</i><div><b>${esc(x.t)}</b><span class="muted small">${esc(x.s)}</span></div>
            ${x.ok ? "" : `<button class="btn sm" data-go="${x.go}">Fix →</button>`}</li>`).join("")}</ul>
        </div>
        <div>
          <div class="card"><h3>Latest videos <button class="btn sm ghost" data-go="videos">All →</button></h3>
            ${ups.length ? `<ul class="list">${ups.slice(0, 6).map((v) => `<li><img class="thumb" src="${esc(v.snippet.thumbnails?.medium?.url || "")}" alt=""><a href="https://youtu.be/${esc(v.id)}" target="_blank">${esc(v.snippet.title)}</a><span class="muted small">👁 ${nf(v.statistics?.viewCount)}</span>${privPill(v)}</li>`).join("")}</ul>`
              : `<div class="empty" style="padding:24px"><b>🎬</b>No videos yet<br><button class="btn yt" style="margin-top:12px" data-go="upload">⬆ Upload your first video</button></div>`}
          </div>
          <div class="card"><h3>Only in YouTube Studio</h3>
            <p class="muted small" style="margin-top:-6px">YouTube doesn't let apps change these. Copy → paste (1 minute):</p>
            ${manualRows()}
          </div>
        </div>
      </div>`;
    $$("[data-go]", body).forEach((b) => b.onclick = () => (b.dataset.go === "upload" ? $("#chUp").click() : openTab(b.dataset.go)));
    bindCopy(body);
    $("#ovFix").onclick = () => K().ytSetupDialog();
  }
  function manualRows() {
    const site = K().CFG.site, email = K().SETTINGS.site?.email || "kavoranewslkofficial@gmail.com";
    const rows = [
      ["Name", "Kavora News", studioUrl("/editing/details")],
      ["Profile picture", "kavora-youtube-profile-800.png", studioUrl("/editing/images"), `${KIT}/kavora-youtube-profile-800.png`],
      ["Link · Website", site, studioUrl("/editing/details")],
      ["Contact email", email, studioUrl("/editing/details")],
    ];
    return `<div class="ch-manual">${rows.map(([l, val, url, dl]) => `<div><span class="muted small">${l}</span><code>${esc(val)}</code>
      ${dl ? `<a class="btn sm" href="${dl}" download>⬇</a>` : `<button class="btn sm" data-copy="${esc(val)}">Copy</button>`}<a class="btn sm ghost" href="${url}" target="_blank">Open ↗</a></div>`).join("")}</div>`;
  }
  const bindCopy = (el) => $$("[data-copy]", el).forEach((b) => b.onclick = () => copy(b.dataset.copy));
  function privPill(v) {
    const s = v.status || {};
    if (s.uploadStatus && s.uploadStatus !== "processed") return `<span class="pv proc">⏳ ${esc(s.uploadStatus)}</span>`;
    if (s.privacyStatus === "private" && s.publishAt) return `<span class="pv sched" title="${esc(K().fmt(s.publishAt))}">🕒 scheduled</span>`;
    return `<span class="pv ${esc(s.privacyStatus)}">${s.privacyStatus === "public" ? "🌐" : s.privacyStatus === "unlisted" ? "🔗" : "🔒"} ${esc(s.privacyStatus || "")}</span>`;
  }

  /* =====================================================
     BRANDING
     ===================================================== */
  async function Branding(body) {
    const c = S.ch, ban = c.brandingSettings?.image?.bannerExternalUrl, av = c.snippet.thumbnails?.high?.url;
    body.innerHTML = `
      <div class="card">
        <h3>Channel banner <span class="muted small">2560 × 1440 · shows differently on TV, desktop and phone</span></h3>
        <div class="bn-wrap">
          <div>
            <div class="bn-prev" data-mode="desk" id="bnPrev">${ban ? `<img src="${esc(bannerFull(ban, 1280))}" alt="Current banner">` : `<div class="bn-none">No banner yet</div>`}<i class="g-desk"></i><i class="g-safe"></i></div>
            <div class="seg" id="bnSeg"><button data-m="tv">📺 TV</button><button data-m="desk" class="on">🖥 Desktop</button><button data-m="mob">📱 Phone</button></div>
          </div>
          <div class="bn-side">
            <button class="btn yt block" id="bnDesign">🎨 Design a banner</button>
            <button class="btn dark block" id="bnKit">✨ Use Kavora banner</button>
            <label class="btn block" style="margin:0">⬆ Upload my own image<input type="file" id="bnFile" accept="image/png,image/jpeg" hidden></label>
            <a class="btn ghost block" href="${KIT}/kavora-youtube-banner-2560x1440.png" download>⬇ Download Kavora banner</a>
            <p class="muted small">Keep important text inside the <b style="color:#b8860b">gold box</b> — that's what phones show.</p>
            <div id="bnMsg"></div>
          </div>
        </div>
      </div>

      <div class="cols">
        <div class="card">
          <h3>Profile picture</h3>
          <div class="pf-row">
            <figure><img src="${esc(av || "")}" alt=""><figcaption>Now</figcaption></figure>
            <span class="arrow">→</span>
            <figure><img src="${KIT}/kavora-youtube-profile-800.png" alt=""><figcaption><a href="${KIT}/kavora-youtube-profile-800.png" download>⬇ Kavora (TV)</a></figcaption></figure>
            <figure><img src="${KIT}/kavora-youtube-profile-icon-800.png" alt=""><figcaption><a href="${KIT}/kavora-youtube-profile-icon-800.png" download>⬇ Kavora (badge)</a></figcaption></figure>
          </div>
          <div class="note info" style="margin:12px 0 0">YouTube doesn't allow apps to change the profile picture. Download one above → <a href="${studioUrl("/editing/images")}" target="_blank">YouTube Studio → Customization → Branding → Picture → Change</a> → Publish.</div>
        </div>

        <div class="card">
          <h3>Video watermark <span class="muted small">subscribe button on every video</span></h3>
          <div class="wm-prev" id="wmPrev"><img class="bgv" src="${KIT}/kavora-thumbnail-example.png" alt=""><img class="wm" id="wmImg" src="${KIT}/kavora-youtube-watermark-150.png" alt=""></div>
          <div class="grid2" style="margin-top:12px">
            <label>Show<select id="wmTime"><option value="all">Entire video</option><option value="end">Last 15 seconds</option><option value="start">First 15 seconds</option></select></label>
            <label>Position<select id="wmPos"><option value="bottomRight">Bottom right</option><option value="topRight">Top right</option><option value="bottomLeft">Bottom left</option><option value="topLeft">Top left</option></select></label>
          </div>
          <label class="small">Custom image (optional, square PNG, under 1 MB)<input type="file" id="wmFile" accept="image/png,image/jpeg"></label>
          <div class="row"><button class="btn primary" id="wmSet">💧 Set watermark</button><button class="btn danger" id="wmDel">Remove</button></div>
          <div id="wmMsg"></div>
        </div>
      </div>`;

    // banner preview modes
    $$("#bnSeg button").forEach((b) => b.onclick = () => { $("#bnPrev").dataset.mode = b.dataset.m; $$("#bnSeg button").forEach((x) => x.classList.toggle("on", x === b)); });
    const bnMsg = (h, cls = "info") => ($("#bnMsg").innerHTML = h ? `<div class="note ${cls}">${h}</div>` : "");
    const doBanner = async (getBlob, btn) => {
      const old = btn?.textContent; if (btn) { btn.disabled = true; btn.textContent = "Uploading…"; }
      bnMsg("⏳ Uploading banner to YouTube…");
      try { await applyBanner(await getBlob()); bnMsg("✅ Banner updated! YouTube may take a few minutes to show it everywhere.", "info"); toast("Banner updated ✓", "ok"); setTimeout(() => window.KVChannel("branding"), 1200); }
      catch (e) { bnMsg(errHtml(e), ""); bindReconnect($("#bnMsg")); }
      finally { if (btn) { btn.disabled = false; btn.textContent = old; } }
    };
    $("#bnKit").onclick = (e) => doBanner(() => fetch(`${KIT}/kavora-youtube-banner-2560x1440.jpg`).then((r) => r.blob()), e.currentTarget);
    $("#bnFile").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const im = await fileImg(f);
        if (im.width < 2048 || im.height < 1152) { if (!confirm(`This image is ${im.width}×${im.height}. YouTube needs at least 2048×1152 — it will look blurry. Continue anyway?`)) return; }
        doBanner(() => fitToBlob(im, 2560, 1440, 6 * 1048576), null);
      } catch (er) { errToast(er); }
    };
    $("#bnDesign").onclick = () => bannerDesigner();

    // watermark
    const wmImg = $("#wmImg"), prevPos = () => { wmImg.className = `wm ${$("#wmPos").value}`; };
    $("#wmPos").onchange = prevPos; prevPos();
    let wmBlob = null;
    $("#wmFile").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 1048576) { toast("Watermark must be under 1 MB", "bad"); e.target.value = ""; return; }
      wmBlob = f; wmImg.src = URL.createObjectURL(f);
    };
    const wmMsg = (h, cls = "info") => ($("#wmMsg").innerHTML = h ? `<div class="note ${cls}" style="margin-top:10px">${h}</div>` : "");
    $("#wmSet").onclick = async (e) => {
      const btn = e.currentTarget; btn.disabled = true;
      try {
        const img = wmBlob || (await fetch(`${KIT}/kavora-youtube-watermark-150.png`).then((r) => r.blob()));
        const t = $("#wmTime").value;
        const timing = t === "all" ? { type: "offsetFromStart", offsetMs: 0, durationMs: 0 } : t === "start" ? { type: "offsetFromStart", offsetMs: 0, durationMs: 15000 } : { type: "offsetFromEnd", offsetMs: 15000, durationMs: 15000 };
        const meta = { timing, position: { type: "corner", cornerPosition: $("#wmPos").value } };
        const boundary = "kv" + Math.random().toString(36).slice(2);
        const blob = new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: ${img.type || "image/png"}\r\n\r\n`, img, `\r\n--${boundary}--`]);
        await api(`watermarks/set?channelId=${S.ch.id}&uploadType=multipart`, { method: "POST", upload: true, body: blob, headers: { "Content-Type": `multipart/related; boundary=${boundary}` } });
        wmMsg("✅ Watermark set. It appears on all your videos (desktop & TV) within a few minutes."); toast("Watermark set ✓", "ok");
      } catch (er) { wmMsg(errHtml(er), ""); bindReconnect($("#wmMsg")); }
      finally { btn.disabled = false; }
    };
    $("#wmDel").onclick = async () => {
      if (!(await K().confirmBox("Remove watermark?", "The subscribe watermark will be removed from all videos.", "Remove"))) return;
      try { await api(`watermarks/unset?channelId=${S.ch.id}`, { method: "POST" }); wmMsg("Watermark removed."); }
      catch (er) { wmMsg(errHtml(er), ""); }
    };
  }

  /* ---------------- Banner designer ---------------- */
  async function bannerDesigner() {
    const handle = (S.ch.snippet.customUrl || "@kavoranewstv").replace(/^@?/, "@");
    const st = {
      bg: "kavora", tagline: "ශ්‍රී ලංකාවේ නවතම පුවත් — සිංහලෙන් සහ English",
      pills: "දිනපතා පුවත්, වීඩියෝ පුවත්, විශේෂාංග, ක්‍රීඩා, තාක්ෂණ",
      left: handle, right: K().CFG.site.replace(/^https?:\/\//, ""), logo: true, guides: true, custom: null, zoom: 1, ox: 0.5, oy: 0.5,
    };
    const m = wide(K().modal("🎨 Banner designer", `
      <div class="ds">
        <div class="ds-l">
          <label>Background<select id="dsBg"><option value="kavora">✨ Kavora light streaks</option><option value="navy">Navy studio</option><option value="crimson">Crimson</option><option value="custom">My own photo…</option></select></label>
          <label id="dsFileL" hidden>Photo<input type="file" id="dsFile" accept="image/*"></label>
          <div id="dsPos" hidden class="grid2"><label>Zoom<input type="range" id="dsZoom" min="1" max="2.5" step="0.05" value="1"></label><label>Up / down<input type="range" id="dsOy" min="0" max="1" step="0.01" value="0.5"></label></div>
          <label>Tagline<input type="text" id="dsTag" maxlength="70"></label>
          <label>Topic pills <span class="hint">comma separated — the first one is red</span><input type="text" id="dsPills"></label>
          <div class="grid2"><label>Left (desktop/TV)<input type="text" id="dsLeft"></label><label>Right (desktop/TV)<input type="text" id="dsRight"></label></div>
          <label class="check"><input type="checkbox" id="dsLogo" checked> Kavora News logo</label>
          <label class="check"><input type="checkbox" id="dsGuides" checked> Show safe-area guides (not exported)</label>
        </div>
        <div class="ds-r">
          <div class="bn-prev" data-mode="tv" id="dsPrev"><canvas id="dsCv" width="2560" height="1440"></canvas><i class="g-desk"></i><i class="g-safe"></i></div>
          <div class="seg" id="dsSeg"><button data-m="tv" class="on">📺 TV (full)</button><button data-m="desk">🖥 Desktop</button><button data-m="mob">📱 Phone</button></div>
          <div id="dsMsg"></div>
        </div>
      </div>`, { footer: `<button class="btn" data-x>Close</button><button class="btn" id="dsDl">⬇ Download</button><button class="btn yt" id="dsApply">✔ Apply to YouTube</button>` }));
    $("#dsTag", m).value = st.tagline; $("#dsPills", m).value = st.pills; $("#dsLeft", m).value = st.left; $("#dsRight", m).value = st.right;
    const cv = $("#dsCv", m), ctx = cv.getContext("2d");
    await fonts();
    const [bgKavora, logo] = await Promise.all([loadImg(`${KIT}/src/banner-bg.jpg`).catch(() => null), loadImg(LOGO_DARK).catch(() => null)]);

    function draw(guides) {
      const W = 2560, H = 1440;
      ctx.save(); ctx.clearRect(0, 0, W, H);
      if (st.bg === "custom" && st.custom) { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); cover(ctx, st.custom, W, H, st.zoom, st.ox, st.oy); ctx.fillStyle = "rgba(4,10,22,.35)"; ctx.fillRect(0, 0, W, H); }
      else if (st.bg === "crimson") { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#d4142f"); g.addColorStop(1, C.dred); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); stripes("rgba(255,255,255,.06)"); }
      else if (st.bg === "navy" || !bgKavora) { const g = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 1500); g.addColorStop(0, "#173b6e"); g.addColorStop(1, "#050d1a"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); stripes("rgba(242,183,5,.07)"); }
      else cover(ctx, bgKavora, W, H);
      // calm band behind the text
      const sh = ctx.createLinearGradient(0, 470, 0, 970); sh.addColorStop(0, "rgba(4,10,22,0)"); sh.addColorStop(0.25, "rgba(4,10,22,.55)"); sh.addColorStop(0.75, "rgba(4,10,22,.62)"); sh.addColorStop(1, "rgba(4,10,22,0)");
      ctx.fillStyle = sh; ctx.fillRect(0, 470, W, 500);

      const pills = st.pills.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 7);
      const LH = st.logo && logo ? 170 : 0, TH = st.tagline ? 62 : 0, PH = pills.length ? 56 : 0;
      const gaps = [LH && (TH || PH) ? 24 : 0, TH && PH ? 22 : 0];
      let y = 508 + (423 - (LH + TH + PH + gaps[0] + gaps[1])) / 2;
      ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
      if (LH) { const w = LH * LOGO_RATIO; ctx.drawImage(logo, (W - w) / 2, y, w, LH); y += LH + gaps[0]; }
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (TH) {
        let fs = 50; ctx.font = `700 ${fs}px "Noto Sans Sinhala", Inter, sans-serif`;
        while (ctx.measureText(st.tagline).width > 1480 && fs > 30) { fs -= 2; ctx.font = `700 ${fs}px "Noto Sans Sinhala", Inter, sans-serif`; }
        ctx.fillStyle = "#fff"; ctx.shadowBlur = 20; ctx.fillText(st.tagline, W / 2, y + TH / 2); y += TH + gaps[1];
      }
      if (PH) {
        ctx.shadowColor = "transparent";
        let fs = 30, padX = 24, gap = 18, widths, total;
        const measure = () => { ctx.font = `700 ${fs}px "Noto Sans Sinhala", Inter, sans-serif`; widths = pills.map((p, i) => ctx.measureText(p).width + padX * 2 + (i === 0 ? 30 : 0)); total = widths.reduce((a, b) => a + b, 0) + gap * (pills.length - 1); };
        measure(); while (total > 1500 && fs > 20) { fs -= 2; padX -= 1; measure(); }
        let x = (W - total) / 2;
        pills.forEach((p, i) => {
          rrect(ctx, x, y, widths[i], PH, PH / 2);
          if (i === 0) { ctx.fillStyle = C.red; ctx.fill(); } else { ctx.fillStyle = "rgba(255,255,255,.10)"; ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 2; ctx.stroke(); }
          let tx = x + widths[i] / 2;
          if (i === 0) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x + padX + 7, y + PH / 2, 7, 0, 7); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.beginPath(); ctx.arc(x + padX + 7, y + PH / 2, 13, 0, 7); ctx.fill(); tx += 15; }
          ctx.fillStyle = "#fff"; ctx.fillText(p, tx, y + PH / 2 + 1);
          x += widths[i] + gap;
        });
      }
      // side texts (desktop / TV only)
      ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
      const side = (label, text, right) => {
        if (!text) return;
        const ix = right ? W - 56 - 48 : 56, tx = right ? W - 56 - 48 - 16 : 56 + 58 + 16;
        if (right) { ctx.strokeStyle = C.gold; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ix + 24, 720, 21, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ix + 3, 720); ctx.lineTo(ix + 45, 720); ctx.stroke(); ctx.beginPath(); ctx.ellipse(ix + 24, 720, 9, 21, 0, 0, 7); ctx.stroke(); }
        else { ctx.fillStyle = "#FF0033"; rrect(ctx, ix, 699, 58, 42, 11); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(ix + 23, 709); ctx.lineTo(ix + 39, 720); ctx.lineTo(ix + 23, 731); ctx.closePath(); ctx.fill(); }
        ctx.textAlign = right ? "right" : "left"; ctx.textBaseline = "alphabetic";
        ctx.font = `600 22px Inter, sans-serif`; ctx.fillStyle = C.gold; if ("letterSpacing" in ctx) ctx.letterSpacing = "3px";
        ctx.fillText(label, tx, 708); if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
        ctx.font = `800 29px Inter, "Noto Sans Sinhala", sans-serif`; ctx.fillStyle = "#fff"; ctx.fillText(text, tx, 745);
      };
      side("SUBSCRIBE", st.left, false); side("WEBSITE", st.right, true);
      ctx.restore();
      if (guides) {
        ctx.save(); ctx.setLineDash([24, 16]); ctx.lineWidth = 5;
        ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.strokeRect(0, 508, W, 423);
        ctx.strokeStyle = C.gold; ctx.strokeRect(507, 508, 1546, 423);
        ctx.fillStyle = C.gold; ctx.font = "700 30px Inter"; ctx.textAlign = "left"; ctx.fillText("PHONE SAFE AREA", 520, 548);
        ctx.restore();
      }
    }
    function stripes(col) { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3; for (let i = -1440; i < 2560; i += 46) { ctx.beginPath(); ctx.moveTo(i, 1440); ctx.lineTo(i + 1440, 0); ctx.stroke(); } ctx.restore(); }
    const redraw = () => draw(st.guides);
    const sync = () => {
      st.bg = $("#dsBg", m).value; st.tagline = $("#dsTag", m).value.trim(); st.pills = $("#dsPills", m).value; st.left = $("#dsLeft", m).value.trim(); st.right = $("#dsRight", m).value.trim();
      st.logo = $("#dsLogo", m).checked; st.guides = $("#dsGuides", m).checked; st.zoom = +$("#dsZoom", m).value; st.oy = +$("#dsOy", m).value;
      $("#dsFileL", m).hidden = st.bg !== "custom"; $("#dsPos", m).hidden = st.bg !== "custom" || !st.custom;
      redraw();
    };
    $$("input,select", $(".ds-l", m)).forEach((el) => el.addEventListener(el.type === "range" || el.type === "text" ? "input" : "change", sync));
    $("#dsFile", m).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { st.custom = await fileImg(f); sync(); } catch (er) { errToast(er); } };
    $$("#dsSeg button", m).forEach((b) => b.onclick = () => { $("#dsPrev", m).dataset.mode = b.dataset.m; $$("#dsSeg button", m).forEach((x) => x.classList.toggle("on", x === b)); });
    const exportBlob = async () => { draw(false); const b = await toBlob(cv, "image/jpeg", 0.92); redraw(); return b; };
    $("#dsDl", m).onclick = async () => download(await exportBlob(), "kavora-youtube-banner.jpg");
    $("#dsApply", m).onclick = async (e) => {
      const btn = e.currentTarget; btn.disabled = true; btn.textContent = "Uploading…"; m.dataset.busy = "1";
      $("#dsMsg", m).innerHTML = `<div class="note info">⏳ Uploading banner to YouTube…</div>`;
      try { await applyBanner(await exportBlob()); delete m.dataset.busy; m.close(); toast("Banner updated on YouTube ✓", "ok"); window.KVChannel("branding"); }
      catch (er) { $("#dsMsg", m).innerHTML = `<div class="note">${errHtml(er)}</div>`; bindReconnect(m); }
      finally { delete m.dataset.busy; btn.disabled = false; btn.textContent = "✔ Apply to YouTube"; }
    };
    sync();
  }

  /* =====================================================
     DETAILS
     ===================================================== */
  const parseKw = (s) => { const out = []; String(s || "").replace(/"([^"]+)"|(\S+)/g, (_, a, b) => { const v = (a || b || "").trim(); if (v && !out.includes(v)) out.push(v); }); return out; };
  const joinKw = (arr) => arr.map((k) => (/\s/.test(k) ? `"${k}"` : k)).join(" ");

  async function Details(body) {
    const ups = await loadUploads().catch(() => []);
    const bc = S.ch.brandingSettings?.channel || {};
    let kws = parseKw(bc.keywords);
    const pubVids = ups.filter((v) => v.status?.privacyStatus === "public");
    body.innerHTML = `
      <div class="cols">
        <div class="card">
          <h3>Channel details <span class="row" style="gap:6px"><button class="btn sm" id="dtTpl">↺ Kavora template</button></span></h3>
          <label>Description <span class="hint" id="dtCnt"></span><textarea id="dtDesc" rows="12" maxlength="1000"></textarea></label>
          <label>Keywords <span class="hint">press Enter or comma to add · helps people find you in search</span>
            <div class="chips" id="dtChips"><input type="text" id="dtKw" placeholder="add keyword…"></div><span class="hint" id="dtKwCnt"></span></label>
          <div class="grid2">
            <label>Country<select id="dtCountry"><option value="">— not set —</option>${COUNTRIES.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
            <label>Channel language<select id="dtLang"><option value="">— not set —</option>${LANGS.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
          </div>
          <label>Channel trailer <span class="hint">auto-plays for people who haven't subscribed yet (public videos only)</span>
            <select id="dtTrailer"><option value="">— none —</option>${pubVids.map((v) => `<option value="${esc(v.id)}">${esc(v.snippet.title)}</option>`).join("")}</select></label>
          ${pubVids.length ? "" : `<p class="hint" style="margin-top:-6px">Upload a public video first to use it as a trailer.</p>`}
          <div class="row" style="justify-content:flex-end"><button class="btn primary" id="dtSave">💾 Save to YouTube</button></div>
          <div id="dtMsg"></div>
        </div>
        <div>
          <div class="card"><h3>Only in YouTube Studio</h3>
            <p class="muted small" style="margin-top:-6px">Name, handle, links and contact email can't be changed by apps. Copy → paste:</p>
            ${manualRows()}
            <div class="note info" style="margin:12px 0 0"><b>Links</b> also add: Facebook, TikTok, WhatsApp channel (when you have them) in <a href="${studioUrl("/editing/details")}" target="_blank">Basic info → Links</a>.</div>
          </div>
          <div class="card"><h3>Default upload settings</h3>
            <p class="muted small" style="margin-top:-6px">Studio already fills these in when you upload from here. For uploads in the YouTube app, set them once in <a href="https://studio.youtube.com/" target="_blank">YouTube Studio → Settings → Upload defaults</a>:</p>
            <div class="ch-manual">
              <div><span class="muted small">Category</span><code>News &amp; Politics</code><button class="btn sm" data-copy="News & Politics">Copy</button></div>
              <div><span class="muted small">Tags</span><code>${esc(DEFAULT_TAGS.slice(0, 40))}…</code><button class="btn sm" data-copy="${esc(DEFAULT_TAGS)}">Copy</button></div>
              <div><span class="muted small">Description</span><code>🌐 Full story… 🔔 Subscribe…</code><button class="btn sm" data-copy="${esc(`━━━━━━━━━━━━━━━━━━\n🌐 සම්පූර්ණ පුවත / Full story: ${K().CFG.site}\n🔔 Subscribe: https://www.youtube.com/@kavoranewstv?sub_confirmation=1\n📧 පුවතක් තිබේද? kavoranewslkofficial@gmail.com\n\n#KavoraNews #SriLankaNews #SinhalaNews`)}">Copy</button></div>
            </div>
          </div>
        </div>
      </div>`;
    bindCopy(body);
    const desc = $("#dtDesc"), cnt = () => { const n = desc.value.length; $("#dtCnt").textContent = `${n} / 1000`; $("#dtCnt").style.color = n > 950 ? "var(--red)" : ""; };
    desc.value = bc.description || ""; desc.oninput = cnt; cnt();
    $("#dtCountry").value = bc.country || ""; $("#dtLang").value = bc.defaultLanguage || ""; $("#dtTrailer").value = bc.unsubscribedTrailer || "";
    if (bc.unsubscribedTrailer && !$("#dtTrailer").value) $("#dtTrailer").insertAdjacentHTML("beforeend", `<option value="${esc(bc.unsubscribedTrailer)}" selected>Current trailer (${esc(bc.unsubscribedTrailer)})</option>`);
    const kwIn = $("#dtKw");
    const drawKw = () => {
      $$(".chip", $("#dtChips")).forEach((x) => x.remove());
      kws.forEach((k, i) => kwIn.insertAdjacentHTML("beforebegin", `<span class="chip">${esc(k)}<button data-i="${i}" aria-label="Remove">×</button></span>`));
      $$(".chip button", $("#dtChips")).forEach((b) => b.onclick = () => { kws.splice(+b.dataset.i, 1); drawKw(); });
      const n = joinKw(kws).length; $("#dtKwCnt").textContent = `${kws.length} keywords · ${n} / 500 characters`; $("#dtKwCnt").style.color = n > 500 ? "var(--red)" : "";
    };
    const addKw = () => { kwIn.value.split(",").map((x) => x.replace(/"/g, "").trim()).filter(Boolean).forEach((v) => { if (!kws.includes(v)) kws.push(v); }); kwIn.value = ""; drawKw(); };
    kwIn.onkeydown = (e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addKw(); } else if (e.key === "Backspace" && !kwIn.value && kws.length) { kws.pop(); drawKw(); } };
    kwIn.onblur = addKw; $("#dtChips").onclick = (e) => { if (e.target.id === "dtChips") kwIn.focus(); };
    drawKw();
    $("#dtTpl").onclick = () => { const kit = K().YT_KIT; desc.value = kit.description; cnt(); kws = parseKw(kit.keywords); drawKw(); $("#dtCountry").value = "LK"; $("#dtLang").value = "si"; toast("Kavora template filled — click Save", "ok"); };
    $("#dtSave").onclick = async (e) => {
      addKw();
      if (joinKw(kws).length > 500) return toast("Too many keywords (max 500 characters)", "bad");
      if (/[<>]/.test(desc.value)) return toast("Description can't contain < or >", "bad");
      const btn = e.currentTarget; btn.disabled = true; btn.textContent = "Saving…";
      try {
        await saveBranding({ channel: { description: desc.value, keywords: joinKw(kws), country: $("#dtCountry").value || null, defaultLanguage: $("#dtLang").value || null, unsubscribedTrailer: $("#dtTrailer").value || null } });
        $("#dtMsg").innerHTML = `<div class="note info" style="margin-top:10px">✅ Saved to YouTube.</div>`; toast("Channel details saved ✓", "ok");
      } catch (er) { $("#dtMsg").innerHTML = `<div class="note" style="margin-top:10px">${errHtml(er)}</div>`; bindReconnect($("#dtMsg")); }
      finally { btn.disabled = false; btn.textContent = "💾 Save to YouTube"; }
    };
  }

  /* =====================================================
     VIDEOS
     ===================================================== */
  async function Videos(body) {
    const ups = await loadUploads();
    body.innerHTML = `
      <div class="toolbar">
        <button class="btn yt" id="cvUp">⬆ Upload video</button>
        <button class="btn" id="cvRe">↻ Refresh</button>
        <input type="search" id="cvQ" placeholder="Search your videos…">
        <select id="cvF"><option value="">All</option><option value="public">🌐 Public</option><option value="unlisted">🔗 Unlisted</option><option value="private">🔒 Private / scheduled</option></select>
        <span class="muted small">${ups.length} video${ups.length === 1 ? "" : "s"}</span>
      </div>
      <div id="cvList" class="vgrid"></div>
      ${S.upNext ? `<div style="text-align:center;margin-top:14px"><button class="btn" id="cvMore">Load more</button></div>` : ""}`;
    $("#cvUp").onclick = () => $("#chUp").click();
    $("#cvRe").onclick = async () => { S.uploads = null; await loadChannel(); openTab("videos"); };
    if ($("#cvMore")) $("#cvMore").onclick = async () => { await loadUploads(true); openTab("videos"); };
    const draw = () => {
      const q = $("#cvQ").value.toLowerCase(), f = $("#cvF").value;
      const list = ups.filter((v) => (!q || v.snippet.title.toLowerCase().includes(q)) && (!f || v.status?.privacyStatus === f));
      const el = $("#cvList");
      if (!list.length) { el.innerHTML = `<div class="card empty" style="grid-column:1/-1"><b>🎬</b>${ups.length ? "No videos match." : "No videos on the channel yet."}</div>`; return; }
      el.innerHTML = list.map((v) => `
        <div class="vitem" data-id="${esc(v.id)}">
          <div class="vt"><img src="${esc(v.snippet.thumbnails?.medium?.url || "")}" alt="" loading="lazy">${privPill(v).replace('class="pv', 'class="pv abs')}<span class="dur">${dur(v.contentDetails?.duration)}</span></div>
          <div class="vb"><b title="${esc(v.snippet.title)}">${esc(v.snippet.title)}</b>
            <span class="small muted">👁 ${nf(v.statistics?.viewCount)} · 👍 ${nf(v.statistics?.likeCount)} · 💬 ${nf(v.statistics?.commentCount)} · ${K().ago(v.snippet.publishedAt)}</span>
            <div class="vacts">
              <button class="btn sm" data-a="edit">✏️ Edit</button>
              <button class="btn sm" data-a="thumb" title="Thumbnail">🖼</button>
              <button class="btn sm" data-a="site" title="Show on website">🌐</button>
              <a class="btn sm ghost" href="https://youtu.be/${esc(v.id)}" target="_blank">↗</a>
              <button class="btn sm danger" data-a="del" title="Delete from YouTube">🗑</button>
            </div></div></div>`).join("");
      $$("[data-a]", el).forEach((b) => b.onclick = () => {
        const v = ups.find((x) => x.id === b.closest(".vitem").dataset.id);
        ({ edit: () => editVideo(v), thumb: () => thumbModal(v), site: () => toSite(v), del: () => delVideo(v) })[b.dataset.a]();
      });
    };
    $("#cvQ").oninput = draw; $("#cvF").onchange = draw; draw();
  }

  async function toSite(v) {
    const sb = K().sb;
    const { data: ex } = await sb.from("videos").select("id,visible").eq("youtube_id", v.id).maybeSingle();
    const row = { youtube_id: v.id, title: v.snippet.title, description: v.snippet.description || "", thumbnail: v.snippet.thumbnails?.high?.url || K().ytThumb(v.id), lang: (v.snippet.defaultLanguage || K().SETTINGS.youtube?.default_lang || "si").slice(0, 2) === "en" ? "en" : "si", visible: true, published_at: v.snippet.publishedAt };
    if (!ex) row.source = "channel";
    const { error } = await sb.from("videos").upsert(row, { onConflict: "youtube_id" });
    error ? toast(error.message, "bad") : toast(ex ? "Updated on the website ✓" : "Added to the website ✓", "ok");
  }

  async function delVideo(v) {
    if (!(await K().confirmBox("Delete video from YouTube?", `<b>${esc(v.snippet.title)}</b><br><br>This permanently deletes the video, its views and comments from YouTube. <b>This can't be undone.</b>`, "Delete forever"))) return;
    try {
      await api(`videos?id=${encodeURIComponent(v.id)}`, { method: "DELETE" });
      await K().sb.from("videos").delete().eq("youtube_id", v.id);
      S.uploads = S.uploads.filter((x) => x.id !== v.id); toast("Video deleted", "ok"); openTab("videos");
    } catch (e) { errToast(e); }
  }

  async function editVideo(v) {
    const sn = v.snippet, stt = v.status || {};
    const canSchedule = stt.privacyStatus === "private";
    const m = wide(K().modal("✏️ Edit video", `
      <div class="ev">
        <div class="ev-l">
          <label>Title <span class="hint" id="evTc"></span><input type="text" id="evTitle" maxlength="100"></label>
          <label>Description <span class="hint" id="evDc"></span><textarea id="evDesc" rows="10" maxlength="5000"></textarea></label>
          <label>Tags <span class="hint">comma separated · <span id="evTgc"></span></span><input type="text" id="evTags"></label>
        </div>
        <div class="ev-r">
          <img src="${esc(sn.thumbnails?.medium?.url || "")}" alt="" class="ev-th" id="evTh">
          <button class="btn block sm" id="evThumb">🖼 Change thumbnail</button>
          <label style="margin-top:12px">Visibility<select id="evPriv"><option value="public">🌐 Public</option><option value="unlisted">🔗 Unlisted</option><option value="private">🔒 Private</option></select></label>
          <label id="evSchL" ${canSchedule ? "" : "hidden"}>Schedule publish (Sri Lanka time)<input type="datetime-local" id="evSch"><span class="hint">Leave empty to keep private</span></label>
          <label>Category<select id="evCat">${CATEGORIES.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
          <label>Language<select id="evLang"><option value="">—</option>${LANGS.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
          <div class="small" style="font-weight:700;color:var(--ink-2);margin-bottom:6px">Playlists</div>
          <div id="evPl" class="ev-pl"><span class="spin sm"></span></div>
          <label class="check" style="margin-top:10px"><input type="checkbox" id="evSite"> Also update on the website</label>
        </div>
      </div>
      <div id="evMsg"></div>`, { footer: `<button class="btn" data-x>Cancel</button><button class="btn primary" id="evSave">💾 Save to YouTube</button>` }), 980);
    const t = $("#evTitle", m), d = $("#evDesc", m), tg = $("#evTags", m);
    t.value = sn.title || ""; d.value = sn.description || ""; tg.value = (sn.tags || []).join(", ");
    $("#evPriv", m).value = stt.privacyStatus || "public"; $("#evCat", m).value = sn.categoryId || "25"; $("#evLang", m).value = (sn.defaultLanguage || K().SETTINGS.youtube?.default_lang || "si").slice(0, 2);
    if (stt.publishAt) $("#evSch", m).value = K().toSL(stt.publishAt);
    const counts = () => { $("#evTc", m).textContent = `${t.value.length}/100`; $("#evDc", m).textContent = `${d.value.length}/5000`; const n = tg.value.split(",").map((x) => x.trim()).filter(Boolean).join(",").length; $("#evTgc", m).textContent = `${n}/500`; $("#evTgc", m).style.color = n > 500 ? "var(--red)" : ""; };
    [t, d, tg].forEach((x) => x.oninput = counts); counts();
    $("#evPriv", m).onchange = () => { $("#evSchL", m).hidden = !(canSchedule && $("#evPriv", m).value === "private"); };
    $("#evThumb", m).onclick = () => thumbModal(v, (url) => { $("#evTh", m).src = url; });
    const { data: siteRow } = await K().sb.from("videos").select("id").eq("youtube_id", v.id).maybeSingle();
    $("#evSite", m).checked = !!siteRow;

    // playlist membership
    let member = {};
    try {
      const pls = await loadPlaylists();
      const res = await Promise.all(pls.slice(0, 25).map((p) => api(`playlistItems?part=id&playlistId=${p.id}&videoId=${v.id}`).then((r) => [p.id, r.items?.[0]?.id || null]).catch(() => [p.id, null])));
      member = Object.fromEntries(res);
      $("#evPl", m).innerHTML = pls.length ? pls.slice(0, 25).map((p) => `<label class="check"><input type="checkbox" value="${esc(p.id)}" ${member[p.id] ? "checked" : ""}> ${esc(p.snippet.title)}</label>`).join("") : `<span class="muted small">No playlists yet — create them in the Playlists tab.</span>`;
    } catch (e) { $("#evPl", m).innerHTML = `<span class="muted small">Couldn't load playlists</span>`; }

    $("#evSave", m).onclick = async (e) => {
      const title = t.value.trim();
      if (!title) return toast("Title is required", "bad");
      if (/[<>]/.test(title + d.value)) return toast("Title/description can't contain < or >", "bad");
      const tags = tg.value.split(",").map((x) => x.trim()).filter(Boolean);
      if (tags.join(",").length > 500) return toast("Tags are too long (max 500 characters)", "bad");
      const btn = e.currentTarget; btn.disabled = true; btn.textContent = "Saving…"; m.dataset.busy = "1";
      try {
        const priv = $("#evPriv", m).value, sch = $("#evSch", m).value;
        const status = { privacyStatus: priv, selfDeclaredMadeForKids: stt.madeForKids ?? false, embeddable: stt.embeddable ?? true, publicStatsViewable: stt.publicStatsViewable ?? true, license: stt.license || "youtube" };
        if (priv === "private" && canSchedule && sch) {
          const at = K().fromSL(sch); if (new Date(at) <= new Date()) throw new Error("Schedule time must be in the future");
          status.publishAt = at;
        }
        const snippet = { title, description: d.value, tags, categoryId: $("#evCat", m).value, defaultLanguage: $("#evLang", m).value || undefined, defaultAudioLanguage: sn.defaultAudioLanguage || $("#evLang", m).value || undefined };
        const r = await api("videos?part=snippet,status", { method: "PUT", body: JSON.stringify({ id: v.id, snippet, status }) });
        Object.assign(v.snippet, r.snippet || snippet); Object.assign(v.status, r.status || status);
        // playlists diff
        const boxes = $$("#evPl input[type=checkbox]", m);
        for (const b of boxes) {
          if (b.checked && !member[b.value]) await api("playlistItems?part=snippet", { method: "POST", body: JSON.stringify({ snippet: { playlistId: b.value, resourceId: { kind: "youtube#video", videoId: v.id } } }) });
          if (!b.checked && member[b.value]) await api(`playlistItems?id=${member[b.value]}`, { method: "DELETE" });
        }
        if ($("#evSite", m).checked) await K().sb.from("videos").upsert({ youtube_id: v.id, title, description: d.value, visible: priv !== "private" }, { onConflict: "youtube_id" });
        S.playlists = null;
        delete m.dataset.busy; m.close(); toast("Video updated on YouTube ✓", "ok"); if (S.tab === "videos") openTab("videos");
      } catch (er) { $("#evMsg", m).innerHTML = `<div class="note" style="margin-top:10px">${errHtml(er)}</div>`; bindReconnect(m); }
      finally { delete m.dataset.busy; btn.disabled = false; btn.textContent = "💾 Save to YouTube"; }
    };
  }

  /* =====================================================
     PLAYLISTS
     ===================================================== */
  async function Playlists(body) {
    const pls = await loadPlaylists(true);
    const kit = K().YT_KIT.playlists, have = new Set(pls.map((p) => p.snippet.title));
    const missing = kit.filter(([t]) => !have.has(t));
    body.innerHTML = `
      <div class="toolbar">
        <button class="btn primary" id="plNew">＋ New playlist</button>
        ${missing.length ? `<button class="btn yt" id="plKit">✨ Create ${missing.length} Kavora playlist${missing.length > 1 ? "s" : ""}</button>` : ""}
        <span class="muted small">${pls.length} playlist${pls.length === 1 ? "" : "s"} · empty playlists are hidden on the public channel until they have a video</span>
      </div>
      <div class="vgrid" id="plList">${pls.length ? pls.map((p) => `
        <div class="vitem" data-id="${esc(p.id)}">
          <div class="vt">${p.contentDetails?.itemCount ? `<img src="${esc(p.snippet.thumbnails?.medium?.url || "")}" alt="">` : `<div class="pl-empty">📂</div>`}<span class="dur">▶ ${p.contentDetails?.itemCount || 0}</span>
            <span class="pv abs ${esc(p.status?.privacyStatus)}">${esc(p.status?.privacyStatus)}</span></div>
          <div class="vb"><b>${esc(p.snippet.title)}</b><span class="small muted" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(p.snippet.description || "—")}</span>
            <div class="vacts"><button class="btn sm" data-a="items">▶ Videos</button><button class="btn sm" data-a="edit">✏️</button>
              <a class="btn sm ghost" href="https://www.youtube.com/playlist?list=${esc(p.id)}" target="_blank">↗</a><button class="btn sm danger" data-a="del">🗑</button></div></div></div>`).join("")
        : `<div class="card empty" style="grid-column:1/-1"><b>📂</b>No playlists yet</div>`}</div>`;
    $("#plNew").onclick = () => playlistForm(null);
    if ($("#plKit")) $("#plKit").onclick = async (e) => {
      const btn = e.currentTarget; btn.disabled = true;
      try {
        for (const [i, [title, description]] of missing.entries()) {
          btn.textContent = `Creating ${i + 1}/${missing.length}…`;
          await api("playlists?part=snippet,status", { method: "POST", body: JSON.stringify({ snippet: { title, description, defaultLanguage: "si" }, status: { privacyStatus: "public" } }) });
        }
        toast("Playlists created ✓", "ok");
      } catch (er) { errToast(er); }
      S.playlists = null; openTab("playlists");
    };
    $$("[data-a]", $("#plList")).forEach((b) => b.onclick = async () => {
      const p = pls.find((x) => x.id === b.closest(".vitem").dataset.id);
      if (b.dataset.a === "edit") return playlistForm(p);
      if (b.dataset.a === "items") return playlistItems(p);
      if (!(await K().confirmBox("Delete playlist?", `<b>${esc(p.snippet.title)}</b> will be deleted from YouTube. The videos themselves are <b>not</b> deleted.`, "Delete"))) return;
      try { await api(`playlists?id=${p.id}`, { method: "DELETE" }); toast("Playlist deleted", "ok"); S.playlists = null; openTab("playlists"); } catch (er) { errToast(er); }
    });
  }
  function playlistForm(p) {
    const kit = K().YT_KIT.playlists;
    const m = K().modal(p ? "Edit playlist" : "New playlist", `
      ${p ? "" : `<label>Start from a Kavora template<select id="pfTpl"><option value="">— blank —</option>${kit.map(([t], i) => `<option value="${i}">${esc(t)}</option>`).join("")}</select></label>`}
      <label>Title<input type="text" id="pfT" maxlength="150"></label>
      <label>Description<textarea id="pfD" rows="4" maxlength="5000"></textarea></label>
      <label>Visibility<select id="pfP"><option value="public">🌐 Public</option><option value="unlisted">🔗 Unlisted</option><option value="private">🔒 Private</option></select></label>`,
    { footer: `<button class="btn" data-x>Cancel</button><button class="btn primary" id="pfS">${p ? "Save" : "Create"}</button>` });
    if (p) { $("#pfT", m).value = p.snippet.title; $("#pfD", m).value = p.snippet.description || ""; $("#pfP", m).value = p.status?.privacyStatus || "public"; }
    else $("#pfTpl", m).onchange = (e) => { const k = kit[e.target.value]; if (k) { $("#pfT", m).value = k[0]; $("#pfD", m).value = k[1]; } };
    $("#pfS", m).onclick = async (e) => {
      const title = $("#pfT", m).value.trim(); if (!title) return toast("Title is required", "bad");
      e.currentTarget.disabled = true;
      const snippet = { title, description: $("#pfD", m).value, defaultLanguage: p?.snippet.defaultLanguage || "si" }, status = { privacyStatus: $("#pfP", m).value };
      try {
        await api("playlists?part=snippet,status", { method: p ? "PUT" : "POST", body: JSON.stringify(p ? { id: p.id, snippet, status } : { snippet, status }) });
        m.close(); toast(p ? "Playlist saved ✓" : "Playlist created ✓", "ok"); S.playlists = null; openTab("playlists");
      } catch (er) { e.currentTarget.disabled = false; errToast(er); }
    };
  }
  async function playlistItems(p) {
    const m = wide(K().modal(`▶ ${esc(p.snippet.title)}`, `<div id="piBody"><div class="empty"><span class="spin sm"></span></div></div>`, { footer: `<button class="btn" data-x>Close</button>` }), 760);
    const draw = async () => {
      const [items, ups] = await Promise.all([api(`playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${p.id}`).then((r) => r.items || []), loadUploads().catch(() => [])]);
      const inIds = new Set(items.map((i) => i.contentDetails.videoId));
      const addable = ups.filter((v) => !inIds.has(v.id));
      $("#piBody", m).innerHTML = `
        <div class="row" style="margin-bottom:12px"><select id="piAdd" class="grow">${addable.length ? addable.map((v) => `<option value="${esc(v.id)}">${esc(v.snippet.title)}</option>`).join("") : `<option value="">No more videos to add</option>`}</select><button class="btn primary" id="piAddB" ${addable.length ? "" : "disabled"}>＋ Add</button></div>
        ${items.length ? `<ul class="list">${items.map((i) => `<li><img class="thumb" src="${esc(i.snippet.thumbnails?.default?.url || "")}" alt=""><a href="https://youtu.be/${esc(i.contentDetails.videoId)}" target="_blank">${esc(i.snippet.title)}</a><button class="btn sm danger" data-rm="${esc(i.id)}">Remove</button></li>`).join("")}</ul>` : `<div class="empty" style="padding:20px">No videos in this playlist yet</div>`}`;
      $("#piAddB", m).onclick = async () => {
        try { await api("playlistItems?part=snippet", { method: "POST", body: JSON.stringify({ snippet: { playlistId: p.id, resourceId: { kind: "youtube#video", videoId: $("#piAdd", m).value } } }) }); toast("Added ✓", "ok"); S.playlists = null; draw(); } catch (er) { errToast(er); }
      };
      $$("[data-rm]", m).forEach((b) => b.onclick = async () => { try { await api(`playlistItems?id=${b.dataset.rm}`, { method: "DELETE" }); S.playlists = null; draw(); } catch (er) { errToast(er); } });
    };
    try { await draw(); } catch (er) { $("#piBody", m).innerHTML = `<div class="note">${errHtml(er)}</div>`; }
    m.addEventListener("click", (e) => { if (e.target.closest("[data-x]") && S.tab === "playlists") openTab("playlists"); });
  }

  /* =====================================================
     THUMBNAIL MAKER
     ===================================================== */
  async function ThumbsTab(body) {
    const ups = await loadUploads().catch(() => []);
    body.innerHTML = `<div class="card"><h3>Thumbnail maker <span class="muted small">1280 × 720 · Kavora style · Sinhala &amp; English</span></h3><div id="tmHost"></div></div>`;
    mountThumbMaker($("#tmHost"), { videos: ups, video: ups[0] || null, keepHeadline: true });
  }
  function thumbModal(v, onSet) {
    const m = wide(K().modal(`🖼 Thumbnail · ${esc(v.snippet.title.slice(0, 60))}`, `<div id="tmHost2"></div>`, { footer: `<button class="btn" data-x>Close</button>` }), 1100);
    mountThumbMaker($("#tmHost2", m), { video: v, videos: S.uploads || [v], modal: m, onSet });
  }

  function mountThumbMaker(host, { video = null, videos = [], modal = null, onSet, keepHeadline = false } = {}) {
    const st = { img: null, zoom: 1, ox: 0.5, oy: 0.5, dark: 0.55, headline: video && !keepHeadline ? video.snippet.title.replace(/\s*\|\s*Kavora News\s*$/i, "") : "ව්‍යාජ පුවත් හඳුනා ගන්නේ *කෙසේද?*", label: "ප්‍රවෘත්ති", labelColor: C.red, layout: "bottom", logo: true, bar: true };
    host.innerHTML = `
      <div class="ds">
        <div class="ds-l">
          <label>Picture<input type="file" id="tmFile" accept="image/*"></label>
          ${videos.length ? `<div class="row" style="margin:-4px 0 12px"><select id="tmFromV" class="grow"><option value="">…or use a frame from a video</option>${videos.map((x) => `<option value="${esc(x.id)}" ${video && x.id === video.id ? "selected" : ""}>${esc(x.snippet.title.slice(0, 60))}</option>`).join("")}</select></div>` : ""}
          <div class="grid2"><label>Zoom<input type="range" id="tmZoom" min="1" max="2.5" step="0.05" value="1"></label><label>Darken<input type="range" id="tmDark" min="0" max="0.9" step="0.05" value="0.55"></label></div>
          <p class="hint" style="margin:-6px 0 10px">Drag the picture to move it.</p>
          <label>Headline <span class="hint">put *stars* around words to make them gold</span><textarea id="tmHead" rows="3" maxlength="120"></textarea></label>
          <div class="grid2">
            <label>Label<input type="text" id="tmLab" maxlength="24" list="tmLabs"><datalist id="tmLabs"><option>ප්‍රවෘත්ති</option><option>⚡ උණුසුම් පුවත්</option><option>විශේෂ වාර්තාව</option><option>BREAKING</option><option>LIVE</option><option>ක්‍රීඩා</option><option>තාක්ෂණ</option><option>ලෝක පුවත්</option></datalist></label>
            <label>Label colour<select id="tmLc"><option value="${C.red}">Red</option><option value="${C.gold}">Gold</option><option value="${C.navy}">Navy</option><option value="#ff0033">YouTube red</option></select></label>
          </div>
          <label>Layout<select id="tmLay"><option value="bottom">Headline at bottom</option><option value="left">Headline on left panel</option><option value="center">Big centre (breaking)</option></select></label>
          <div class="row"><label class="check"><input type="checkbox" id="tmLogo" checked> Logo</label><label class="check"><input type="checkbox" id="tmBar" checked> Colour bar</label></div>
        </div>
        <div class="ds-r">
          <canvas id="tmCv" width="1280" height="720" class="tm-cv"></canvas>
          <div class="row" style="margin-top:10px">
            <button class="btn" id="tmDl">⬇ Download JPG</button>
            ${videos.length ? `<select id="tmTo" class="grow">${videos.map((x) => `<option value="${esc(x.id)}" ${video && x.id === video.id ? "selected" : ""}>Set on: ${esc(x.snippet.title.slice(0, 50))}</option>`).join("")}</select><button class="btn yt" id="tmSet">✔ Set as thumbnail</button>` : `<span class="muted small">Upload a video to set thumbnails directly.</span>`}
          </div>
          <div id="tmMsg"></div>
        </div>
      </div>`;
    const q = (s) => $(s, host);
    q("#tmHead").value = st.headline; q("#tmLab").value = st.label;
    const cv = q("#tmCv"), ctx = cv.getContext("2d");
    let logo = null;

    function tokens(text) {
      const out = []; let hi = false;
      String(text).split("\n").forEach((line, li) => {
        if (li) out.push({ br: true });
        line.split(/\s+/).filter(Boolean).forEach((w) => {
          let s = hi; if (w.startsWith("*")) { s = hi = true; w = w.slice(1); }
          let end = false; if (w.endsWith("*")) { end = true; w = w.slice(0, -1); }
          if (w) out.push({ w, hi: s });
          if (end) hi = false;
        });
      });
      return out;
    }
    function wrap(toks, maxW) {
      const sp = ctx.measureText(" ").width, lines = []; let cur = [], cw = 0;
      for (const t of toks) {
        if (t.br) { lines.push(cur); cur = []; cw = 0; continue; }
        const w = ctx.measureText(t.w).width;
        if (cur.length && cw + sp + w > maxW) { lines.push(cur); cur = []; cw = 0; }
        cur.push({ ...t, width: w }); cw += (cur.length > 1 ? sp : 0) + w;
      }
      if (cur.length) lines.push(cur);
      return { lines, sp };
    }
    function fitHead(text, maxW, maxLines, big, small) {
      const toks = tokens(text); let fs = big, res;
      for (; fs >= small; fs -= 4) { ctx.font = `700 ${fs}px "Noto Sans Sinhala", Inter, sans-serif`; res = wrap(toks, maxW); if (res.lines.length <= maxLines) break; }
      if (fs < small) fs = small;
      if (res.lines.length > maxLines) { res.lines = res.lines.slice(0, maxLines); const last = res.lines[maxLines - 1]; last[last.length - 1].w += "…"; }
      return { ...res, fs, lh: fs * 1.22 };
    }
    function drawLines(r, x, yTop, align = "left", W = 1280) {
      ctx.font = `700 ${r.fs}px "Noto Sans Sinhala", Inter, sans-serif`; ctx.textBaseline = "top"; ctx.shadowColor = "rgba(0,0,0,.7)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
      r.lines.forEach((line, i) => {
        const lw = line.reduce((a, t) => a + t.width, 0) + r.sp * (line.length - 1);
        let cx = align === "center" ? (W - lw) / 2 : x;
        line.forEach((t) => { ctx.fillStyle = t.hi ? C.gold : "#fff"; ctx.textAlign = "left"; ctx.fillText(t.w, cx, yTop + i * r.lh); cx += t.width + r.sp; });
      });
      ctx.shadowColor = "transparent";
    }
    function label(x, y, text, color) {
      if (!text) return 0;
      ctx.font = `700 34px "Noto Sans Sinhala", Inter, sans-serif`;
      const w = ctx.measureText(text).width + 44, h = 60;
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
      ctx.translate(x, y); ctx.transform(1, 0, -0.14, 1, 0, 0); ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); ctx.restore();
      ctx.fillStyle = color === C.gold ? C.navy : "#fff"; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillText(text, x + 18, y + h / 2 + 1);
      return h;
    }
    function draw() {
      const W = 1280, H = 720;
      ctx.save(); ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
      if (st.img) cover(ctx, st.img, W, H, st.zoom, st.ox, st.oy);
      else { const g = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, 800); g.addColorStop(0, "#173b6e"); g.addColorStop(1, "#050d1a"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.font = "600 26px Inter"; ctx.textAlign = "center"; ctx.fillText("⬆ Choose a picture", W / 2, 160); }
      const d = st.dark;
      if (st.layout === "bottom") {
        const g = ctx.createLinearGradient(0, H * 0.3, 0, H); g.addColorStop(0, "rgba(5,12,25,0)"); g.addColorStop(0.65, `rgba(5,12,25,${Math.min(0.95, d + 0.3)})`); g.addColorStop(1, `rgba(5,12,25,${Math.min(0.97, d + 0.4)})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        const r = fitHead(st.headline, W - 80, 2, 76, 48);
        const yTop = H - 46 - (st.bar ? 10 : 0) - r.lines.length * r.lh;
        drawLines(r, 40, yTop);
        label(46, yTop - 76, st.label, st.labelColor);
      } else if (st.layout === "left") {
        const g = ctx.createLinearGradient(0, 0, W * 0.72, 0); g.addColorStop(0, `rgba(8,20,40,${Math.min(0.97, d + 0.4)})`); g.addColorStop(0.7, `rgba(8,20,40,${Math.min(0.9, d + 0.25)})`); g.addColorStop(1, "rgba(8,20,40,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = C.red; ctx.fillRect(0, 0, 12, H);
        const r = fitHead(st.headline, W * 0.56, 4, 80, 48);
        const total = r.lines.length * r.lh + (st.label ? 86 : 0), yTop = (H - total) / 2 + (st.label ? 86 : 0) + 20;
        label(52, yTop - 86, st.label, st.labelColor);
        drawLines(r, 46, yTop);
      } else {
        ctx.fillStyle = `rgba(5,12,25,${d})`; ctx.fillRect(0, 0, W, H);
        const r = fitHead(st.headline, W - 120, 3, 96, 56);
        const total = r.lines.length * r.lh, yTop = (H - total) / 2 + 40;
        if (st.label) { ctx.font = `700 34px "Noto Sans Sinhala", Inter, sans-serif`; const lw = ctx.measureText(st.label).width + 44; label((W - lw) / 2, yTop - 90, st.label, st.labelColor); }
        drawLines(r, 0, yTop, "center");
      }
      if (st.logo && logo) {
        const lh = 50, lw = lh * LOGO_RATIO, x = st.layout === "left" ? W - lw - 60 : 28, y = 26;
        ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 22; ctx.shadowOffsetY = 6;
        ctx.fillStyle = "rgba(255,255,255,.96)"; rrect(ctx, x, y, lw + 32, lh + 20, 14); ctx.fill(); ctx.shadowColor = "transparent";
        ctx.drawImage(logo, x + 16, y + 10, lw, lh);
      }
      if (st.bar) { ctx.fillStyle = C.red; ctx.fillRect(0, H - 14, W * 0.62, 14); ctx.fillStyle = C.gold; ctx.fillRect(W * 0.62, H - 14, W * 0.02, 14); ctx.fillStyle = C.navy; ctx.fillRect(W * 0.64, H - 14, W * 0.36, 14); }
      ctx.restore();
    }
    const sync = () => {
      st.zoom = +q("#tmZoom").value; st.dark = +q("#tmDark").value; st.headline = q("#tmHead").value; st.label = q("#tmLab").value.trim();
      st.labelColor = q("#tmLc").value; st.layout = q("#tmLay").value; st.logo = q("#tmLogo").checked; st.bar = q("#tmBar").checked; draw();
    };
    $$("input,select,textarea", q(".ds-l")).forEach((el) => el.addEventListener(["range", "text", "textarea"].includes(el.type) || el.tagName === "TEXTAREA" ? "input" : "change", sync));
    q("#tmFile").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { st.img = await fileImg(f); st.ox = st.oy = 0.5; draw(); } catch (er) { errToast(er); } };
    const fromVideo = async (id) => {
      for (const n of ["maxresdefault", "sddefault", "hqdefault"]) {
        try { const im = await loadImg(`https://i.ytimg.com/vi/${id}/${n}.jpg`); if (im.width > 130) { st.img = im; st.ox = st.oy = 0.5; draw(); return; } } catch {}
      }
      toast("Couldn't load a frame from that video", "bad");
    };
    if (q("#tmFromV")) q("#tmFromV").onchange = (e) => e.target.value && fromVideo(e.target.value);
    // drag to pan
    let drag = null;
    cv.addEventListener("pointerdown", (e) => { if (!st.img) return; drag = { x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => {
      if (!drag) return; const r = cv.getBoundingClientRect(), s = 1280 / r.width;
      const sc = Math.max(1280 / st.img.width, 720 / st.img.height) * st.zoom, ew = st.img.width * sc - 1280, eh = st.img.height * sc - 720;
      if (ew > 0) st.ox = Math.min(1, Math.max(0, drag.ox - ((e.clientX - drag.x) * s) / ew));
      if (eh > 0) st.oy = Math.min(1, Math.max(0, drag.oy - ((e.clientY - drag.y) * s) / eh));
      draw();
    });
    cv.addEventListener("pointerup", () => (drag = null));
    q("#tmDl").onclick = async () => download(await toBlob(cv, "image/jpeg", 0.9), "kavora-thumbnail.jpg");
    if (q("#tmSet")) q("#tmSet").onclick = async (e) => {
      const btn = e.currentTarget, id = q("#tmTo").value; btn.disabled = true; btn.textContent = "Uploading…"; if (modal) modal.dataset.busy = "1";
      try {
        let b = await toBlob(cv, "image/jpeg", 0.9); if (b.size > 2 * 1048576) b = await toBlob(cv, "image/jpeg", 0.75);
        const r = await setThumbnail(id, b);
        const url = r.items?.[0]?.high?.url || r.items?.[0]?.default?.url || URL.createObjectURL(b);
        const vv = (S.uploads || []).find((x) => x.id === id); if (vv) vv.snippet.thumbnails = { ...(vv.snippet.thumbnails || {}), medium: { url }, high: { url } };
        q("#tmMsg").innerHTML = `<div class="note info" style="margin-top:10px">✅ Thumbnail set on YouTube. It can take a minute to appear.</div>`; toast("Thumbnail set ✓", "ok");
        onSet && onSet(url);
      } catch (er) { q("#tmMsg").innerHTML = `<div class="note" style="margin-top:10px">${errHtml(er)}</div>`; bindReconnect(host); }
      finally { if (modal) delete modal.dataset.busy; btn.disabled = false; btn.textContent = "✔ Set as thumbnail"; }
    };
    (async () => {
      await fonts();
      logo = await loadImg(LOGO_LIGHT).catch(() => null);
      if (video) await fromVideo(video.id); else draw();
      sync();
    })();
  }
})();
