/**
 * The desktop dropdown opened only on mouse hover: its trigger was a plain
 * link with no ARIA state, so keyboard and touch users could not reach the
 * nine tool links at all. These tests pin the disclosure behaviour.
 */

import { render, screen, fireEvent, within } from "@testing-library/react";
import { Navigation } from "@/layout/menu/Navigation";
import { NAV_ITEMS, TOOL_GROUP_LABELS, TOOL_GROUP_ORDER } from "@/core/lib/constants";

jest.mock("next/link", () => {
  const Link = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  Link.displayName = "Link";
  return Link;
});

describe("Navigation dropdown accessibility", () => {
  it("exposes the Tools menu behind a real button with ARIA state", () => {
    render(<Navigation />);

    const toggle = screen.getByRole("button", { name: /open tools menu/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "nav-menu-tools");
    expect(screen.queryByRole("link", { name: /character rom editor/i })).not.toBeInTheDocument();
  });

  it("opens and closes from the keyboard-operable button", () => {
    render(<Navigation />);

    const toggle = screen.getByRole("button", { name: /open tools menu/i });
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: /character rom editor/i })).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on Escape", () => {
    render(<Navigation />);

    const toggle = screen.getByRole("button", { name: /open tools menu/i });
    fireEvent.click(toggle);
    expect(screen.getByRole("link", { name: /character rom editor/i })).toBeInTheDocument();

    fireEvent.keyDown(toggle, { key: "Escape" });
    expect(screen.queryByRole("link", { name: /character rom editor/i })).not.toBeInTheDocument();
  });

  it("keeps the hub link as a plain link", () => {
    render(<Navigation />);
    expect(screen.getByRole("link", { name: /^tools$/i })).toHaveAttribute("href", "/tools");
  });
});

describe("Navigation dropdown grouping", () => {
  it("labels the tool groups in taxonomy order", () => {
    render(<Navigation />);
    fireEvent.click(screen.getByRole("button", { name: /open tools menu/i }));

    const panel = document.getElementById("nav-menu-tools") as HTMLElement;
    const labels = TOOL_GROUP_ORDER.map((group) => TOOL_GROUP_LABELS[group]);
    const rendered = labels.filter((label) => within(panel).queryByText(label) !== null);

    expect(rendered).toEqual(labels);
  });

  it("still reaches every enabled tool once the menu is open", () => {
    render(<Navigation />);
    fireEvent.click(screen.getByRole("button", { name: /open tools menu/i }));

    const panel = document.getElementById("nav-menu-tools") as HTMLElement;
    const enabledTools = NAV_ITEMS.find((item) => item.label === "Tools")?.children?.filter((c) => c.enabled) ?? [];

    for (const tool of enabledTools) {
      expect(within(panel).getByRole("link", { name: new RegExp(`^${tool.label}`) })).toHaveAttribute(
        "href",
        tool.href
      );
    }
  });

  it("renders no group label for a section that uses no groups", () => {
    render(<Navigation />);
    fireEvent.click(screen.getByRole("button", { name: /open resources menu/i }));

    const panel = document.getElementById("nav-menu-resources") as HTMLElement;
    expect(within(panel).getByRole("link", { name: /component catalog/i })).toBeInTheDocument();
    for (const group of TOOL_GROUP_ORDER) {
      expect(within(panel).queryByText(TOOL_GROUP_LABELS[group])).toBeNull();
    }
  });
});
