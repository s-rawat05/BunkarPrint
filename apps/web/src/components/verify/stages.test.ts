import { describe, expect, it } from "vitest";

import { localizeReason, matchReason } from "./reasons";
import { deriveStages, formatMs, revealSchedule } from "./stages";

const AUTH_TIMINGS = { load: 50.6, tag: 76.6, quality: 3.5, preprocess: 29.9, features: 126.5, lookup: 1.9, signature: 0.2, match: 211.6, total: 500 };

describe("deriveStages", () => {
  it("marks every stage done for a full run", () => {
    const s = deriveStages({ timings_ms: AUTH_TIMINGS, quality: { passed: true, checks: [] }, signature_valid_server: true });
    expect(s.map((x) => x.state)).toEqual(["done", "done", "done", "done", "done"]);
    expect(s.map((x) => x.ms)).toEqual([76.6, 3.5, 126.5, 211.6, 0.2]);
  });

  it("stops early for a bad capture: tag failed, the rest not reached", () => {
    const s = deriveStages({ timings_ms: { load: 5.9, tag: 2020.3, total: 2026.2 }, quality: null, signature_valid_server: null });
    expect(s.map((x) => x.state)).toEqual(["failed", "skipped", "skipped", "skipped", "skipped"]);
  });

  it("flags a failed quality gate and a failed signature", () => {
    const s = deriveStages({
      timings_ms: { tag: 70, quality: 4, features: 120, signature: 0.2, match: 200 },
      quality: { passed: false, checks: [] },
      signature_valid_server: false,
    });
    expect(s.find((x) => x.key === "quality")?.state).toBe("failed");
    expect(s.find((x) => x.key === "signature")?.state).toBe("failed");
  });
});

describe("revealSchedule", () => {
  it("fits the whole sequence into the budget and keeps order", () => {
    const stages = deriveStages({ timings_ms: AUTH_TIMINGS, quality: { passed: true, checks: [] }, signature_valid_server: true });
    const at = revealSchedule(stages, 2400, 240);
    expect(at[at.length - 1]).toBeCloseTo(2400, -1);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(at[0]).toBeGreaterThanOrEqual(240);
  });

  it("reveals unreached stages together at the end", () => {
    const stages = deriveStages({ timings_ms: { tag: 2020 }, quality: null, signature_valid_server: null });
    const at = revealSchedule(stages);
    expect(new Set(at).size).toBe(1);
  });
});

describe("formatMs", () => {
  it("formats small and large durations", () => {
    expect(formatMs(0.2)).toBe("0.2");
    expect(formatMs(211.6)).toBe("212");
    expect(formatMs(2020.3)).toBe("2,020");
  });
});

describe("reasons", () => {
  const t = (k: string, v?: Record<string, string>) => `${k}:${JSON.stringify(v ?? {})}`;
  it("keeps English verbatim", () => {
    expect(localizeReason("Too dark — turn on the flash or move to better light.", "en", t, () => true)).toMatch(/^Too dark/);
  });
  it("maps known sentences with parameters", () => {
    expect(matchReason("No registered piece has the ID BP-ZZZZZZ. The tag may be forged.")).toEqual({ key: "unknownId", params: { id: "BP-ZZZZZZ" } });
    expect(
      matchReason("The tag in this photo is BP-AAAAAA, but you opened the page for BP-BBBBBB. Photograph the same tag you scanned."),
    ).toEqual({ key: "otherTag", params: { qr: "BP-AAAAAA", form: "BP-BBBBBB" } });
    expect(localizeReason("Too dark — turn on the flash or move to better light.", "hi", t, () => true)).toBe("dark:{}");
  });
});
