import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Certificate } from "@/lib/types";
import { renderWithIntl } from "@/test/render";

import { CertificateInspector } from "./certificate-inspector";

const { CERT, SIG, canon } = vi.hoisted(() => {
  const canon = (v: unknown): string => {
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    if (Array.isArray(v)) return `[${v.map(canon).join(",")}]`;
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canon(o[k])}`)
      .join(",")}}`;
  };
  const CERT = {
    v: 1,
    piece_id: "BP-0TR2SF",
    fp_sha256: "70cf0c25dba9f2c434d23348761534a2971bcb4ff064553604081571facbf21a",
    weaver_id: "82631d41-d28c-4b50-a310-6512ed037f8b",
    enrolled_at: "2026-12-27T17:58:59Z",
    product_type: "dupatta",
    cooperative_id: "42a747cc-d5ec-4009-b307-a45a08168d4a",
  };
  return { CERT, SIG: "sig-for-test", canon };
});

// Valid only for the original certificate (in canonical form) and the original signature.
vi.mock("@/lib/crypto", () => ({
  canonicalJson: canon,
  verifyCertificate: vi.fn(async (cert: unknown, sig: string) => ({
    valid: canon(cert) === canon(CERT) && sig === SIG,
    keySource: "build" as const,
  })),
}));

function textarea() {
  return screen.getByTestId("certificate-json") as HTMLTextAreaElement;
}

afterEach(cleanup);

describe("CertificateInspector", () => {
  it("starts valid and turns invalid once the JSON is tampered with", async () => {
    renderWithIntl(<CertificateInspector certificate={CERT as Certificate} signature={SIG} />);
    expect(await screen.findByTestId("signature-valid")).toHaveTextContent("Signature verified in your browser");

    fireEvent.change(textarea(), { target: { value: textarea().value.replace("BP-0TR2SF", "BP-0TR2SG") } });

    expect(await screen.findByTestId("signature-invalid")).toHaveTextContent("Signature invalid — this certificate was altered");
    expect(screen.queryByTestId("signature-valid")).not.toBeInTheDocument();
    expect(screen.getByText("Edited")).toBeInTheDocument();
  });

  it("stays valid when only whitespace or key order changes (canonical JSON)", async () => {
    renderWithIntl(<CertificateInspector certificate={CERT as Certificate} signature={SIG} />);
    await screen.findByTestId("signature-valid");
    const reordered = JSON.stringify(Object.fromEntries(Object.entries(CERT).reverse()));
    fireEvent.change(textarea(), { target: { value: reordered } });
    expect(await screen.findByTestId("signature-valid")).toBeInTheDocument();
  });

  it("says so when the text is not valid JSON, and Reset restores the original", async () => {
    renderWithIntl(<CertificateInspector certificate={CERT as Certificate} signature={SIG} />);
    await screen.findByTestId("signature-valid");
    fireEvent.change(textarea(), { target: { value: '{"piece_id": "BP-0TR2SF",' } });
    expect(await screen.findByTestId("certificate-json-invalid")).toHaveTextContent("This isn't valid JSON");
    expect(textarea()).toHaveAttribute("aria-invalid", "true");

    fireEvent.click(screen.getByRole("button", { name: /reset/i }));
    expect(await screen.findByTestId("signature-valid")).toBeInTheDocument();
    expect(textarea().value).toBe(JSON.stringify(CERT, null, 2));
  });

  it("works in Hindi", async () => {
    renderWithIntl(<CertificateInspector certificate={CERT as Certificate} signature={SIG} />, "hi");
    expect(await screen.findByTestId("signature-valid")).toHaveTextContent("हस्ताक्षर आपके ब्राउज़र में सत्यापित");
    fireEvent.change(textarea(), { target: { value: textarea().value.replace('"dupatta"', '"saree"') } });
    expect(await screen.findByTestId("signature-invalid")).toHaveTextContent("हस्ताक्षर अमान्य");
  });
});
