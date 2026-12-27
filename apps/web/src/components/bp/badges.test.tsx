import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithIntl } from "@/test/render";

import { StatusBadge } from "./badges";

describe("StatusBadge", () => {
  it("renders the localised status", () => {
    renderWithIntl(<StatusBadge status="flagged" />);
    expect(screen.getByText("Flagged")).toBeInTheDocument();
  });
  it("renders Hindi", () => {
    renderWithIntl(<StatusBadge status="active" />, "hi");
    expect(screen.getByText("सक्रिय")).toBeInTheDocument();
  });
});
