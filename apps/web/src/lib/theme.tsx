"use client";

import { useEffect } from "react";
import { THEME_KEY, useLocal, writeLocal } from "@/lib/local";

export type Theme = "light" | "dark";

export function useTheme(): [Theme, (t: Theme) => void] {
  const stored = useLocal(THEME_KEY);
  const theme: Theme =
    stored === "dark" || stored === "light"
      ? stored
      : typeof document !== "undefined" && document.documentElement.classList.contains("dark")
        ? "dark"
        : "light";
  return [theme, (t) => writeLocal(THEME_KEY, t)];
}

export function ThemeSync() {
  const [theme] = useTheme();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0e1712" : "#e3f0dc");
  }, [theme]);
  return null;
}
