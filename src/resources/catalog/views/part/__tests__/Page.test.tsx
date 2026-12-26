import { render, screen } from "@testing-library/react";
import { Page } from "../Page";
import { getComponentBySlug } from "@/resources/catalog/lib/catalog";

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/resources/components/74ls138"));

jest.mock("@/layout/PageLayout", () => ({
  PageLayout: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

describe("Component detail view", () => {
  const entry = getComponentBySlug("74ls138")!;

  it("renders the pinout as package graphic and table", () => {
    render(<Page entry={entry} />);

    expect(screen.getByRole("heading", { name: "74LS138" })).toBeInTheDocument();
    expect(screen.getByText(`DIP-${entry.pinCount} Pinout`)).toBeInTheDocument();
    // Pin 16 of the '138 is VCC - appears in the SVG and the table
    expect(screen.getAllByText("VCC").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("GND").length).toBeGreaterThanOrEqual(2);
  });

  /*
   * The entry knows which part of the datasheet corpus it describes, and the
   * page did nothing with it: the evidence for the pinout and the search for
   * what else fits the socket were reached only from the other side.
   */
  it("leads to the part's evidence in Datasheets and to the Finder, by the corpus's key and not the entry's address", () => {
    const eprom = getComponentBySlug("2716")!;
    expect(eprom.corpusKey).toBe("M2716");
    render(<Page entry={eprom} />);

    expect(screen.getByRole("link", { name: "Open in Datasheets →" })).toHaveAttribute("href", "/resources/datasheets?part=M2716");
    expect(screen.getByRole("link", { name: "Open in Substitution Finder →" })).toHaveAttribute("href", "/tools/substitute-finder?part=M2716");
  });

  it("offers neither for an entry the corpus has no part for", () => {
    const unmatched = { ...entry, corpusKey: undefined };
    render(<Page entry={unmatched} />);

    expect(screen.queryByRole("link", { name: "Open in Datasheets →" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Open in Substitution Finder →" })).toBeNull();
  });

  it("names the databooks that document the part, and marks what a page prints", () => {
    // The corpus is copyrighted vendor datasheets with no licence, so the site
    // cites the book and reproduces nothing from inside it.
    expect(entry.citations?.length).toBeGreaterThan(0);
    render(<Page entry={entry} />);

    expect(screen.getByText("Documented In")).toBeInTheDocument();
    const book = entry.citations![0];
    expect(screen.getByText(book.title)).toBeInTheDocument();
    expect(screen.getAllByText(new RegExp(book.publisher, "i")).length).toBeGreaterThan(0);

    // A part number a datasheet actually prints is a different kind of fact
    // from the seed's pattern-expanded guesses, and says so.
    const attested = entry.partNumbers.filter((pn) => pn.attested);
    expect(attested.length).toBeGreaterThan(0);
    expect(screen.getAllByText("On a page")).toHaveLength(attested.length);
  });

  it("lists vendor part numbers and vetted datasheet links", () => {
    render(<Page entry={entry} />);

    expect(screen.getByText("Part Numbers")).toBeInTheDocument();
    expect(screen.getByText("SN74LS138")).toBeInTheDocument();
    for (const link of entry.datasheets) {
      expect(screen.getByRole("link", { name: new RegExp(new URL(link.url).hostname.replace(/^www\./, "")) })).toHaveAttribute(
        "href",
        link.url,
      );
    }
  });

  it("shows unconfirmed provenance badges on seeded sections", () => {
    render(<Page entry={entry} />);

    const badges = screen.getAllByText(/Unconfirmed · medium ·/);
    expect(badges.length).toBeGreaterThanOrEqual(2);
  });

  it("deep-links implemented parts into the logic simulator", () => {
    render(<Page entry={entry} />);

    expect(screen.getByRole("link", { name: /Open in Logic Simulator/ })).toHaveAttribute(
      "href",
      "/tools/logic/devices?device=74LS138",
    );
  });
});
