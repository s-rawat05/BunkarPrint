"use client";

import { useCallback, useEffect, useState } from "react";

import type { EvalResults } from "@/lib/types";

export type EvalState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "error" }
  | { status: "ok"; data: EvalResults };

export const REAL_RESULTS_URL = "/eval/results.json";
export const SYNTHETIC_RESULTS_URL = "/eval/results_synthetic.json";

/** Minimal shape check so a half-written or foreign JSON file never renders as numbers. */
export function isEvalResults(x: unknown): x is EvalResults {
  if (!x || typeof x !== "object") return false;
  const r = x as Partial<EvalResults>;
  return (
    (r.kind === "real" || r.kind === "synthetic") &&
    typeof r.thresholds?.T_accept === "number" &&
    typeof r.thresholds?.T_reject === "number" &&
    !!r.metrics?.at_thresholds?.FAR &&
    !!r.metrics?.at_thresholds?.FRR &&
    Array.isArray(r.roc) &&
    !!r.histogram &&
    Array.isArray(r.histogram.bin_edges)
  );
}

/** Same-origin static file copied from eval/ by scripts/sync-eval.mjs. 404 = not measured yet. */
let manifest: Promise<string[] | null> | null = null;

/** scripts/sync-eval.mjs writes /eval/manifest.json listing the result files that exist, so a missing
 * file ("not yet measured") is known without requesting it and logging a 404. */
function availableFiles(): Promise<string[] | null> {
  manifest ??= fetch("/eval/manifest.json", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((m: { files?: unknown } | null) => (Array.isArray(m?.files) ? (m.files as string[]) : null))
    .catch(() => null);
  return manifest;
}

export async function loadEval(url: string): Promise<EvalState> {
  try {
    const files = await availableFiles();
    if (files && !files.includes(url.split("/").pop() ?? "")) return { status: "missing" };
    const res = await fetch(url, { cache: "no-store" });
    if (res.status === 404) return { status: "missing" };
    if (!res.ok) return { status: "error" };
    const data: unknown = await res.json();
    return isEvalResults(data) ? { status: "ok", data } : { status: "error" };
  } catch {
    return { status: "error" };
  }
}

export function useEvalFile(url: string): EvalState & { retry: () => void } {
  const [state, setState] = useState<EvalState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    loadEval(url).then((s) => {
      if (alive) setState(s);
    });
    return () => {
      alive = false;
    };
  }, [url, attempt]);
  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((a) => a + 1);
  }, []);
  return { ...state, retry };
}
