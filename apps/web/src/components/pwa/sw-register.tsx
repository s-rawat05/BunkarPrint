"use client";

import { useEffect } from "react";

/** Registers /sw.js in production builds (offline shell + cached static assets; API calls stay online-only). */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}
