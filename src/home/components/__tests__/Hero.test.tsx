/**
 * The landing page's primary call to action once pointed at /systems while
 * that section was disabled and rendered a "coming soon" placeholder. These
 * tests pin the CTA gating: Tools leads, and Systems appears only while its
 * section is enabled.
 */

import { createElement } from "react";
import { render, screen } from "@testing-library/react";
import { Hero } from "@/home/components/Hero";

jest.mock("next/link", () => {
  const Link = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  Link.displayName = "Link";
  return Link;
});

jest.mock("next/image", () => {
  // createElement rather than JSX: the lint rule that steers product code
  // toward next/image also flags a literal <img> inside its own mock.
  const Image = ({ alt }: { alt: string }) => createElement("img", { alt });
  Image.displayName = "Image";
  return Image;
});

describe("Hero call to action", () => {
  it("leads with Tools, then offers Systems now that the section is live", () => {
    render(<Hero />);

    const tools = screen.getByRole("link", { name: /try our tools/i });
    expect(tools).toHaveAttribute("href", "/tools");
    expect(tools.className).toContain("btn-neon-pink");
    const systems = screen.getByRole("link", { name: /explore systems/i });
    expect(systems).toHaveAttribute("href", "/systems");
    expect(tools.compareDocumentPosition(systems) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("hides Systems while that section is disabled", async () => {
    await jest.isolateModulesAsync(async () => {
      jest.doMock("@/core/lib/constants", () => {
        const actual = jest.requireActual<typeof import("@/core/lib/constants")>("@/core/lib/constants");
        return { ...actual, NAV_ITEMS: actual.NAV_ITEMS.map((item) => (item.label === "Systems" ? { ...item, enabled: false } : item)) };
      });
      const { Hero: WithSystemsDisabled } = await import("@/home/components/Hero");

      render(<WithSystemsDisabled />);

      expect(screen.getByRole("link", { name: /try our tools/i })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /explore systems/i })).not.toBeInTheDocument();
    });
  });
});
