"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { LOGO } from "@/lib/config";
import { CommandPalette } from "./CommandPalette";
import { useStudio } from "./StudioContext";
import { Channel } from "./channel/Channel";
import { sb } from "./lib/sb";
import { ago, cx } from "./lib/util";
import { Analytics } from "./pages/Analytics";
import { AppNotifications, AppUsers } from "./pages/AppHub";
import { Articles } from "./pages/Articles";
import { Comments } from "./pages/Comments";
import { Dashboard } from "./pages/Dashboard";
import { Editor } from "./pages/Editor";
import { Media } from "./pages/Media";
import { SettingsPage } from "./pages/Settings";
import { Social } from "./pages/Social";
import { Team } from "./pages/Team";
import { Videos } from "./pages/Videos";
import { SIcon, type StudioIconName } from "./ui/icons";

interface RouteDef {
  title: string;
  render(arg?: string): ReactNode;
}

export const ROUTES: Record<string, RouteDef> = {
  dashboard: { title: "Dashboard", render: () => <Dashboard /> },
  articles: { title: "Articles", render: () => <Articles /> },
  new: { title: "New article", render: () => <Editor id={null} /> },
  edit: { title: "Edit article", render: (id) => <Editor id={id || null} /> },
  comments: { title: "Comments", render: () => <Comments /> },
  analytics: { title: "Analytics", render: () => <Analytics /> },
  notifications: { title: "App notifications", render: () => <AppNotifications /> },
  apps: { title: "App users", render: () => <AppUsers /> },
  social: { title: "Social post maker", render: (slug) => <Social slug={slug} /> },
  videos: { title: "Videos · YouTube", render: () => <Videos /> },
  channel: { title: "YouTube channel", render: (tab) => <Channel initialTab={tab} /> },
  media: { title: "Media library", render: () => <Media /> },
  settings: { title: "Settings", render: () => <SettingsPage /> },
  team: { title: "Team", render: () => <Team /> },
};

export const NAV: { h: string; items: { r: string; label: string; icon: StudioIconName; admin?: boolean }[] }[] = [
  {
    h: "Newsroom",
    items: [
      { r: "dashboard", label: "Dashboard", icon: "dashboard" },
      { r: "articles", label: "Articles", icon: "articles" },
      { r: "comments", label: "Comments", icon: "comments" },
    ],
  },
  {
    h: "Audience",
    items: [
      { r: "analytics", label: "Analytics", icon: "analytics" },
      { r: "notifications", label: "Notifications", icon: "bell" },
      { r: "apps", label: "App users", icon: "phone" },
      { r: "social", label: "Social posts", icon: "social" },
    ],
  },
  {
    h: "Video",
    items: [
      { r: "videos", label: "Videos", icon: "videos" },
      { r: "channel", label: "YouTube channel", icon: "channel" },
    ],
  },
  {
    h: "Workspace",
    items: [
      { r: "media", label: "Media library", icon: "media" },
      { r: "settings", label: "Settings", icon: "settings" },
      { r: "team", label: "Team", icon: "team", admin: true },
    ],
  },
];

