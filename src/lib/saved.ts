"use client";

/** Saved stories (bookmarks) — kept on the device, readable offline. */
import { useCallback, useEffect, useState } from "react";
import type { Lang } from "./types";

export interface SavedItem {
  slug: string;
  title: string;
  summary: string;
  image: string;
  category: string;
  lang: Lang;
  published: string;
  /** site-relative URL with leading slash */
  url: string;
  author?: string;
  savedAt: number;
  /** article body for offline reading */
  body_html?: string;
}

const KEY = "kn-saved";
const EVT = "kn-saved-change";
const MAX = 150;

export function readSaved(): SavedItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function write(list: SavedItem[]) {
  const trimmed = list.slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    // storage full — drop offline bodies of the oldest items and retry
    try { localStorage.setItem(KEY, JSON.stringify(trimmed.map((s, i) => (i > 20 ? { ...s, body_html: undefined } : s)))); } catch { /* give up */ }
  }
  dispatchEvent(new Event(EVT));
}

export function useSaved() {
  const [items, setItems] = useState<SavedItem[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => setItems(readSaved());
    load();
    setReady(true);
    addEventListener(EVT, load);
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) load(); };
    addEventListener("storage", onStorage);
    return () => { removeEventListener(EVT, load); removeEventListener("storage", onStorage); };
  }, []);

  const has = useCallback((slug: string) => items.some((i) => i.slug === slug), [items]);
  const save = useCallback((item: Omit<SavedItem, "savedAt">) => {
    write([{ ...item, savedAt: Date.now() }, ...readSaved().filter((i) => i.slug !== item.slug)]);
  }, []);
  const remove = useCallback((slug: string) => write(readSaved().filter((i) => i.slug !== slug)), []);
  const clear = useCallback(() => write([]), []);
  return { items, ready, has, save, remove, clear };
}
