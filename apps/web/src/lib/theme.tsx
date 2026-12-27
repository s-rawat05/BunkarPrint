"use client";

import { useEffect, useSyncExternalStore } from "react";

import { THEME_KEY, useLocal, writeLocal } from "@/lib/local";

export type Theme = "light" | "dark";

function subscribeHtmlClass(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
}

/** Whether <html> currently has the `dark` class (set before paint by the inline script). */
function useHtmlDark(): boolean {
  return useSyncExternalStore(
    subscribeHtmlClass,
    () => document.documentElement.classList.contains("dark"),
    () => false, // server + hydration: identical markup, then corrected after hydration
  );
}

const setTheme = (t: Theme) => writeLocal(THEME_KEY, t);

export function useTheme(): [Theme, (t: Theme) => void] {
  const stored = useLocal(THEME_KEY);
  const htmlDark = useHtmlDark();
  const theme: Theme = stored === "dark" || stored === "light" ? stored : htmlDark ? "dark" : "light";
  return [theme, setTheme];
}

/** Applies an explicit user choice; without one, the system preference applied before paint stays. */
export function ThemeSync() {
  const stored = useLocal(THEME_KEY);
  useEffect(() => {
    if (stored !== "dark" && stored !== "light") return;
    document.documentElement.classList.toggle("dark", stored === "dark");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", stored === "dark" ? "#0e1712" : "#e3f0dc");
  }, [stored]);
  return null;
}
