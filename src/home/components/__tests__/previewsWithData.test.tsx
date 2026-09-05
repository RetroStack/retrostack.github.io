/** @jest-environment jsdom */

/**
 * The preview sections against data they do not have today.
 *
 * `SystemsPreview`'s entire card-rendering path is unreachable from the real
 * constants, because every `FEATURED_SYSTEMS` entry is `enabled: false` while
 * the Systems area is half-built. That is exactly the code that runs on the
 * day someone flips a flag, so it is tested against a stand-in rather than left
 * for that day to discover.
 */
import { render, screen } from "@testing-library/react";

jest.mock("@/core/lib/constants", () => ({
  ...jest.requireActual("@/core/lib/constants"),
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
