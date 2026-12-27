"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Series colours for the evaluation charts. Validated with the dataviz palette checker against the
 * glass surfaces (light ≈ #f3f7f2, dark ≈ #18221c), all pairs: CVD ΔE ≥ 7.8, normal-vision ΔE ≥ 26,
 * contrast ≥ 3:1. Rows are always labelled, so colour is never the only identity channel.
 */
export const SERIES = {
  genuine: { fill: "fill-[#4f8a35] dark:fill-[#6ba34a]", stroke: "stroke-[#4f8a35] dark:stroke-[#6ba34a]", bg: "bg-[#4f8a35] dark:bg-[#6ba34a]" },
  impostor: { fill: "fill-[#257de0] dark:fill-[#338ced]", stroke: "stroke-[#257de0] dark:stroke-[#338ced]", bg: "bg-[#257de0] dark:bg-[#338ced]" },
  same_bolt: { fill: "fill-[#d6407f] dark:fill-[#e24d8b]", stroke: "stroke-[#d6407f] dark:stroke-[#e24d8b]", bg: "bg-[#d6407f] dark:bg-[#e24d8b]" },
} as const;

export type SeriesKey = keyof typeof SERIES;

/** Round, human tick values covering [min, max]. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [min];
  const raw = (max - min) / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

/** Width of an element, following resizes. Falls back to `initial` where ResizeObserver is missing. */
export function useWidth<T extends HTMLElement>(initial: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A bar path with rounded top corners and a square base. */
export function barPath(x: number, y: number, w: number, h: number, r = 4): string {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

/** Rates as percentages with enough digits for small values (0.0033 → 0.33 %). */
export function formatRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return "—";
  const p = rate * 100;
  if (p === 0) return "0%";
  const digits = p < 0.1 ? 3 : p < 1 ? 2 : 1;
  return `${Number(p.toFixed(digits))}%`;
}

export function formatNum(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return Number.isInteger(v) ? v.toLocaleString("en-IN") : Number(v.toFixed(digits)).toLocaleString("en-IN");
}
