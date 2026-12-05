"use client";
import { useCallback, useSyncExternalStore } from "react";

/**
 * Saved templates and recently viewed templates, kept on this device (localStorage).
 * Lists of design names. Private windows or blocked storage fall back to memory for the
 * page's life, so the hearts still work; nothing here is needed for anything to render.
 */
type Key = "nm-saved" | "nm-recent";
const EVT = "nm-lists";
const EMPTY: string[] = [];
const memory = new Map<Key, string>();
const cache = new Map<Key, { raw: string | null; list: string[] }>();

function getRaw(key: Key): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

function read(key: Key): string[] {
  const raw = getRaw(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.list;
  let list = EMPTY;
  try {
    const v: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(v)) list = v.filter((x): x is string => typeof x === "string").slice(0, 100);
  } catch {
    list = EMPTY;
  }
  cache.set(key, { raw, list });
  return list;
}

function write(key: Key, list: string[]) {
  const raw = JSON.stringify(list);
  try {
    window.localStorage.setItem(key, raw);
  } catch {
    memory.set(key, raw);
  }
  window.dispatchEvent(new Event(EVT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVT, cb);
    window.removeEventListener("storage", cb);
  };
}

const useList = (key: Key) => useSyncExternalStore(subscribe, () => read(key), () => EMPTY);

/** Hearted templates, newest first. */
export function useSaved() {
  const saved = useList("nm-saved");
  const toggle = useCallback((name: string) => {
    const cur = read("nm-saved");
    write("nm-saved", cur.includes(name) ? cur.filter((x) => x !== name) : [name, ...cur].slice(0, 100));
  }, []);
  return { saved, toggle };
}

/** The last eight templates opened in a preview, newest first. */
export function useRecent() {
  const recent = useList("nm-recent");
  const push = useCallback((name: string) => {
    const cur = read("nm-recent");
    if (cur[0] === name) return;
    write("nm-recent", [name, ...cur.filter((x) => x !== name)].slice(0, 8));
  }, []);
  const clear = useCallback(() => write("nm-recent", []), []);
  return { recent, push, clear };
}
