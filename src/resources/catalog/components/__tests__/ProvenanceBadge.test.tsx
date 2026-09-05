/** @jest-environment jsdom */

/**
 * The one untested file in an otherwise excellent area.
 *
 * The badge is the catalog's honesty mechanism: every section on a part page
 * either says who confirmed it and when, or says out loud that it has not been
 * confirmed, with what confidence and from which source. A badge that showed
 * "Confirmed" for unconfirmed data would be worse than no badge at all, so
 * both states are asserted on the text a reader actually sees.
 */
import { render, screen } from "@testing-library/react";
import { ProvenanceBadge } from "../ProvenanceBadge";
import type { SectionProvenance } from "@/resources/catalog/lib/types";

describe("ProvenanceBadge", () => {
  it("says who confirmed a section and when", () => {
    const provenance: SectionProvenance = {
      status: "confirmed",
      confirmedBy: "manual",
      date: "2026-02-14",
    };

    render(<ProvenanceBadge provenance={provenance} />);

    expect(screen.getByText(/Confirmed 2026-02-14/)).toBeInTheDocument();
    expect(screen.getByTitle("Manually confirmed on 2026-02-14")).toBeInTheDocument();
  });

  it("names the confidence and the source of an unconfirmed section", () => {
    const provenance: SectionProvenance = {
      status: "unconfirmed",
      confidence: "medium",
      source: "unified_ic_catalog.json",
    };

    render(<ProvenanceBadge provenance={provenance} />);

    expect(screen.getByText(/Unconfirmed · medium · unified_ic_catalog\.json/)).toBeInTheDocument();
    expect(
      screen.getByTitle("Not yet manually confirmed - medium confidence, from unified_ic_catalog.json"),
    ).toBeInTheDocument();
  });

  it("never reads as confirmed when it is not", () => {
    render(
      <ProvenanceBadge
        provenance={{ status: "unconfirmed", confidence: "low", source: "datasheet scan" }}
      />,
    );

    // "Unconfirmed" contains "confirmed", so a substring match is not enough —
    // the reader must not be able to mistake one badge for the other.
    expect(screen.queryByText(/^\s*✓/)).toBeNull();
    expect(screen.getByText(/Unconfirmed/)).toBeInTheDocument();
  });

  it("renders nothing for a section that carries no provenance", () => {
    const { container } = render(<ProvenanceBadge provenance={undefined} />);

    expect(container).toBeEmptyDOMElement();
  });
});
