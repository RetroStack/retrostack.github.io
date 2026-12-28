/**
 * The tools hub rendered a dozen cards in one undifferentiated grid. These
 * tests pin the grouped rendering, and - just as importantly - that the flat
 * rendering the other hub pages rely on did not move.
 */

import { render as rtlRender, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { PlaceholderPage } from "@/layout/PlaceholderPage";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import type { ToolGroup } from "@/core/lib/constants";

/** PlaceholderPage renders the shared Footer, which calls useToast. */
const render = (ui: ReactElement) => rtlRender(<ToastProvider>{ui}</ToastProvider>);

/**
 * The header and footer list the same tools, so every link assertion has to be
 * scoped to the page body or it matches three times over.
 */
const main = () => within(screen.getByRole("main"));

jest.mock("next/link", () => {
  const Link = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  Link.displayName = "Link";
  return Link;
});

const BASE = {
  title: "Tools",
  description: "Browser-based development tools.",
  backLink: "/",
  backLabel: "Back to Home",
};

const SUB_PAGES: { label: string; href: string; description: string; group: ToolGroup }[] = [
  { label: "Character ROM Editor", href: "/tools/character-rom-editor", description: "Edit character ROMs", group: "rom" },
  { label: "Binary ROM Editor", href: "/tools/binary-rom-editor", description: "Hex editor", group: "rom" },
  { label: "Chiptune Studio", href: "/tools/chiptune-studio", description: "Compose 8-bit music", group: "audio" },
];

const GROUP_ORDER = ["rom", "audio"] as const;
const GROUP_LABELS = { rom: "ROM Tools", audio: "Audio" };

describe("PlaceholderPage grouped sub-pages", () => {
  it("renders one heading per group, in the given order", () => {
    render(
      <PlaceholderPage {...BASE} subPages={SUB_PAGES} groupOrder={GROUP_ORDER} groupLabels={GROUP_LABELS} />
    );

    const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(headings).toEqual(["ROM Tools", "Audio"]);
  });

  it("files each tool under its own group", () => {
    render(
      <PlaceholderPage {...BASE} subPages={SUB_PAGES} groupOrder={GROUP_ORDER} groupLabels={GROUP_LABELS} />
    );

    const romSection = screen.getByRole("heading", { level: 2, name: "ROM Tools" }).parentElement;
    expect(within(romSection as HTMLElement).getByRole("link", { name: /Character ROM Editor/ })).toBeInTheDocument();
    expect(within(romSection as HTMLElement).queryByRole("link", { name: /Chiptune Studio/ })).toBeNull();
  });

  it("keeps every tool reachable without interaction", () => {
    render(
      <PlaceholderPage {...BASE} subPages={SUB_PAGES} groupOrder={GROUP_ORDER} groupLabels={GROUP_LABELS} />
    );

    for (const page of SUB_PAGES) {
      expect(main().getByRole("link", { name: new RegExp(page.label) })).toHaveAttribute("href", page.href);
    }
  });

  it("omits a group that has no sub-pages, so no heading stands alone", () => {
    render(
      <PlaceholderPage
        {...BASE}
        subPages={SUB_PAGES.filter((page) => page.group === "rom")}
        groupOrder={GROUP_ORDER}
        groupLabels={GROUP_LABELS}
      />
    );

    expect(screen.queryByRole("heading", { level: 2, name: "Audio" })).toBeNull();
  });

  it("falls back to the group id when no label is supplied", () => {
    render(<PlaceholderPage {...BASE} subPages={SUB_PAGES} groupOrder={GROUP_ORDER} />);

    expect(screen.getByRole("heading", { level: 2, name: "rom" })).toBeInTheDocument();
  });

  // The page grouped by its own filter and dropped whatever matched no group:
  // a tool added to the nav without a group vanished from the hub.
  it("keeps a sub-page that has no group, after the groups and under no heading", () => {
    const untagged = { label: "Scratchpad", href: "/tools/scratchpad", description: "Not filed yet" };
    const misfiled = { label: "Disk Tool", href: "/tools/disk", description: "Filed under a group the hub does not list", group: "storage" as const };

    render(<PlaceholderPage {...BASE} subPages={[untagged, ...SUB_PAGES, misfiled]} groupOrder={GROUP_ORDER} groupLabels={GROUP_LABELS} />);

    expect(main().getByRole("link", { name: /Scratchpad/ })).toBeInTheDocument();
    expect(main().getByRole("link", { name: /Disk Tool/ })).toBeInTheDocument();
    // Two headed sections, then one without a heading.
    const sections = [...screen.getByRole("main").querySelectorAll("section")];
    expect(sections.map((section) => section.querySelector("h2")?.textContent ?? null)).toEqual(["ROM Tools", "Audio", null]);
    expect(within(sections[2]).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/tools/scratchpad", "/tools/disk"]);
  });
});

describe("PlaceholderPage flat sub-pages", () => {
  const flat = SUB_PAGES.map(({ group: _group, ...page }) => page);

  it("renders no group headings when the caller passes no groupOrder", () => {
    render(<PlaceholderPage {...BASE} subPages={flat} />);

    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(main().getByRole("link", { name: /Character ROM Editor/ })).toBeInTheDocument();
  });

  it("stays flat when a groupOrder is given but nothing carries a group", () => {
    render(<PlaceholderPage {...BASE} subPages={flat} groupOrder={GROUP_ORDER} groupLabels={GROUP_LABELS} />);

    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
  });

  it("still shows the Coming Soon badge when there are no sub-pages at all", () => {
    render(<PlaceholderPage {...BASE} groupOrder={GROUP_ORDER} />);

    expect(screen.getByText(/Coming Soon/i)).toBeInTheDocument();
  });
});

/*
 * The hub page drew every title in pink, the color of the three root pages,
 * whichever page it was: Computers, a page under Systems, looked like a root.
 */
describe("the hub's title", () => {
  const title = () => main().getByRole("heading", { level: 1 });

  it("is pink, a root page's color, unless the page says otherwise", () => {
    render(<PlaceholderPage {...BASE} />);

    expect(title()).toHaveClass("neon-pink");
  });

  it("takes the color a page under a root gives it", () => {
    render(<PlaceholderPage {...BASE} title="Computers" titleColor="amber" />);

    expect(title()).toHaveClass("neon-amber");
    expect(title()).not.toHaveClass("neon-pink");
  });
});
