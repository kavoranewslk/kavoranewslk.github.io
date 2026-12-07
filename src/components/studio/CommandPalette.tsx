"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { NAV } from "./Shell";
import { useStudio } from "./StudioContext";
import { fn, sb } from "./lib/sb";
import { cx, statusOf } from "./lib/util";
import { AddVideoDialog } from "./pages/VideoDialogs";
import { SIcon } from "./ui/icons";
import { useUI } from "./ui/UI";

interface Item {
  g: string;
  t: string;
  sub?: string;
  ic: ReactNode;
  k?: string;
  art?: boolean;
  run(): void;
}

interface ArtHit {
  id: string;
  title: string;
  lang: string;
  status: "draft" | "published";
  published_at: string | null;
}

export function CommandPalette({ onClose, toggleTheme }: { onClose(): void; toggleTheme(): void }) {
  const { me, rebuild } = useStudio();
  const { toast, dialog } = useUI();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [arts, setArts] = useState<ArtHit[]>([]);
  const [show, setShow] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    requestAnimationFrame(() => setShow(true));
  }, []);

  const actions = useMemo<Item[]>(
    () => [
      ...NAV.flatMap((g) =>
        g.items
          .filter((i) => !i.admin || me.role === "admin")
          .map<Item>((i) => ({ g: "Go to", t: i.label, ic: <SIcon name={i.icon} />, run: () => (location.hash = `#/${i.r}`) })),
      ),
      { g: "Actions", t: "New article", k: "N", ic: "＋", run: () => (location.hash = "#/new") },
      {
        g: "Actions",
        t: "Add YouTube video",
        ic: "▶",
        run: () => {
          location.hash = "#/videos";
          dialog((close) => <AddVideoDialog onClose={close} onDone={() => dispatchEvent(new Event("kv-videos-changed"))} />);
        },
      },
      {
        g: "Actions",
        t: "Sync YouTube channel now",
        ic: "⟳",
        run: async () => {
          const r = await fn<{ added: number }>("youtube_sync");
          if (r.ok) toast(`YouTube: ${r.added} new video(s)`, "ok");
          else toast(r.error, "bad");
        },
      },
      { g: "Actions", t: "Rebuild website", ic: "🚀", run: () => rebuild() },
      { g: "Actions", t: "Make a social post", ic: "📱", run: () => (location.hash = "#/social") },
      { g: "Actions", t: "Toggle dark mode", ic: "◐", run: toggleTheme },
      { g: "Actions", t: "View website", ic: "↗", run: () => open("/", "_blank") },
      { g: "Actions", t: "Sign out", ic: "⎋", run: () => sb().auth.signOut() },
    ],
    [me.role, dialog, toast, rebuild, toggleTheme],
  );

  // article search (debounced)
  useEffect(() => {
    const term = q.trim();
    const my = ++seq.current;
    if (term.length < 2) {
      setArts([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await sb()
        .from("articles")
        .select("id,title,lang,status,published_at")
        .ilike("title", `%${term.replace(/[%,()]/g, " ")}%`)
        .order("updated_at", { ascending: false })
        .limit(6);
      if (my === seq.current) setArts((data as ArtHit[]) || []);
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  const items = useMemo<Item[]>(() => {
    const term = q.trim().toLowerCase();
    return [
      ...arts.map<Item>((a) => ({ g: "Articles", t: a.title, sub: `${a.lang.toUpperCase()} · ${statusOf(a)}`, ic: a.lang.toUpperCase(), art: true, run: () => (location.hash = `#/edit/${a.id}`) })),
      ...actions.filter((a) => !term || a.t.toLowerCase().includes(term)),
    ];
  }, [arts, actions, q]);

  const cur = Math.min(sel, Math.max(0, items.length - 1));
  useEffect(() => {
    listRef.current?.querySelector(".cmdk-it.on")?.scrollIntoView({ block: "nearest" });
  }, [cur]);

  const runItem = (it?: Item) => {
    if (!it) return;
    onClose();
    it.run();
  };

  let lastGroup = "";
  return (
    <div className={cx("cmdk-ov", show && "show")} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cmdk-box" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="cmdk-in">
          <SIcon name="search" />
          <input
            autoFocus
            placeholder="Search articles, pages and actions…"
            aria-label="Search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            onKeyDown={(e) => {
              const n = Math.max(1, items.length);
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((cur + 1) % n);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((cur - 1 + n) % n);
              } else if (e.key === "Enter") {
                e.preventDefault();
                runItem(items[cur]);
              } else if (e.key === "Escape") onClose();
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="cmdk-list" ref={listRef}>
          {items.length ? (
            items.map((it, i) => {
              const head = it.g !== lastGroup ? <div className="cmdk-g">{(lastGroup = it.g)}</div> : null;
              return (
                <div key={`${it.g}-${it.t}-${i}`} style={{ display: "contents" }}>
                  {head}
                  <button className={cx("cmdk-it", i === cur && "on")} onClick={() => runItem(it)} onMouseMove={() => i !== cur && setSel(i)}>
                    <span className={cx("ci", it.art && "art")}>{it.ic}</span>
                    <span className="ct">
                      {it.t}
                      {it.sub && <small>{it.sub}</small>}
                    </span>
                    {it.k && <kbd>{it.k}</kbd>}
                  </button>
                </div>
              );
            })
          ) : (
            <div className="cmdk-empty">No results for “{q}”</div>
          )}
        </div>
        <div className="cmdk-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> navigate
          </span>
          <span>
            <kbd>Enter</kbd> open
          </span>
          <span>
            <kbd>N</kbd> new article
          </span>
        </div>
      </div>
    </div>
  );
}
