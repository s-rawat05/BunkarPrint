import "@testing-library/jest-dom/vitest";
import { cleanup, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { QualityReport, Verdict } from "@/lib/types";
import { renderWithIntl } from "@/test/render";

import { VerdictHero } from "./verdict-hero";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const CASES: { verdict: Verdict; title: string; tone: string; subtitle: RegExp }[] = [
  { verdict: "authentic", title: "Authentic", tone: "good", subtitle: /matches the fingerprint registered/i },
  { verdict: "mismatch", title: "Mismatch", tone: "danger", subtitle: /possible copied tag/i },
  { verdict: "inconclusive", title: "Inconclusive", tone: "warning", subtitle: /retake the photo/i },
  { verdict: "no_record", title: "No record", tone: "neutral", subtitle: /isn't registered.*may be forged/i },
  { verdict: "bad_capture", title: "Retake photo", tone: "retake", subtitle: /couldn't read the tag or the cloth/i },
];

afterEach(cleanup);

describe("VerdictHero", () => {
  it.each(CASES)("renders $verdict with the right title and tone", ({ verdict, title, tone, subtitle }) => {
    renderWithIntl(<VerdictHero verdict={verdict} reasons={[]} pieceId="BP-0TR2SF" />);
    const hero = screen.getByTestId("verdict-hero");
    expect(hero).toHaveAttribute("data-verdict", verdict);
    expect(hero).toHaveAttribute("data-tone", tone);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
    expect(screen.getByTestId("verdict-subtitle")).toHaveTextContent(subtitle);
    // the verdict is announced to screen readers
    expect(within(hero).getByRole("status")).toHaveTextContent(title);
  });

  it("uses distinct tones for all five verdicts", () => {
    expect(new Set(CASES.map((c) => c.tone)).size).toBe(5);
  });

  it("mismatch says the tag may have been copied", () => {
    renderWithIntl(
      <VerdictHero
        verdict="mismatch"
        reasons={["The cloth does not match the registered fingerprint. The tag may have been copied onto different cloth."]}
      />,
    );
    expect(screen.getByTestId("verdict-subtitle")).toHaveTextContent("Possible copied tag — the tag is genuine, but this cloth is not the piece it was registered to.");
    expect(screen.getByText(/copied onto different cloth/)).toBeInTheDocument();
  });

  it("bad_capture lists every reason, the failed photo checks and a retake link", () => {
    const quality: QualityReport = {
      passed: false,
      checks: [
        { name: "pixel_density", passed: true, value: 576, threshold: ">= 500 px", message: "Close enough" },
        { name: "sharpness", passed: false, value: 12, threshold: ">= 60", message: "Photo is blurry — hold steady and tap to focus on the cloth." },
        { name: "glare", passed: false, value: 0.1, threshold: "<= 2%", message: "Too much glare — tilt the phone slightly or move the light." },
      ],
    };
    renderWithIntl(
      <VerdictHero
        verdict="bad_capture"
        reasons={["Photo is blurry — hold steady and tap to focus on the cloth.", "Too much glare — tilt the phone slightly or move the light."]}
        quality={quality}
        retakeHref="/verify?piece=BP-1BF9K9"
      />,
    );
    expect(screen.getByText("Photo is blurry — hold steady and tap to focus on the cloth.")).toBeInTheDocument();
    expect(screen.getByText("Too much glare — tilt the phone slightly or move the light.")).toBeInTheDocument();
    expect(screen.getByText("Photo checks")).toBeInTheDocument();
    expect(screen.getByText("Sharp").closest("li")).toHaveTextContent(/failed/);
    expect(screen.getByText("Close enough").closest("li")).toHaveTextContent(/passed/);
    expect(screen.getByRole("link", { name: /retake photo/i })).toHaveAttribute("href", "/verify?piece=BP-1BF9K9");
  });

  it("inconclusive shows the retake tips", () => {
    renderWithIntl(<VerdictHero verdict="inconclusive" reasons={[]} />);
    expect(screen.getByText("Fill the frame with the whole tag")).toBeInTheDocument();
    expect(screen.getByText("Use the flash")).toBeInTheDocument();
    expect(screen.getByText("Hold the phone flat over the tag")).toBeInTheDocument();
  });

  it("shows the QR look-alike domain warning from the server", () => {
    const warning = "Warning: this tag's QR code points to bunkarprlnt.in, not BunkarPrint's official address (bunkarprint.in). Do not trust pages it opens.";
    renderWithIntl(<VerdictHero verdict="authentic" reasons={[warning]} />);
    expect(screen.getByText(warning)).toBeInTheDocument();
  });

  it("renders Hindi titles and translates known server reasons", () => {
    renderWithIntl(<VerdictHero verdict="bad_capture" reasons={["No BunkarPrint tag found — fit the whole tag in the frame."]} />, "hi");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("फ़ोटो दोबारा लें");
    expect(screen.getByText("बुनकरप्रिंट टैग नहीं मिला — पूरा टैग फ़्रेम में रखें।")).toBeInTheDocument();
  });

  it("renders the Hindi authentic verdict", () => {
    renderWithIntl(<VerdictHero verdict="authentic" reasons={[]} />, "hi");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("असली");
    expect(screen.getByTestId("verdict-subtitle")).toHaveTextContent("पंजीकृत फ़िंगरप्रिंट से मेल खाता है");
  });

  it("keeps unknown server reasons verbatim in Hindi", () => {
    renderWithIntl(<VerdictHero verdict="no_record" reasons={["Some new server message."]} />, "hi");
    expect(screen.getByText("Some new server message.")).toBeInTheDocument();
  });
});
