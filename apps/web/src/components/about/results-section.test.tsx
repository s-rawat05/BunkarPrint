import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EvalReport, rateText } from "@/components/about/eval-report";
import { RealResults, ResultsSection, SyntheticResults } from "@/components/about/results-section";
import { isEvalResults } from "@/components/about/use-eval";
import type { EvalResults } from "@/lib/types";
import { renderWithIntl } from "@/test/render";

// TEST FIXTURE ONLY — invented numbers to exercise rendering. Never shipped in public/ or page code.
function fixture(kind: "real" | "synthetic" = "real"): EvalResults {
  return {
    kind,
    label: kind === "real" ? "Fixture (real)" : "Fixture (synthetic)",
    generated_at: "2026-12-20T10:00:00Z",
    git_commit: "abcdef1234567",
    dataset: { swatches: 3, same_bolt_groups: 1, enroll_captures: 9, test_captures: 9, rejected_captures: 1, notes: "fixture" },
    thresholds: { T_accept: 40, T_reject: 15, chosen_by: "fixture rule" },
    counts: { genuine: 9, impostor: 18, same_bolt: 6 },
    metrics: {
      eer: 0.05,
      eer_threshold: 22,
      frr_at_far0: 0.111,
      far0_threshold: 30,
      at_thresholds: {
        FAR: { k: 0, n: 18, rate: 0 },
        FRR: { k: 1, n: 9, rate: 0.1111 },
        inconclusive_genuine: { k: 1, n: 9, rate: 0.1111 },
        inconclusive_impostor: { k: 2, n: 18, rate: 0.1111 },
        far_upper_95: 0.1667,
        far_upper_95_method: "rule_of_three",
      },
      same_bolt: { FAR: { k: 0, n: 6, rate: 0 }, far_upper_95: 0.5, max_score: 12 },
    },
    roc: [
      { threshold: 100, far: 0, tpr: 0.2 },
      { threshold: 40, far: 0, tpr: 0.8 },
      { threshold: 15, far: 0.1, tpr: 1 },
      { threshold: 0, far: 1, tpr: 1 },
    ],
    score_summary: {
      genuine: { min: 10, median: 80, max: 140, n: 9 },
      impostor: { min: 0, median: 4, max: 14, n: 18 },
      same_bolt: { min: 0, median: 6, max: 12, n: 6 },
    },
    histogram: { bin_edges: [0, 50, 100, 150], genuine: [1, 4, 4], impostor: [18, 0, 0], same_bolt: [6, 0, 0] },
    by_lighting: [{ lighting: "daylight", n_genuine: 3, FRR: { k: 0, n: 3, rate: 0 }, median_score: 90 }],
    baseline_qr_only: { copied_tag_accept_rate: 1, note: "fixture note" },
    regularity: null,
    plots: { "roc.png": "plots/roc.png" },
  };
}

function mockFetch(map: Record<string, { status: number; body?: unknown }>) {
  const fn = vi.fn(async (url: string) => {
    const hit = map[url] ?? { status: 404 };
    return new Response(hit.body === undefined ? "Not found" : JSON.stringify(hit.body), { status: hit.status });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ResultsSection", () => {
  it("shows 'Not yet measured' and the collection plan when real results are absent", async () => {
    mockFetch({});
    renderWithIntl(<ResultsSection />);
    const real = await screen.findByRole("region", { name: "Real photographs" });
    await waitFor(() => expect(within(real).getAllByText("Not yet measured").length).toBeGreaterThan(0));
    expect(within(real).getByText(/25 or more cloth swatches/)).toBeInTheDocument();
    expect(within(real).getByText("eval/COLLECT_GUIDE.md")).toBeInTheDocument();
    // no metric tiles were rendered for the real section
    expect(within(real).queryByText("False accepts (FAR)")).not.toBeInTheDocument();
  });

  it("keeps synthetic results separate, with the synthetic badge and warning", async () => {
    mockFetch({ "/eval/results_synthetic.json": { status: 200, body: fixture("synthetic") } });
    renderWithIntl(<ResultsSection />);
    const synth = await screen.findByRole("region", { name: "Synthetic benchmark" });
    expect(within(synth).getAllByText("Synthetic test texture").length).toBeGreaterThan(0);
    expect(within(synth).getByText(/say nothing about real-world accuracy/)).toBeInTheDocument();
    await waitFor(() => expect(within(synth).getByText("False accepts (FAR)")).toBeInTheDocument());
    const real = screen.getByRole("region", { name: "Real photographs" });
    await waitFor(() => expect(within(real).getAllByText("Not yet measured").length).toBeGreaterThan(0));
  });

  it("treats a malformed file as a load error, not as numbers", async () => {
    mockFetch({ "/eval/results.json": { status: 200, body: { hello: "world" } } });
    renderWithIntl(<ResultsSection />);
    const real = await screen.findByRole("region", { name: "Real photographs" });
    await waitFor(() => expect(within(real).getByRole("alert")).toHaveTextContent("Couldn’t load this results file."));
  });
});

describe("EvalReport", () => {
  it("renders k/n with the rate and the 95 % upper bound when there are zero false accepts", () => {
    renderWithIntl(<EvalReport data={fixture()} />);
    // FAR tile: 0 / 18 (0%)
    const farTile = screen.getByText("False accepts (FAR)").parentElement!;
    expect(farTile).toHaveTextContent("0/18");
    expect(farTile).toHaveTextContent("(0%)");
    // upper bound, with its method
    expect(screen.getByText("FAR, 95 % upper bound").parentElement).toHaveTextContent("16.7%");
    expect(screen.getByText(/rule of three/)).toBeInTheDocument();
    expect(screen.getByText(/No false accepts in 18 impostor comparisons/)).toHaveTextContent("below 16.7%");
    // same-bolt and baseline rows come from the file
    expect(screen.getByText("QR code only").closest("tr")).toHaveTextContent("100%");
    expect(screen.getByText("Daylight").closest("tr")).toHaveTextContent("0/3 (0%)");
    // charts are accessible images
    expect(screen.getByRole("img", { name: /Score distributions/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /ROC curve/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /roc\.png/ })).toHaveAttribute("href", "/eval/plots/roc.png");
  });

  it("renders the Hindi labels", () => {
    renderWithIntl(<EvalReport data={fixture()} />, "hi");
    expect(screen.getByText("ग़लत स्वीकृति (FAR)")).toBeInTheDocument();
  });

  it("labels a synthetic file as synthetic even in the real slot", () => {
    renderWithIntl(<RealResults state={{ status: "ok", data: fixture("synthetic") }} onRetry={() => {}} />);
    expect(screen.getByText("Synthetic test texture")).toBeInTheDocument();
    expect(screen.queryByText("Real photos")).not.toBeInTheDocument();
  });

  it("shows a calm message when the synthetic file is missing", () => {
    renderWithIntl(<SyntheticResults state={{ status: "missing" }} onRetry={() => {}} />);
    expect(screen.getByText("eval/results_synthetic.json")).toBeInTheDocument();
  });
});

describe("helpers", () => {
  it("formats k/n (rate)", () => {
    expect(rateText({ k: 3, n: 1200, rate: 0.0025 })).toBe("3/1,200 (0.25%)");
    expect(rateText(null)).toBe("—");
  });
  it("validates the eval file shape", () => {
    expect(isEvalResults(fixture())).toBe(true);
    expect(isEvalResults({ kind: "real" })).toBe(false);
  });
});
