/* ==========================================================
   Kavora Studio — Analytics · Comments · Social post maker
   Uses window.KV (exported by studio.js).
   ========================================================== */
(() => {
  "use strict";
  const K = () => window.KV;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => K().esc(s);
  const toast = (m, t) => K().toast(m, t);
  const nf = (n) => { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e4 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : n.toLocaleString("en-US"); };
  const SL_OFF = 330 * 60000;
  const slDay = (offsetDays = 0) => new Date(Date.now() + SL_OFF - offsetDays * 86400000).toISOString().slice(0, 10);
  const catLabel = (c) => (K().CATS[c] || c || "—").split(" · ")[0];
  const API = () => `${K().CFG.url}/functions/v1/api`;

  /* =====================================================
     ANALYTICS
     ===================================================== */
  let range = 30;
  window.KVAnalytics = async function () {
    const v = K().view(), sb = K().sb;
    const since = slDay(89);
    const [daily, arts, com] = await Promise.all([
      sb.from("article_views_daily").select("slug,day,views").gte("day", since).limit(20000),
      sb.from("articles").select("slug,title,lang,category,views,published_at,status").limit(5000),
      sb.from("comments").select("id,status,created_at", { count: "exact" }).gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString()).limit(5000),
    ]);
    if (daily.error || arts.error) { v.innerHTML = `<div class="card"><div class="note">${esc((daily.error || arts.error).message)}</div></div>`; return; }
    const A = Object.fromEntries((arts.data || []).map((a) => [a.slug, a]));
    const rows = daily.data || [];
    const sumDays = (from, to = 0) => { const a = slDay(from), b = slDay(to); return rows.filter((r) => r.day >= a && r.day <= b).reduce((s, r) => s + r.views, 0); };
    const allTime = (arts.data || []).reduce((s, a) => s + (a.views || 0), 0);
    const today = sumDays(0), yest = sumDays(1, 1), d7 = sumDays(6), d7prev = sumDays(13, 7), d30 = sumDays(29);
    const trend = d7prev ? Math.round(((d7 - d7prev) / d7prev) * 100) : null;
    const comments = com.data || [];

    v.innerHTML = `
      <div class="stats">
        <div class="stat c1"><b>${nf(today)}</b><span>Today · අද</span></div>
        <div class="stat c2"><b>${nf(yest)}</b><span>Yesterday · ඊයේ</span></div>
        <div class="stat c3"><b>${nf(d7)} ${trend == null ? "" : `<small class="trend ${trend >= 0 ? "up" : "down"}">${trend >= 0 ? "▲" : "▼"} ${Math.abs(trend)}%</small>`}</b><span>Last 7 days</span></div>
        <div class="stat c4"><b>${nf(d30)}</b><span>Last 30 days</span></div>
        <div class="stat c5"><b>${nf(allTime)}</b><span>All-time reads</span></div>
      </div>
      <div class="card">
        <h3>Daily reads <span class="seg" id="anSeg" style="margin:0">${[7, 30, 90].map((d) => `<button data-d="${d}" class="${d === range ? "on" : ""}">${d} days</button>`).join("")}</span></h3>
        <div id="anChart" class="an-chart"></div>
      </div>
      <div class="cols">
        <div class="card"><h3>Top stories <span class="muted small" id="anTopLbl"></span></h3><div id="anTop"></div></div>
        <div>
          <div class="card"><h3>By section</h3><div id="anCat"></div></div>
          <div class="card"><h3>By language</h3><div id="anLang"></div></div>
          <div class="card"><h3>Comments · 30 days</h3>
            <div class="row" style="gap:18px"><div><b style="font-size:22px">${comments.length}</b><div class="muted small">received</div></div>
            <div><b style="font-size:22px">${comments.filter((c) => c.status === "approved").length}</b><div class="muted small">approved</div></div>
            <div><b style="font-size:22px;color:var(--warn)">${comments.filter((c) => c.status === "pending").length}</b><div class="muted small">waiting</div></div>
            <a class="btn sm" href="#/comments" style="margin-left:auto">Moderate →</a></div></div>
        </div>
      </div>
      <p class="muted small">Counts one read per article page view. Times are Sri Lanka time. Tip: share stories on WhatsApp &amp; Facebook with the 📱 Social post maker to grow reads.</p>`;

    const draw = () => {
      const days = [...Array(range)].map((_, i) => slDay(range - 1 - i));
      const tot = Object.fromEntries(days.map((d) => [d, 0]));
      const per = {};
      rows.forEach((r) => { if (r.day in tot) { tot[r.day] += r.views; per[r.slug] = (per[r.slug] || 0) + r.views; } });
      const max = Math.max(1, ...Object.values(tot));
      const W = 900, H = 220, pad = 28, bw = (W - pad) / days.length;
      const nice = Math.max(4, Math.ceil(max / 4) * 4);
      $("#anChart").innerHTML = `<svg viewBox="0 0 ${W} ${H + 24}" preserveAspectRatio="none" role="img" aria-label="Daily reads chart">
        ${[0, 0.5, 1].map((f) => `<line x1="${pad}" x2="${W}" y1="${H - f * (H - 10)}" y2="${H - f * (H - 10)}" stroke="#e3e5ea" stroke-dasharray="${f ? "4 4" : ""}"/><text x="0" y="${H - f * (H - 10) + 4}" font-size="11" fill="#6b7180">${Math.round(nice * f)}</text>`).join("")}
        ${days.map((d, i) => { const h = (tot[d] / nice) * (H - 10); const x = pad + i * bw; return `<g><rect x="${x + bw * 0.14}" y="${H - h}" width="${bw * 0.72}" height="${Math.max(h, tot[d] ? 2 : 0)}" rx="${Math.min(4, bw * 0.2)}" fill="${d === slDay(0) ? "#c8102e" : "#0b1f3a"}" opacity="${d === slDay(0) ? 1 : 0.82}"><title>${d}: ${tot[d]} reads</title></rect>${(range <= 7 || i % Math.ceil(range / 10) === 0 || i === days.length - 1) ? `<text x="${x + bw / 2}" y="${H + 16}" font-size="11" text-anchor="middle" fill="#6b7180">${d.slice(5).replace("-", "/")}</text>` : ""}</g>`; }).join("")}
      </svg>`;
      // top stories
      const top = Object.entries(per).filter(([s]) => A[s]).sort((a, b) => b[1] - a[1]).slice(0, 10);
      const topMax = Math.max(1, ...top.map((t) => t[1]));
      $("#anTopLbl").textContent = `last ${range} days`;
      $("#anTop").innerHTML = top.length ? `<ol class="an-top">${top.map(([s, n]) => `<li><div class="t"><span class="pill lang">${A[s].lang}</span><a href="${K().CFG.site}/news/${esc(s)}.html" target="_blank">${esc(A[s].title)}</a></div>
        <div class="bar"><i style="width:${(n / topMax) * 100}%"></i></div><b>${nf(n)}</b><span class="muted small" title="All-time">${nf(A[s].views)} total</span></li>`).join("")}</ol>`
        : `<div class="empty" style="padding:30px"><b>📈</b>No reads in this period yet.<br><span class="small">Share your stories — numbers appear here within seconds.</span></div>`;
      // by category / language
      const by = (key) => { const o = {}; Object.entries(per).forEach(([s, n]) => { if (A[s]) o[A[s][key]] = (o[A[s][key]] || 0) + n; }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
      const bars = (list, lbl) => { const m = Math.max(1, ...list.map((x) => x[1])); return list.length ? list.map(([k, n]) => `<div class="an-bar"><span>${esc(lbl(k))}</span><div class="bar"><i style="width:${(n / m) * 100}%"></i></div><b>${nf(n)}</b></div>`).join("") : `<p class="muted small" style="margin:0">No data yet</p>`; };
      $("#anCat").innerHTML = bars(by("category"), catLabel);
      $("#anLang").innerHTML = bars(by("lang"), (l) => (l === "si" ? "සිංහල" : "English"));
    };
    $$("#anSeg button").forEach((b) => b.onclick = () => { range = +b.dataset.d; $$("#anSeg button").forEach((x) => x.classList.toggle("on", x === b)); draw(); });
    draw();
  };

  /* =====================================================
     COMMENTS
     ===================================================== */
  let cTab = "pending";
  window.KVPendingCount = async function () {
    const { count } = await K().sb.from("comments").select("id", { count: "exact", head: true }).eq("status", "pending");
    const a = $('#nav a[data-r="comments"]'); if (!a) return;
    let b = $(".nav-badge", a); if (!b) { b = document.createElement("span"); b.className = "nav-badge"; a.append(b); }
    b.textContent = count || ""; b.hidden = !count;
    const dot = document.querySelector("#bellBtn .dot"); if (dot) { dot.hidden = !count; dot.textContent = count > 9 ? "9+" : count || ""; }
  };
  window.KVComments = async function () {
    const v = K().view(), sb = K().sb, cfg = K().SETTINGS.comments || { enabled: true, moderation: "manual" };
    const canSettings = ["admin", "editor"].includes(K().ME.role);
    v.innerHTML = `
      <div class="toolbar">
        <div class="seg" id="cmTabs" style="margin:0">${[["pending", "⏳ Waiting"], ["approved", "✅ Approved"], ["spam", "🚫 Spam"]].map(([k, l]) => `<button data-k="${k}" class="${k === cTab ? "on" : ""}">${l} <span class="cnt" data-c="${k}"></span></button>`).join("")}</div>
        <input type="search" id="cmQ" placeholder="Search comments…">
        <span style="flex:1"></span>
        <button class="btn sm" id="cmBulk" hidden></button>
      </div>
      ${canSettings ? `<div class="card cm-set"><b>Comment settings</b>
        <label class="check" style="margin:0"><input type="checkbox" id="cmOn" ${cfg.enabled !== false ? "checked" : ""}> Comments open on the website</label>
        <label style="margin:0;display:flex;align-items:center;gap:8px">Approval<select id="cmMod" style="width:auto"><option value="manual">Every comment needs approval (safest)</option><option value="auto">Auto-approve (comments with links still wait)</option></select></label>
        <button class="btn sm primary" id="cmSaveSet">Save</button></div>` : ""}
      <div id="cmList"></div>`;
    if (canSettings) {
      $("#cmMod").value = cfg.moderation || "manual";
      $("#cmSaveSet").onclick = async () => {
        const value = { enabled: $("#cmOn").checked, moderation: $("#cmMod").value };
        const { error } = await sb.from("settings").upsert({ key: "comments", value });
        if (error) return toast(error.message, "bad");
        await K().loadSettings(); toast("Comment settings saved ✓", "ok");
      };
    }
    const counts = async () => {
      for (const k of ["pending", "approved", "spam"]) {
        const { count } = await sb.from("comments").select("id", { count: "exact", head: true }).eq("status", k);
        const el = $(`[data-c="${k}"]`); if (el) el.textContent = count ? `(${count})` : "";
      }
      window.KVPendingCount();
    };
    const load = async () => {
      const el = $("#cmList"); if (!el) return;
      el.innerHTML = `<div class="empty"><span class="spin sm"></span></div>`;
      let q = sb.from("comments").select("*").eq("status", cTab).order("created_at", { ascending: false }).limit(200);
      const s = $("#cmQ").value.trim(); if (s) q = q.or(`body.ilike.%${s.replace(/[%,()]/g, " ")}%,name.ilike.%${s.replace(/[%,()]/g, " ")}%`);
      const { data, error } = await q;
      if (error) { el.innerHTML = `<div class="card"><div class="note">${esc(error.message)}</div></div>`; return; }
      const slugs = [...new Set(data.map((c) => c.article_slug))];
      const parents = [...new Set(data.map((c) => c.parent_id).filter(Boolean))];
      const [{ data: arts }, { data: pars }] = await Promise.all([
        slugs.length ? sb.from("articles").select("slug,title").in("slug", slugs) : { data: [] },
        parents.length ? sb.from("comments").select("id,name,body").in("id", parents) : { data: [] },
      ]);
      const T = Object.fromEntries((arts || []).map((a) => [a.slug, a.title])), P = Object.fromEntries((pars || []).map((p) => [p.id, p]));
      const bulk = $("#cmBulk");
      bulk.hidden = !data.length || cTab === "approved";
      bulk.textContent = cTab === "pending" ? `✅ Approve all ${data.length}` : `🗑 Delete all ${data.length} spam`;
      bulk.className = `btn sm ${cTab === "spam" ? "danger" : ""}`;
      bulk.onclick = async () => {
        const ids = data.map((c) => c.id);
        if (cTab === "spam") { if (!(await K().confirmBox("Delete all spam?", `${ids.length} comments will be deleted forever.`))) return; await sb.from("comments").delete().in("id", ids); }
        else { if (!(await K().confirmBox("Approve all?", `${ids.length} comments will appear on the website.`, "Approve all"))) return; await sb.from("comments").update({ status: "approved" }).in("id", ids); }
        toast("Done ✓", "ok"); counts(); load();
      };
      if (!data.length) { el.innerHTML = `<div class="card empty"><b>${cTab === "pending" ? "🎉" : "💬"}</b>${cTab === "pending" ? "No comments waiting. All caught up!" : "Nothing here."}</div>`; return; }
      el.innerHTML = data.map((c) => `
        <div class="card cm" data-id="${c.id}">
          <div class="cm-h"><span class="av">${esc((c.name || "?")[0].toUpperCase())}</span>
            <div><b>${esc(c.name)}</b> ${c.is_staff ? `<span class="pill scheduled">Kavora team</span>` : ""}<div class="muted small">${K().ago(c.created_at)} · on <a href="${K().CFG.site}/news/${esc(c.article_slug)}.html#comments" target="_blank">${esc(T[c.article_slug] || c.article_slug)}</a></div></div></div>
          ${c.parent_id && P[c.parent_id] ? `<blockquote class="cm-q">↪ <b>${esc(P[c.parent_id].name)}</b>: ${esc(P[c.parent_id].body.slice(0, 140))}</blockquote>` : ""}
          <div class="cm-b">${esc(c.body)}</div>
          <div class="cm-a">
            ${c.status !== "approved" ? `<button class="btn sm primary" data-a="approved">✅ Approve</button>` : `<button class="btn sm" data-a="pending">↩ Unpublish</button>`}
            ${c.status === "approved" ? `<button class="btn sm" data-a="reply">💬 Reply</button>` : ""}
            ${c.status !== "spam" ? `<button class="btn sm" data-a="spam">🚫 Spam</button>` : ""}
            <button class="btn sm danger" data-a="del">🗑 Delete</button>
          </div></div>`).join("");
      $$("[data-a]", el).forEach((b) => b.onclick = async () => {
        const c = data.find((x) => x.id === b.closest(".cm").dataset.id), a = b.dataset.a;
        if (a === "del") { if (!(await K().confirmBox("Delete comment?", esc(c.body.slice(0, 200))))) return; const { error } = await sb.from("comments").delete().eq("id", c.id); if (error) return toast(error.message, "bad"); }
        else if (a === "reply") return replyBox(c, () => { counts(); load(); });
        else { const { error } = await sb.from("comments").update({ status: a }).eq("id", c.id); if (error) return toast(error.message, "bad"); toast(a === "approved" ? "Approved — visible on the website ✓" : "Updated", "ok"); }
        counts(); load();
      });
    };
    $$("#cmTabs button").forEach((b) => b.onclick = () => { cTab = b.dataset.k; $$("#cmTabs button").forEach((x) => x.classList.toggle("on", x === b)); load(); });
    $("#cmQ").oninput = K().debounce(load, 300);
    counts(); load();
  };
  function replyBox(c, after) {
    const me = K().ME;
    const m = K().modal("💬 Reply as Kavora News", `
      <blockquote class="cm-q"><b>${esc(c.name)}</b>: ${esc(c.body.slice(0, 300))}</blockquote>
      <label>Your name<input type="text" id="rpN" value="${esc(me.display_name || "Kavora News")}" maxlength="60"></label>
      <label>Reply<textarea id="rpB" rows="4" maxlength="2000" autofocus></textarea></label>`,
    { footer: `<button class="btn" data-x>Cancel</button><button class="btn primary" id="rpS">Post reply</button>` });
    $("#rpS", m).onclick = async () => {
      const body = $("#rpB", m).value.trim(), name = $("#rpN", m).value.trim() || "Kavora News";
      if (body.length < 2) return toast("Write a reply", "bad");
      const { error } = await K().sb.from("comments").insert({ article_slug: c.article_slug, parent_id: c.parent_id || c.id, name, body, status: "approved", is_staff: true, author_id: me.id });
      if (error) return toast(error.message, "bad");
      m.close(); toast("Reply posted ✓", "ok"); after && after();
    };
  }

  /* =====================================================
     SOCIAL POST MAKER
     ===================================================== */
  const FORMATS = {
    square: { w: 1080, h: 1080, label: "Square 1:1 · Facebook / Instagram post" },
    link: { w: 1200, h: 630, label: "Wide 1.91:1 · Facebook link / X" },
    story: { w: 1080, h: 1920, label: "Story 9:16 · WhatsApp status / IG story" },
  };
  const C = { red: "#C8102E", navy: "#0B1F3A", gold: "#F2B705" };
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => rej(new Error("Couldn't load image")); i.src = src; });
  const cover = (ctx, img, x, y, W, H) => { const r = Math.max(W / img.width, H / img.height), w = img.width * r, h = img.height * r; ctx.save(); ctx.beginPath(); ctx.rect(x, y, W, H); ctx.clip(); ctx.drawImage(img, x + (W - w) / 2, y + (H - h) / 2, w, h); ctx.restore(); };
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };

  window.KVSocial = async function (slug) {
    const v = K().view(), sb = K().sb;
    const { data: arts, error } = await sb.from("articles").select("id,slug,title,summary,lang,category,image_url,status,published_at,breaking").order("published_at", { ascending: false }).limit(60);
    if (error) { v.innerHTML = `<div class="card">${esc(error.message)}</div>`; return; }
    if (!arts.length) { v.innerHTML = `<div class="card empty"><b>📱</b>Write an article first.</div>`; return; }
    const st = { a: arts.find((x) => x.slug === slug) || arts[0], fmt: "square", style: "classic", label: "", img: null, logo: null };
    v.innerHTML = `
      <div class="card"><h3>📱 Social post maker <span class="muted small">one click → image + caption for Facebook, WhatsApp, Instagram, TikTok</span></h3>
        <div class="ds">
          <div class="ds-l">
            <label>Story<select id="soA">${arts.map((a) => `<option value="${esc(a.slug)}">${a.status === "draft" ? "📝 " : ""}${esc(a.title.slice(0, 70))}</option>`).join("")}</select></label>
            <label>Size<select id="soF">${Object.entries(FORMATS).map(([k, f]) => `<option value="${k}">${f.label}</option>`).join("")}</select></label>
            <label>Style<select id="soS"><option value="classic">Classic (photo + headline)</option><option value="breaking">⚡ Breaking news</option><option value="quote">Big headline (no photo)</option></select></label>
            <label>Label<input type="text" id="soL" maxlength="26" list="soLabs"><datalist id="soLabs"><option>ප්‍රවෘත්ති</option><option>⚡ උණුසුම් පුවත්</option><option>BREAKING</option><option>විශේෂ වාර්තාව</option><option>ක්‍රීඩා</option><option>තාක්ෂණ</option></datalist></label>
            <label>Headline <span class="hint">*stars* = gold words</span><textarea id="soH" rows="3" maxlength="140"></textarea></label>
            <label>Caption<textarea id="soC" rows="7"></textarea></label>
            <div class="row"><button class="btn sm" id="soCopy">📋 Copy caption</button><button class="btn sm ghost" id="soReset">↺ Reset text</button></div>
          </div>
          <div class="ds-r">
            <div class="so-stage"><canvas id="soCv"></canvas></div>
            <div class="row" style="margin-top:12px;justify-content:center">
              <button class="btn primary" id="soDl">⬇ Download image</button>
              <button class="btn yt" id="soShare">📤 Share…</button>
              <a class="btn" id="soFb" target="_blank" rel="noopener">Facebook ↗</a>
              <a class="btn" id="soWa" target="_blank" rel="noopener">WhatsApp ↗</a>
            </div>
            <p class="muted small" style="text-align:center">On a phone, <b>Share…</b> sends the image + caption straight to WhatsApp, Facebook or Instagram.</p>
          </div>
        </div></div>`;
    const cv = $("#soCv"), ctx = cv.getContext("2d");
    try { await Promise.all([document.fonts.load('700 60px "Noto Sans Sinhala"', "ශ්‍රී"), document.fonts.load('800 40px "Inter"', "K")]); } catch {}
    st.logo = await loadImg("/assets/img/brand/kavora-logo-horizontal.svg").catch(() => null);
    const url = () => `${K().CFG.site}/news/${st.a.slug}.html`;
    const defaults = () => {
      st.label = st.a.breaking ? (st.a.lang === "en" ? "BREAKING" : "⚡ උණුසුම් පුවත්") : catLabel(st.a.category) === "—" ? "ප්‍රවෘත්ති" : (K().CATS[st.a.category] || "").split(" · ")[st.a.lang === "en" ? 0 : 1] || "ප්‍රවෘත්ති";
      $("#soL").value = st.label; $("#soH").value = st.a.title;
      const tags = st.a.lang === "en" ? "#KavoraNews #SriLanka #SriLankaNews" : "#KavoraNews #SriLankaNews #සිංහලපුවත් #LankaNews";
      $("#soC").value = `${st.a.breaking ? "⚡ " : "📰 "}${st.a.title}\n\n${st.a.summary || ""}\n\n👉 ${st.a.lang === "en" ? "Read more" : "සම්පූර්ණ පුවත"}: ${url()}\n\n${tags}`;
      $("#soFb").href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`;
      $("#soWa").href = `https://wa.me/?text=${encodeURIComponent($("#soC").value)}`;
    };
    const loadArtImg = async () => { st.img = null; const u = K().imgUrl(st.a.image_url); if (u) st.img = await loadImg(u).catch(() => null); };

    function tokens(t) { const out = []; let hi = false; String(t).split(/\s+/).filter(Boolean).forEach((w) => { let s = hi; if (w.startsWith("*")) { s = hi = true; w = w.slice(1); } let e = false; if (w.endsWith("*")) { e = true; w = w.slice(0, -1); } if (w) out.push({ w, hi: s }); if (e) hi = false; }); return out; }
    function fit(text, maxW, maxLines, big, small) {
      const toks = tokens(text); let fs = big, lines;
      for (; fs >= small; fs -= 4) {
        ctx.font = `700 ${fs}px "Noto Sans Sinhala", Inter, sans-serif`; const sp = ctx.measureText(" ").width; lines = []; let cur = [], cw = 0;
        for (const t of toks) { const w = ctx.measureText(t.w).width; if (cur.length && cw + sp + w > maxW) { lines.push(cur); cur = []; cw = 0; } cur.push({ ...t, width: w }); cw += (cur.length > 1 ? sp : 0) + w; }
        if (cur.length) lines.push(cur); if (lines.length <= maxLines) break;
      }
      fs = Math.max(fs, small); ctx.font = `700 ${fs}px "Noto Sans Sinhala", Inter, sans-serif`;
      if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1][lines[maxLines - 1].length - 1].w += "…"; }
      return { lines, fs, lh: fs * 1.25, sp: ctx.measureText(" ").width };
    }
    function text(r, x, y, center, W) {
      ctx.font = `700 ${r.fs}px "Noto Sans Sinhala", Inter, sans-serif`; ctx.textBaseline = "top"; ctx.textAlign = "left";
      r.lines.forEach((line, i) => { const lw = line.reduce((a, t) => a + t.width, 0) + r.sp * (line.length - 1); let cx = center ? (W - lw) / 2 : x; line.forEach((t) => { ctx.fillStyle = t.hi ? C.gold : "#fff"; ctx.fillText(t.w, cx, y + i * r.lh); cx += t.width + r.sp; }); });
    }
    function label(x, y, txt, color, s = 1) {
      if (!txt) return 0; ctx.font = `700 ${Math.round(34 * s)}px "Noto Sans Sinhala", Inter, sans-serif`;
      const w = ctx.measureText(txt).width + 44 * s, h = 62 * s;
      ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, -0.14, 1, 0, 0); ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); ctx.restore();
      ctx.fillStyle = color === C.gold ? C.navy : "#fff"; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillText(txt, x + 18 * s, y + h / 2 + 1); return h;
    }
    function draw() {
      const f = FORMATS[st.fmt], W = f.w, H = f.h; cv.width = W; cv.height = H;
      const s = W / 1080, head = $("#soH").value, lab = $("#soL").value.trim();
      const breaking = st.style === "breaking", quote = st.style === "quote" || !st.img;
      ctx.fillStyle = C.navy; ctx.fillRect(0, 0, W, H);
      const bg = ctx.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H / 2, Math.max(W, H)); bg.addColorStop(0, breaking ? "#5a0a17" : "#173b6e"); bg.addColorStop(1, "#050d1a"); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      const footH = Math.round(96 * s), maxTxtW = W - 100 * s;
      if (!quote) {
        const photoH = st.fmt === "link" ? H : st.fmt === "story" ? H * 0.56 : H * 0.6;
        if (st.fmt === "link") { cover(ctx, st.img, 0, 0, W, H); const g = ctx.createLinearGradient(0, H * 0.25, 0, H); g.addColorStop(0, "rgba(5,12,25,0)"); g.addColorStop(0.7, "rgba(5,12,25,.92)"); g.addColorStop(1, "rgba(5,12,25,.97)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
        else {
          const base = breaking ? "#2a0710" : "#0a1730";
          const lo = ctx.createLinearGradient(0, photoH, 0, H); lo.addColorStop(0, base); lo.addColorStop(1, breaking ? "#12030a" : "#050d1a"); ctx.fillStyle = lo; ctx.fillRect(0, photoH - 2, W, H - photoH + 2);
          cover(ctx, st.img, 0, 0, W, photoH);
          const g = ctx.createLinearGradient(0, photoH * 0.5, 0, photoH); g.addColorStop(0, base + "00"); g.addColorStop(0.75, base + "d9"); g.addColorStop(1, base); ctx.fillStyle = g; ctx.fillRect(0, 0, W, photoH + 1);
        }
        const lines = st.fmt === "link" ? 2 : st.fmt === "story" ? 5 : 3;
        const r = fit(head, maxTxtW, lines, Math.round((st.fmt === "link" ? 58 : st.fmt === "story" ? 86 : 70) * s), Math.round(40 * s));
        const blockH = r.lines.length * r.lh;
        const free = H - footH - photoH - blockH;
        const yTop = st.fmt === "link" ? H - footH - 26 * s - blockH : st.fmt === "story" ? photoH + Math.max(60 * s, free / 2 - 30 * s) : Math.min(photoH + 40 * s, H - footH - 40 * s - blockH);
        const lh = label(50 * s, yTop - 82 * s, lab, breaking ? C.red : C.red, s);
        ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 16 * s; text(r, 50 * s, yTop, false, W); ctx.shadowColor = "transparent";
        void lh;
      } else {
        // big headline card
        ctx.save(); ctx.globalAlpha = 0.07; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; for (let i = -H; i < W; i += 46 * s) { ctx.beginPath(); ctx.moveTo(i, H); ctx.lineTo(i + H, 0); ctx.stroke(); } ctx.restore();
        if (st.img) { ctx.globalAlpha = 0.22; cover(ctx, st.img, 0, 0, W, H); ctx.globalAlpha = 1; }
        const r = fit(head, maxTxtW, st.fmt === "link" ? 3 : 6, Math.round((st.fmt === "link" ? 64 : 84) * s), Math.round(44 * s));
        const blockH = r.lines.length * r.lh, yTop = (H - blockH) / 2 + 20 * s;
        if (lab) { ctx.font = `700 ${Math.round(34 * s)}px "Noto Sans Sinhala", Inter`; const lw = ctx.measureText(lab).width + 44 * s; label((W - lw) / 2, yTop - 100 * s, lab, C.red, s); }
        ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 16 * s; text(r, 0, yTop, true, W); ctx.shadowColor = "transparent";
      }
      if (breaking) { ctx.fillStyle = C.red; ctx.fillRect(0, 0, W, 14 * s); }
      // logo
      if (st.logo) { const lh = 52 * s, lw = lh * (671 / 110); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 20 * s; ctx.fillStyle = "rgba(255,255,255,.97)"; rr(ctx, 36 * s, 36 * s, lw + 32 * s, lh + 20 * s, 14 * s); ctx.fill(); ctx.shadowColor = "transparent"; ctx.drawImage(st.logo, 52 * s, 46 * s, lw, lh); }
      // footer bar
      ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(0, H - footH, W, footH - 14 * s);
      ctx.font = `700 ${Math.round(30 * s)}px Inter, sans-serif`; ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      ctx.fillText("🌐 kavoranewslk.github.io", 50 * s, H - footH / 2 - 6 * s);
      ctx.textAlign = "right"; ctx.fillStyle = C.gold; ctx.fillText("▶ @kavoranewstv", W - 50 * s, H - footH / 2 - 6 * s);
      ctx.fillStyle = C.red; ctx.fillRect(0, H - 14 * s, W * 0.62, 14 * s); ctx.fillStyle = C.gold; ctx.fillRect(W * 0.62, H - 14 * s, W * 0.02, 14 * s); ctx.fillStyle = C.navy; ctx.fillRect(W * 0.64, H - 14 * s, W * 0.36, 14 * s);
    }
    const blob = () => new Promise((res) => cv.toBlob(res, "image/jpeg", 0.92));
    const fname = () => `kavora-${st.a.slug.slice(0, 40)}-${st.fmt}.jpg`;
    $("#soA").value = st.a.slug; $("#soF").value = st.fmt;
    $("#soA").onchange = async () => { st.a = arts.find((x) => x.slug === $("#soA").value); defaults(); await loadArtImg(); draw(); history.replaceState(null, "", `#/social/${st.a.slug}`); };
    $("#soF").onchange = () => { st.fmt = $("#soF").value; draw(); };
    $("#soS").onchange = () => { st.style = $("#soS").value; if (st.style === "breaking" && !/BREAKING|උණුසුම්/.test($("#soL").value)) $("#soL").value = st.a.lang === "en" ? "BREAKING" : "⚡ උණුසුම් පුවත්"; draw(); };
    ["#soL", "#soH"].forEach((s) => $(s).oninput = draw);
    $("#soC").oninput = () => { $("#soWa").href = `https://wa.me/?text=${encodeURIComponent($("#soC").value)}`; };
    $("#soReset").onclick = () => { defaults(); draw(); };
    $("#soCopy").onclick = async () => { try { await navigator.clipboard.writeText($("#soC").value); toast("Caption copied ✓", "ok"); } catch { prompt("Copy:", $("#soC").value); } };
    $("#soDl").onclick = async () => { const b = await blob(); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = fname(); a.click(); };
    $("#soShare").onclick = async () => {
      const b = await blob(), file = new File([b], fname(), { type: "image/jpeg" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.clipboard.writeText($("#soC").value).catch(() => {}); await navigator.share({ files: [file], text: $("#soC").value, title: st.a.title }); } catch (e) { if (e.name !== "AbortError") toast(e.message, "bad"); }
      } else { toast("Sharing images works on phones. On a computer: Download, then upload to Facebook.", ""); $("#soDl").click(); }
    };
    defaults(); await loadArtImg(); draw();
  };
})();
