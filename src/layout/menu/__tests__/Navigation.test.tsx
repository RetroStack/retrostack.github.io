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

/**
 * The Systems section is half-built: the parent, all five children and all
 * three `FEATURED_SYSTEMS` entries are `enabled: false`. Nothing was asserting
 * that the flag is honoured, so a nav that started rendering disabled entries
 * would leak the whole section to every visitor with no test to catch it.
 */
describe("the enabled flag", () => {
  it("renders no disabled top-level section", () => {
    render(<Navigation />);

    const disabled = NAV_ITEMS.filter((item) => !item.enabled);
    expect(disabled.length).toBeGreaterThan(0);
    for (const item of disabled) {
      expect(screen.queryByText(item.label)).not.toBeInTheDocument();
    }
  });

  it("renders no disabled child inside an open section", () => {
    render(<Navigation />);

    for (const item of NAV_ITEMS.filter((entry) => entry.enabled && entry.children?.length)) {
      const toggle = screen.queryByRole("button", { name: new RegExp(`open ${item.label} menu`, "i") });
      if (!toggle) continue;
      fireEvent.click(toggle);

      for (const child of item.children!.filter((entry) => !entry.enabled)) {
        expect(screen.queryByRole("link", { name: child.label })).not.toBeInTheDocument();
      }

      fireEvent.click(toggle);
    }
  });
});