function parseHash(): { r: string; arg?: string } {
  const h = location.hash.replace(/^#\/?/, "");
  if (h.includes("=")) return { r: "dashboard" }; // auth fragments
  const [r = "dashboard", arg] = h.split("/");
  return ROUTES[r] ? { r, arg: arg ? decodeURIComponent(arg) : undefined } : { r: "dashboard" };
}

export function Shell() {
  const { me, build, pending, dirtyRef, setDirty } = useStudio();
  const [loc, setLoc] = useState(parseHash);
  const [navKey, setNavKey] = useState(0);
  const [sideOpen, setSideOpen] = useState(false);
  const [cmdk, setCmdk] = useState(false);
  const [theme, setThemeState] = useState<"light" | "dark">(() => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"));
  const last = useRef(location.hash);
  const suppress = useRef(false);

  const setTheme = useCallback((t: "light" | "dark") => {
    document.documentElement.dataset.theme = t;
    try {
      localStorage.setItem("kv-theme", t);
    } catch {
      /* ignore */
    }
    setThemeState(t);
  }, []);
  const toggleTheme = useCallback(() => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"), [setTheme]);

  // hash router with an unsaved-changes guard
  useEffect(() => {
    const onHash = () => {
      if (suppress.current) {
        suppress.current = false;
        return;
      }
      if (dirtyRef.current && !confirm("You have unsaved changes. Leave anyway?")) {
        suppress.current = true;
        location.hash = last.current;
        return;
      }
      setDirty(false);
      last.current = location.hash;
      setLoc(parseHash());
      setNavKey((n) => n + 1);
      setSideOpen(false);
      scrollTo(0, 0);
    };
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, [dirtyRef, setDirty]);

  // keyboard: Ctrl/⌘K palette · N new article · / search
  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      return /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdk(true);
        return;
      }
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".modal, .cmdk-ov")) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        location.hash = "#/new";
      }
      if (e.key === "/") {
        e.preventDefault();
        setCmdk(true);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const name = loc.r;
  const navR = name === "edit" || name === "new" ? "articles" : name;
  const group = NAV.find((g) => g.items.some((i) => i.r === navR))?.h;
  const title = ROUTES[name].title;
  const running = build && build.status !== "completed";

  return (
    <div className="app">
      <title>{`${title} · Kavora Studio`}</title>
      <aside className={cx("side", sideOpen && "open")} id="side">
        <a className="brand" href="#/dashboard">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO.dark} alt="Kavora News" width={176} height={29} />
          <span>STUDIO</span>
        </a>
        <a className={cx("side-new", name === "new" && "on")} href="#/new">
          <SIcon name="plus" />
          <span>New article</span>
          <kbd>N</kbd>
        </a>
        <nav id="nav">
          {NAV.map((g) => (
            <div key={g.h} style={{ display: "contents" }}>
              <div className="nav-h">{g.h}</div>
              {g.items
                .filter((i) => !i.admin || me.role === "admin")
                .map((i) => (
                  <a key={i.r} href={`#/${i.r}`} className={cx(navR === i.r && "on")}>
                    <i>
                      <SIcon name={i.icon} />
                    </i>
                    {i.label}
                    {i.r === "comments" && pending > 0 && <span className="nav-badge">{pending}</span>}
                  </a>
                ))}
            </div>
          ))}
          <a href="/studio/api.html" target="_blank" rel="noopener">
            <i>
              <SIcon name="code" />
            </i>
            API docs
            <em className="ext">
              <SIcon name="ext" />
            </em>
          </a>
        </nav>
        <div className="side-foot">
          <div className="me">
            <span className="av">{(me.display_name || me.email)[0].toUpperCase()}</span>
            <div>
              <b>{me.display_name || me.email.split("@")[0]}</b>
              <span className="role">
                {me.role} · {me.email}
              </span>
            </div>
          </div>
          <button
            className="icon-b"
            title="Sign out"
            aria-label="Sign out"
            onClick={async () => {
              await sb().auth.signOut();
              history.replaceState(null, "", location.pathname);
            }}
          >
            <SIcon name="logout" />
          </button>
        </div>
      </aside>
      <div className="scrim" onClick={() => setSideOpen(false)} />
      <div className="main">
        <header className="top">
          <button className="icon-b menu-btn" aria-label="Menu" onClick={() => setSideOpen((v) => !v)}>
            <SIcon name="menu" />
          </button>
          <div className="top-title">
            <h2>{title}</h2>
            <span className="crumb">Kavora Studio{group ? ` / ${group}` : ""}</span>
          </div>
          <button className="cmdk" onClick={() => setCmdk(true)}>
            <SIcon name="search" />
            <span>Search or jump to…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div className="top-r">
            <span className={cx("build", build && (running ? "run" : build.conclusion === "success" ? "ok" : "bad"))} title="Website build status">
              {build && (
                <a href={build.url} target="_blank" rel="noopener" style={{ color: "inherit", textDecoration: "none" }}>
                  {running ? "⟳ Site updating…" : build.conclusion === "success" ? "● Site live" : "✖ Build failed"} · {ago(build.created_at)}
                </a>
              )}
            </span>
            <a className="icon-b" href="#/comments" title="Comments waiting" aria-label="Comments waiting">
              <SIcon name="bell" />
              {pending > 0 && <b className="dot">{pending > 9 ? "9+" : pending}</b>}
            </a>
            <button className="icon-b" title="Dark / light" aria-label="Toggle theme" onClick={toggleTheme}>
              <SIcon name={theme === "dark" ? "sun" : "moon"} />
            </button>
            <a className="btn sm ghost view-site" href="/" target="_blank" rel="noopener">
              View site <SIcon name="ext" />
            </a>
          </div>
        </header>
        <main className="view" key={`${name}/${loc.arg ?? ""}/${navKey}`}>
          {ROUTES[name].render(loc.arg)}
        </main>
      </div>
      {cmdk && <CommandPalette onClose={() => setCmdk(false)} toggleTheme={toggleTheme} />}
    </div>
  );
}
