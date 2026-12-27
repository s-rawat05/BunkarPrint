// The five pipeline stages shown in the /verify analysis sequence, derived from the REAL server
// response: which stages ran (present in `timings_ms`), how long each took, and whether it passed.
import type { VerifyResponse } from "@/lib/types";

export const STAGE_KEYS = ["tag", "quality", "features", "match", "signature"] as const;
export type StageKey = (typeof STAGE_KEYS)[number];

/** done = ran and passed · failed = ran and failed · skipped = never reached (not in timings_ms). */
export type StageState = "done" | "failed" | "skipped";

export interface StageInfo {
  key: StageKey;
  ms: number | null;
  state: StageState;
}

function msOf(timings: Record<string, number> | undefined, key: string): number | null {
  const v = timings?.[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function deriveStages(res: Pick<VerifyResponse, "timings_ms" | "quality" | "signature_valid_server">): StageInfo[] {
  const t = res.timings_ms ?? {};
  return STAGE_KEYS.map((key) => {
    const ms = msOf(t, key);
    if (ms === null) return { key, ms, state: "skipped" as const };
    let state: StageState = "done";
    // The server only runs the quality gates after the tag (all four markers) was found.
    if (key === "tag" && msOf(t, "quality") === null) state = "failed";
    if (key === "quality" && res.quality && !res.quality.passed) state = "failed";
    if (key === "signature" && res.signature_valid_server === false) state = "failed";
    return { key, ms, state };
  });
}

/**
 * When to reveal each stage (ms after the response arrived), so the whole sequence lasts about
 * `budget` ms. Every stage that ran gets a floor of `floor` ms (a 0.2 ms signature check must still
 * be visible); the rest of the budget is shared in proportion to the real time each stage took.
 * Stages that never ran are revealed together at the end.
 */
export function revealSchedule(stages: StageInfo[], budget = 2400, floor = 240): number[] {
  const ran = stages.filter((s) => s.state !== "skipped");
  const totalMs = ran.reduce((a, s) => a + (s.ms ?? 0), 0);
  const spare = Math.max(0, budget - floor * ran.length);
  let clock = 0;
  return stages.map((s) => {
    if (s.state === "skipped") return -1;
    const share = totalMs > 0 ? ((s.ms ?? 0) / totalMs) * spare : spare / Math.max(ran.length, 1);
    clock += floor + share;
    return Math.round(clock);
  }).map((at, _i, all) => (at === -1 ? Math.max(0, ...all) : at));
}

/** "0.2 ms", "3.5 ms", "212 ms", "2,020 ms" */
export function formatMs(ms: number): string {
  if (ms < 10) return `${ms.toFixed(1)}`;
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.round(ms));
}
