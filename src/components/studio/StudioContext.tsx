"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { fn, sb } from "./lib/sb";
import type { BuildRun, Me, Settings } from "./lib/types";
import { errMsg } from "./lib/util";
import { useUI } from "./ui/UI";

interface StudioCtx {
  me: Me;
  setMe(m: Me): void;
  settings: Settings;
  loadSettings(): Promise<Settings>;
  /** Triggers the GitHub Pages rebuild (debounced) so static article pages refresh. */
  rebuild(quiet?: boolean): void;
  build: BuildRun | null;
  refreshBuild(): void;
  pending: number;
  refreshPending(): void;
  dirtyRef: RefObject<boolean>;
  setDirty(v: boolean): void;
}

const Ctx = createContext<StudioCtx | null>(null);

export function useStudio() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useStudio outside StudioProvider");
  return c;
}

export async function fetchSettings(): Promise<Settings> {
  const { data } = await sb().from("settings").select("key,value");
  return Object.fromEntries((data || []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
}

export function StudioProvider({ me: initialMe, settings: initialSettings, children }: { me: Me; settings: Settings; children: ReactNode }) {
  const { toast } = useUI();
  const [me, setMe] = useState(initialMe);
  const [settings, setSettings] = useState(initialSettings);
  const [build, setBuild] = useState<BuildRun | null>(null);
  const [pending, setPending] = useState(0);
  const dirtyRef = useRef(false);
  const fastPoll = useRef<ReturnType<typeof setInterval> | null>(null);
  const rebuildTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadSettings = useCallback(async () => {
    const s = await fetchSettings();
    setSettings(s);
    return s;
  }, []);

  const refreshBuild = useCallback(async () => {
    if (document.hidden) return;
    const r = await fn<{ run: BuildRun | null }>("build_status");
    if (!r.ok || !r.run) {
      setBuild(null);
      return;
    }
    setBuild(r.run);
    const running = r.run.status !== "completed";
    if (running && !fastPoll.current) fastPoll.current = setInterval(refreshBuild, 8000);
    if (!running && fastPoll.current) {
      clearInterval(fastPoll.current);
      fastPoll.current = null;
    }
  }, []);

  const rebuild = useCallback(
    (quiet = false) => {
      if (rebuildTimer.current) clearTimeout(rebuildTimer.current);
      rebuildTimer.current = setTimeout(async () => {
        const r = await fn("rebuild");
        if (r.ok) {
          if (!quiet) toast("Website update started — static pages ready in ~1 minute", "ok");
          setTimeout(refreshBuild, 4000);
        } else toast("Couldn't start website build: " + (r.error || ""), "bad");
      }, 1500);
    },
    [toast, refreshBuild],
  );

  const refreshPending = useCallback(async () => {
    try {
      const { count } = await sb().from("comments").select("id", { count: "exact", head: true }).eq("status", "pending");
      setPending(count || 0);
    } catch (e) {
      console.warn(errMsg(e));
    }
  }, []);

  useEffect(() => {
    refreshBuild();
    refreshPending();
    const a = setInterval(refreshBuild, 45000);
    const b = setInterval(() => !document.hidden && refreshPending(), 60000);
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    addEventListener("beforeunload", beforeUnload);
    return () => {
      clearInterval(a);
      clearInterval(b);
      if (fastPoll.current) clearInterval(fastPoll.current);
      removeEventListener("beforeunload", beforeUnload);
    };
  }, [refreshBuild, refreshPending]);

  const setDirty = useCallback((v: boolean) => {
    dirtyRef.current = v;
  }, []);

  const value = useMemo<StudioCtx>(
    () => ({ me, setMe, settings, loadSettings, rebuild, build, refreshBuild, pending, refreshPending, dirtyRef, setDirty }),
    [me, settings, loadSettings, rebuild, build, refreshBuild, pending, refreshPending, setDirty],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Small async-data hook: runs `load` on mount / when deps change; `reload()` re-runs it. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    load().then(
      (data) => live && setState({ data, loading: false }),
      (e) => live && setState({ error: errMsg(e), loading: false }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  const reload = useCallback(() => setN((x) => x + 1), []);
  return { ...state, reload };
}
