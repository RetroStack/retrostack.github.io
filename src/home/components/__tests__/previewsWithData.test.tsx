/**
 * The preview sections against data of the test's own.
 *
 * What the real constants feature changes as pages are written: one system
 * has a page today and the others are held back, and every tool is featured.
 * The cards' wiring is tested here against a stand-in that has one of each,
 * and a tools list with nothing in it, so that it does not depend on which
 * flags happen to be set.
 */
import { render, screen } from "@testing-library/react";

jest.mock("@/home/lib/featured", () => ({
  ...jest.requireActual("@/home/lib/featured"),
  FEATURED_SYSTEMS: [
    {
      name: "TRS-80",
      category: "Computers",
      description: "The one from Tandy",
      icon: "T",
      href: "/systems/trs-80",
      enabled: true,
    },
    {
      name: "Sorcerer",
      category: "Computers",
      description: "Not yet written up",
      icon: "S",
      href: "/systems/sorcerer",
      enabled: false,
    },
  ],
  FEATURED_TOOLS: [],
}));

jest.mock("next/link", () => {
  const Link = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  Link.displayName = "Link";
  return Link;
});

import { SystemsPreview } from "../SystemsPreview";
import { ToolsPreview } from "../ToolsPreview";

describe("SystemsPreview, once a system is enabled", () => {
  it("shows the section and a card for the enabled system only", () => {
    render(<SystemsPreview />);

    expect(screen.getByRole("heading", { name: "Featured Systems" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "TRS-80" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Sorcerer" })).toBeNull();
  });

  it("puts the whole card behind one link to the system", () => {
    render(<SystemsPreview />);

    const card = screen.getByRole("heading", { name: "TRS-80" }).closest("a")!;
    expect(card).toHaveAttribute("href", "/systems/trs-80");
    expect(card).toHaveTextContent("Computers");
    expect(card).toHaveTextContent("The one from Tandy");
    expect(card).toHaveTextContent("T");
  });

  it("offers the full list alongside the featured few", () => {
    render(<SystemsPreview />);

    expect(screen.getByRole("link", { name: /View All Systems/ })).toHaveAttribute("href", "/systems");
  });
});

describe("ToolsPreview, with nothing to feature", () => {
  it("renders nothing rather than a heading over an empty grid", () => {
    const { container } = render(<ToolsPreview />);

    expect(container).toBeEmptyDOMElement();
  });
});
