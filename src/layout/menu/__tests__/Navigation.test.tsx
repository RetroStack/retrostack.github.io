/**
 * The desktop dropdown opened only on mouse hover: its trigger was a plain
 * link with no ARIA state, so keyboard and touch users could not reach the
 * nine tool links at all. These tests pin the disclosure behaviour.
 */

import { render, screen, fireEvent, within } from "@testing-library/react";
import { Navigation } from "@/layout/menu/Navigation";
import { NAV_ITEMS, TOOL_GROUP_LABELS, TOOL_GROUP_ORDER } from "@/core/lib/constants";

/**
 * Every real top-level section is live, so this file adds one that is not: the enabled flag is
 * what keeps a half-built section out of the navigation, and it has to stay honoured.
 */
jest.mock("@/core/lib/constants", () => {
  const actual = jest.requireActual<typeof import("@/core/lib/constants")>("@/core/lib/constants");
  const unreleased = { label: "Unreleased", href: "/unreleased", enabled: false, children: [{ label: "Unreleased Page", href: "/unreleased/page", description: "Not yet", enabled: false }] };
  return { ...actual, NAV_ITEMS: [...actual.NAV_ITEMS, unreleased] };
});

/** What the router says the path is; null where there is no router. */
let mockPathname: string | null = null;
jest.mock("next/navigation", () => ({ ...jest.requireActual("next/navigation"), usePathname: () => mockPathname }));
afterEach(() => {
  mockPathname = null;
});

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
 * A half-built section stays `enabled: false` until it goes live, as Systems did, and Systems
 * still carries four disabled categories. A nav that started rendering disabled entries would
 * leak them to every visitor, so the flag is pinned both ways.
 */
describe("the enabled flag", () => {
  it("renders every enabled top-level section and no disabled one", () => {
    render(<Navigation />);

    const disabled = NAV_ITEMS.filter((item) => !item.enabled);
    expect(disabled.map((item) => item.label)).toEqual(["Unreleased"]);
    for (const item of disabled) {
      expect(screen.queryByText(item.label)).not.toBeInTheDocument();
    }
    for (const item of NAV_ITEMS.filter((entry) => entry.enabled)) {
      expect(screen.getAllByText(item.label).length).toBeGreaterThan(0);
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

/*
 * Nothing in the navigation said which page was open: every link looked and
 * read the same, on the page it led to as on any other.
 */
describe("the page that is open", () => {
  it("is marked on its hub's link, and on no other", () => {
    mockPathname = "/tools/";
    render(<Navigation />);

    const marked = screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "page");
    expect(marked.map((link) => link.textContent)).toEqual(["Tools"]);
  });

  it("is marked on a tool's link in the open menu, with or without the address's last slash", () => {
    mockPathname = "/tools/files";
    render(<Navigation />);
    fireEvent.click(screen.getByRole("button", { name: /open tools menu/i }));

    expect(screen.getByRole("link", { name: /^Files/ })).toHaveAttribute("aria-current", "page");
    // The hub is not the page that is open: it holds it.
    expect(screen.getByRole("link", { name: "Tools" })).not.toHaveAttribute("aria-current");
  });

  it("marks nothing on a page the navigation has no link to", () => {
    mockPathname = "/tools/files/some/where/";
    render(<Navigation />);
    fireEvent.click(screen.getByRole("button", { name: /open tools menu/i }));

    expect(screen.getAllByRole("link").filter((link) => link.hasAttribute("aria-current"))).toEqual([]);
  });
});
