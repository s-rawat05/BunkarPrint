import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CompareResult } from "@/components/lab/compare-result";
import { LabError } from "@/components/lab/lab-error";
import { ApiError } from "@/lib/api";
import type { LabCompareResult } from "@/lib/types";
import { renderWithIntl } from "@/test/render";

afterEach(cleanup);

// TEST FIXTURE ONLY.
const mismatch: LabCompareResult = {
  verdict: "mismatch",
  reasons: ["Image B: slight glare"],
  thresholds: { T_accept: 40, T_reject: 15, source: "default" },
  inliers: 6,
  inlier_ratio: 0.2,
  match: {
    inliers: 6,
    inlier_ratio: 0.2,
    ratio_test_matches: 41,
    after_displacement_gate: 30,
    outliers: 24,
    keypoints_query: 3900,
    keypoints_reference: 3850,
  },
  strength_pct: 15,
  viz_url: "http://localhost:8000/api/v1/files/lab/x/match.png",
  piece_id_a: "BP-TEST01",
  piece_id_b: "BP-TEST01",
};

describe("CompareResult", () => {
  it("shows the verdict, inliers vs thresholds, the copied-tag hint and the viz", () => {
    renderWithIntl(<CompareResult result={mismatch} />);
    expect(screen.getByText("Different cloth: only 6 consistent thread matches, below the reject threshold of 15.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /6 inliers\. Below 15 is a mismatch, 40 or more is authentic/ })).toBeInTheDocument();
    expect(screen.getByText(/same QR code \(BP-TEST01\)/)).toBeInTheDocument();
    expect(screen.getByText(/placeholder defaults/)).toBeInTheDocument();
    expect(screen.getByText("Image B: slight glare")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /6 green lines/ })).toHaveAttribute("src", mismatch.viz_url);
  });

  it("lists the reasons for a bad capture without a score", () => {
    renderWithIntl(
      <CompareResult result={{ verdict: "bad_capture", reasons: ["Image A: No BunkarPrint tag found"], thresholds: mismatch.thresholds }} />,
    );
    expect(screen.getByText("Image A: No BunkarPrint tag found")).toBeInTheDocument();
    expect(screen.queryByText("inliers")).not.toBeInTheDocument();
  });
});

describe("LabError", () => {
  it("explains the rate limit on 429", () => {
    renderWithIntl(<LabError error={new ApiError(429, "Rate limit exceeded")} />);
    expect(screen.getByRole("alert")).toHaveTextContent("10 requests a minute");
  });
  it("explains an unreachable server", () => {
    renderWithIntl(<LabError error={new ApiError(0, "x")} />, "hi");
    expect(screen.getByRole("alert")).toHaveTextContent("सर्वर");
  });
});
