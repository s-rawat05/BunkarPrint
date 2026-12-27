import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useLocaleChoice } from "./i18n";
import { useCoopKey } from "./local";
import { useTheme } from "./theme";

// Setters feed effect dependency lists in the console; a new identity per render caused a fetch loop.
describe("local-storage hooks", () => {
  it("return setters with a stable identity across renders", () => {
    for (const hook of [useCoopKey, useLocaleChoice, useTheme] as const) {
      const { result, rerender } = renderHook(() => hook());
      const first = result.current[1];
      rerender();
      rerender();
      expect(result.current[1]).toBe(first);
    }
  });
});
