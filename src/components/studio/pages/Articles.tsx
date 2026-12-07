"use client";

import { useEffect, useState } from "react";
import { useLoad, useStudio } from "../StudioContext";
import { sb } from "../lib/sb";
import type { Article } from "../lib/types";
import { articleUrl, catLabel, CATS, fmt, imgUrl, statusOf, ytThumb } from "../lib/util";
import { Empty, Loading, useUI } from "../ui/UI";

const PAGE = 25;
type Row = Pick<
  Article,
  "id" | "slug" | "title" | "lang" | "category" | "status" | "published_at" | "updated_at" | "image_url" | "youtube_id" | "views" | "featured" | "breaking" | "author_name"
>;

/** Filters survive navigating to the editor and back (like the old Studio). */
const listState = { q: "", lang: "", status: "", cat: "", page: 0 };

export function Articles() {
  const { me, rebuild } = useStudio();
  const { toast, confirm } = useUI();
  const [f, setF] = useState(listState);
  const [qInput, setQInput] = useState(listState.q);

  useEffect(() => {
    Object.assign(listState, f);
  }, [f]);
  useEffect(() => {
    const t = setTimeout(() => setF((s) => (s.q === qInput.trim() ? s : { ...s, q: qInput.trim(), page: 0 })), 300);
    return () => clearTimeout(t);
  }, [qInput]);

  const { data, error, loading, reload } = useLoad(async () => {
    const now = new Date().toISOString();
    let q = sb()
      .from("articles")
      .select("id,slug,title,lang,category,status,published_at,updated_at,image_url,youtube_id,views,featured,breaking,author_name", { count: "exact" });
    if (f.q) q = q.ilike("title", `%${f.q}%`);
    if (f.lang) q = q.eq("lang", f.lang);
    if (f.cat) q = q.eq("category", f.cat);
    if (f.status === "draft") q = q.eq("status", "draft");
    if (f.status === "published") q = q.eq("status", "published").lte("published_at", now);
    if (f.status === "scheduled") q = q.eq("status", "published").gt("published_at", now);
    const { data, count, error } = await q
      .order("published_at", { ascending: false, nullsFirst: true })
      .order("updated_at", { ascending: false })
      .range(f.page * PAGE, f.page * PAGE + PAGE - 1);
    if (error) throw error;
    return { rows: (data as Row[]) || [], count: count || 0 };
  }, [f]);

  const set = (patch: Partial<typeof f>) => setF((s) => ({ ...s, ...patch, page: "page" in patch ? patch.page! : 0 }));

  async function del(a: Row) {
    if (!(await confirm("Delete article?", <>“{a.title}” will be removed from the website permanently.</>))) return;
    const { error } = await sb().from("articles").delete().eq("id", a.id);
    if (error) return toast(error.message, "bad");
    toast("Deleted", "ok");
    rebuild(true);
    reload();
  }

  async function dup(a: Row) {
    const { data: full, error: e1 } = await sb().from("articles").select("*").eq("id", a.id).single();
    if (e1 || !full) return toast(e1?.message || "Not found", "bad");
    const { id: _id, created_at: _c, updated_at: _u, ...rest } = full as Article;
    void _id;
    void _c;
    void _u;
    const copy = { ...rest, title: rest.title + " (copy)", slug: `${rest.slug}-copy-${Date.now().toString(36).slice(-4)}`, status: "draft", published_at: null, views: 0, author_id: me.id };
    const { data: n, error } = await sb().from("articles").insert(copy).select("id").single();
    if (error) return toast(error.message, "bad");
    location.hash = `#/edit/${(n as { id: string }).id}`;
  }

  const pages = data ? Math.ceil(data.count / PAGE) : 0;
  return (
    <>
      <div className="toolbar">
        <input type="search" placeholder="Search titles…" value={qInput} onChange={(e) => setQInput(e.target.value)} />
        <select value={f.lang} onChange={(e) => set({ lang: e.target.value })}>
          <option value="">All languages</option>
          <option value="si">සිංහල</option>
          <option value="en">English</option>
        </select>
        <select value={f.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="scheduled">Scheduled</option>
          <option value="draft">Drafts</option>
        </select>
        <select value={f.cat} onChange={(e) => set({ cat: e.target.value })}>
          <option value="">All categories</option>
          {Object.entries(CATS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <span style={{ flex: 1 }} />
        <a className="btn primary" href="#/new">
          ＋ New article
        </a>
      </div>
      <div className="card" style={{ padding: "6px 10px" }}>
        <div className="tbl-wrap">
          {loading && !data ? (
            <Loading />
          ) : error ? (
            <p>{error}</p>
          ) : !data?.rows.length ? (
            <Empty icon="🗞️">No articles found</Empty>
          ) : (
            <table className="tbl">
              <thead>
                <tr>
                  <th />
                  <th>Title</th>
                  <th className="hide-m">Category</th>
                  <th>Status</th>
                  <th className="hide-m">Date (SL)</th>
                  <th className="hide-m">Reads</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.rows.map((a) => {
                  const s = statusOf(a);
                  const th = a.image_url ? imgUrl(a.image_url) : a.youtube_id ? ytThumb(a.youtube_id) : "";
                  return (
                    <tr key={a.id}>
                      <td>
                        {th ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className="thumb" src={th} alt="" loading="lazy" />
                        ) : (
                          <div className="thumb" />
                        )}
                      </td>
                      <td>
                        <a className="t" href={`#/edit/${a.id}`}>
                          {a.title}
                        </a>
                        <div className="small muted" style={{ marginTop: 3 }}>
                          <span className="pill lang">{a.lang}</span> {a.featured ? "⭐ " : ""}
                          {a.breaking ? "⚡ " : ""}
                          {a.youtube_id && (
                            <>
                              <span className="pill yt">▶ video</span>{" "}
                            </>
                          )}
                          {a.author_name || ""}
                        </div>
                      </td>
                      <td className="hide-m">{catLabel(a.category)}</td>
                      <td>
                        <span className={`pill ${s}`}>{s}</span>
                      </td>
                      <td className="hide-m small">{fmt(a.published_at)}</td>
                      <td className="hide-m">{a.views ?? 0}</td>
                      <td className="acts">
                        <a className="btn sm" href={`#/edit/${a.id}`}>
                          Edit
                        </a>
                        <a className="btn sm ghost" href={`#/social/${a.slug}`} title="Make a Facebook / WhatsApp post">
                          📱
                        </a>
                        {s === "published" && (
                          <a className="btn sm ghost" href={articleUrl(a)} target="_blank" rel="noopener" title="View">
                            ↗
                          </a>
                        )}
                        <button className="btn sm ghost" title="Duplicate" onClick={() => dup(a)}>
                          ⧉
                        </button>
                        {me.role !== "writer" && (
                          <button className="btn sm danger" title="Delete" onClick={() => del(a)}>
                            🗑
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <div className="pager">
        {data &&
          (pages > 1 ? (
            <>
              <button className="btn sm" disabled={!f.page} onClick={() => set({ page: f.page - 1 })}>
                ← Prev
              </button>
              <span className="muted small">
                Page {f.page + 1} / {pages} · {data.count} articles
              </span>
              <button className="btn sm" disabled={f.page + 1 >= pages} onClick={() => set({ page: f.page + 1 })}>
                Next →
              </button>
            </>
          ) : data.count ? (
            <span className="muted small">{data.count} article(s)</span>
          ) : null)}
      </div>
    </>
  );
}
