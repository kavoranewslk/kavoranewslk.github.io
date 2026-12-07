"use client";

import { useCallback, useEffect, useState } from "react";
import { SITE } from "@/lib/config";
import { useLoad, useStudio } from "../StudioContext";
import { sb } from "../lib/sb";
import type { CommentRow } from "../lib/types";
import { ago } from "../lib/util";
import { Empty, ErrorCard, Loading, Modal, useUI } from "../ui/UI";

type Tab = CommentRow["status"];
const TABS: [Tab, string][] = [
  ["pending", "⏳ Waiting"],
  ["approved", "✅ Approved"],
  ["spam", "🚫 Spam"],
];
let lastTab: Tab = "pending";

export function Comments() {
  const { me, settings, loadSettings, refreshPending } = useStudio();
  const { toast, confirm, dialog } = useUI();
  const [tab, setTab] = useState<Tab>(lastTab);
  const [qIn, setQIn] = useState("");
  const [q, setQ] = useState("");
  const [counts, setCounts] = useState<Record<Tab, number>>({ pending: 0, approved: 0, spam: 0 });
  const cfg = settings.comments || { enabled: true, moderation: "manual" };
  const [enabled, setEnabled] = useState(cfg.enabled !== false);
  const [moderation, setModeration] = useState(cfg.moderation || "manual");
  const canSettings = me.role === "admin" || me.role === "editor";

  useEffect(() => {
    const t = setTimeout(() => setQ(qIn.trim()), 300);
    return () => clearTimeout(t);
  }, [qIn]);

  const loadCounts = useCallback(async () => {
    const res = await Promise.all(TABS.map(([k]) => sb().from("comments").select("id", { count: "exact", head: true }).eq("status", k)));
    setCounts({ pending: res[0].count || 0, approved: res[1].count || 0, spam: res[2].count || 0 });
    refreshPending();
  }, [refreshPending]);
  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  const { data, error, loading, reload } = useLoad(async () => {
    let query = sb().from("comments").select("*").eq("status", tab).order("created_at", { ascending: false }).limit(200);
    if (q) {
      const s = q.replace(/[%,()]/g, " ");
      query = query.or(`body.ilike.%${s}%,name.ilike.%${s}%`);
    }
    const { data, error } = await query;
    if (error) throw error;
    const rows = (data as CommentRow[]) || [];
    const slugs = [...new Set(rows.map((c) => c.article_slug))];
    const parents = [...new Set(rows.map((c) => c.parent_id).filter(Boolean))] as string[];
    const [arts, pars] = await Promise.all([
      slugs.length ? sb().from("articles").select("slug,title").in("slug", slugs) : Promise.resolve({ data: [] }),
      parents.length ? sb().from("comments").select("id,name,body").in("id", parents) : Promise.resolve({ data: [] }),
    ]);
    return {
      rows,
      T: Object.fromEntries(((arts.data as { slug: string; title: string }[]) || []).map((a) => [a.slug, a.title])),
      P: Object.fromEntries(((pars.data as { id: string; name: string; body: string }[]) || []).map((p) => [p.id, p])),
    };
  }, [tab, q]);

  const refresh = () => {
    loadCounts();
    reload();
  };

  async function act(c: CommentRow, a: "approved" | "pending" | "spam" | "del") {
    if (a === "del") {
      if (!(await confirm("Delete comment?", c.body.slice(0, 200)))) return;
      const { error } = await sb().from("comments").delete().eq("id", c.id);
      if (error) return toast(error.message, "bad");
    } else {
      const { error } = await sb().from("comments").update({ status: a }).eq("id", c.id);
      if (error) return toast(error.message, "bad");
      toast(a === "approved" ? "Approved — visible on the website ✓" : "Updated", "ok");
    }
    refresh();
  }

  async function bulk() {
    if (!data) return;
    const ids = data.rows.map((c) => c.id);
    if (tab === "spam") {
      if (!(await confirm("Delete all spam?", `${ids.length} comments will be deleted forever.`))) return;
      await sb().from("comments").delete().in("id", ids);
    } else {
      if (!(await confirm("Approve all?", `${ids.length} comments will appear on the website.`, "Approve all"))) return;
      await sb().from("comments").update({ status: "approved" }).in("id", ids);
    }
    toast("Done ✓", "ok");
    refresh();
  }

  const n = data?.rows.length || 0;
  return (
    <>
      <div className="toolbar">
        <div className="seg" style={{ margin: 0 }}>
          {TABS.map(([k, l]) => (
            <button
              key={k}
              className={k === tab ? "on" : ""}
              onClick={() => {
                lastTab = k;
                setTab(k);
              }}
            >
              {l} <span className="cnt">{counts[k] ? `(${counts[k]})` : ""}</span>
            </button>
          ))}
        </div>
        <input type="search" placeholder="Search comments…" value={qIn} onChange={(e) => setQIn(e.target.value)} />
        <span style={{ flex: 1 }} />
        {n > 0 && tab !== "approved" && (
          <button className={`btn sm ${tab === "spam" ? "danger" : ""}`} onClick={bulk}>
            {tab === "pending" ? `✅ Approve all ${n}` : `🗑 Delete all ${n} spam`}
          </button>
        )}
      </div>
      {canSettings && (
        <div className="card cm-set">
          <b>Comment settings</b>
          <label className="check" style={{ margin: 0 }}>
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Comments open on the website
          </label>
          <label style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            Approval
            <select style={{ width: "auto" }} value={moderation} onChange={(e) => setModeration(e.target.value as "manual" | "auto")}>
              <option value="manual">Every comment needs approval (safest)</option>
              <option value="auto">Auto-approve (comments with links still wait)</option>
            </select>
          </label>
          <button
            className="btn sm primary"
            onClick={async () => {
              const { error } = await sb().from("settings").upsert({ key: "comments", value: { enabled, moderation } });
              if (error) return toast(error.message, "bad");
              await loadSettings();
              toast("Comment settings saved ✓", "ok");
            }}
          >
            Save
          </button>
        </div>
      )}
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorCard>{error}</ErrorCard>
      ) : !n ? (
        <Empty icon={tab === "pending" ? "🎉" : "💬"} card>
          {tab === "pending" ? "No comments waiting. All caught up!" : "Nothing here."}
        </Empty>
      ) : (
        data!.rows.map((c) => {
          const parent = c.parent_id ? data!.P[c.parent_id] : null;
          return (
            <div className="card cm" key={c.id}>
              <div className="cm-h">
                <span className="av">{(c.name || "?")[0].toUpperCase()}</span>
                <div>
                  <b>{c.name}</b> {c.is_staff && <span className="pill scheduled">Kavora team</span>}
                  <div className="muted small">
                    {ago(c.created_at)} · on{" "}
                    <a href={`${SITE.url}/news/${c.article_slug}.html#comments`} target="_blank" rel="noopener">
                      {data!.T[c.article_slug] || c.article_slug}
                    </a>
                  </div>
                </div>
              </div>
              {parent && (
                <blockquote className="cm-q">
                  ↪ <b>{parent.name}</b>: {parent.body.slice(0, 140)}
                </blockquote>
              )}
              <div className="cm-b">{c.body}</div>
              <div className="cm-a">
                {c.status !== "approved" ? (
                  <button className="btn sm primary" onClick={() => act(c, "approved")}>
                    ✅ Approve
                  </button>
                ) : (
                  <button className="btn sm" onClick={() => act(c, "pending")}>
                    ↩ Unpublish
                  </button>
                )}
                {c.status === "approved" && (
                  <button className="btn sm" onClick={() => dialog((close) => <ReplyDialog c={c} onClose={close} onDone={refresh} />)}>
                    💬 Reply
                  </button>
                )}
                {c.status !== "spam" && (
                  <button className="btn sm" onClick={() => act(c, "spam")}>
                    🚫 Spam
                  </button>
                )}
                <button className="btn sm danger" onClick={() => act(c, "del")}>
                  🗑 Delete
                </button>
              </div>
            </div>
          );
        })
      )}
    </>
  );
}

function ReplyDialog({ c, onClose, onDone }: { c: CommentRow; onClose(): void; onDone(): void }) {
  const { me } = useStudio();
  const { toast } = useUI();
  const [name, setName] = useState(me.display_name || "Kavora News");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title="💬 Reply as Kavora News"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn primary"
            disabled={busy}
            onClick={async () => {
              if (body.trim().length < 2) return toast("Write a reply", "bad");
              setBusy(true);
              const { error } = await sb()
                .from("comments")
                .insert({ article_slug: c.article_slug, parent_id: c.parent_id || c.id, name: name.trim() || "Kavora News", body: body.trim(), status: "approved", is_staff: true, author_id: me.id });
              setBusy(false);
              if (error) return toast(error.message, "bad");
              onClose();
              toast("Reply posted ✓", "ok");
              onDone();
            }}
          >
            Post reply
          </button>
        </>
      }
    >
      <blockquote className="cm-q">
        <b>{c.name}</b>: {c.body.slice(0, 300)}
      </blockquote>
      <label>
        Your name
        <input type="text" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Reply
        <textarea rows={4} maxLength={2000} autoFocus value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
    </Modal>
  );
}
