/**
 * The landing page's primary call to action pointed at /systems, a section
 * that is disabled and renders a "coming soon" placeholder. These tests pin
 * the CTA gating: Tools leads, and Systems appears only once it is enabled.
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
  it("leads with Tools and hides Systems while that section is disabled", () => {
    render(<Hero />);

    const tools = screen.getByRole("link", { name: /try our tools/i });
    expect(tools).toHaveAttribute("href", "/tools");
    expect(tools.className).toContain("btn-neon-pink");
    expect(screen.queryByRole("link", { name: /explore systems/i })).not.toBeInTheDocument();
  });
});
