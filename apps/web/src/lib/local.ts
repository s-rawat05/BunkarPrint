"use client";

// localStorage wrapped in try/catch (Safari private mode, disabled storage) + a tiny external store
// so components re-render when the value changes.
import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

export function readLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: keep working in memory for this session */
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = () => cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLocal(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readLocal(key),
    () => null,
  );
}

export const COOP_KEY = "bp.coopKey";
export const LOCALE_KEY = "bp.locale";
export const THEME_KEY = "bp.theme";

// Setters are module-level so their identity is stable across renders (they are used in effect deps).
const setCoopKey = (k: string | null) => writeLocal(COOP_KEY, k);

export function useCoopKey(): [string | null, (k: string | null) => void] {
  const v = useLocal(COOP_KEY);
  return [v, setCoopKey];
}
