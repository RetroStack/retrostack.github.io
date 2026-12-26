/**
 * The homepage's four untested sections.
 *
 * All four are driven by constants that are themselves tested, which is why
 * they looked safe to leave — but the constants only say what *should* appear.
 * What was unasserted is the wiring: that the `enabled` flag is honoured, that
 * a section with nothing enabled disappears instead of rendering an empty grid,
 * and that every featured tool has an icon to render.
 */
import { render, screen } from "@testing-library/react";
import { CallToAction } from "../CallToAction";
import { GridBackground } from "../GridBackground";
import { SystemsPreview } from "../SystemsPreview";
import { ToolsPreview, hasToolIcon } from "../ToolsPreview";
import { SOCIAL_LINKS } from "@/core/lib/constants";
import { FEATURED_SYSTEMS, FEATURED_TOOLS } from "@/home/lib/featured";

jest.mock("next/link", () => {
  const Link = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  Link.displayName = "Link";
  return Link;
});

describe("CallToAction", () => {
  it("invites contribution through the project's own links", () => {
    render(<CallToAction />);

    expect(screen.getByRole("heading", { name: "Join the Community" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View on GitHub/ })).toHaveAttribute("href", SOCIAL_LINKS.github);
    expect(screen.getByRole("link", { name: /Support on Patreon/ })).toHaveAttribute("href", SOCIAL_LINKS.patreon);
  });

  it("opens both outbound links safely", () => {
    render(<CallToAction />);

    for (const name of [/View on GitHub/, /Support on Patreon/]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveAttribute("target", "_blank");
      // Without `noopener` the opened page can reach back through
      // `window.opener`.
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("states what the project is", () => {
    render(<CallToAction />);

    expect(screen.getByText("Open Source")).toBeInTheDocument();
    expect(screen.getByText("MIT")).toBeInTheDocument();
  });
});

describe("GridBackground", () => {
  it("animates and overlays by default", () => {
    const { container } = render(<GridBackground>content</GridBackground>);

    const root = container.firstElementChild!;
    expect(root.className).toMatch(/grid-background/);
    expect(root.className).toMatch(/grid-animated/);
    expect(container.querySelector(".gradient-overlay")).not.toBeNull();
  });

  it("can be stilled, and stripped of its overlay", () => {
    const { container } = render(
      <GridBackground animated={false} overlay={false}>
        content
      </GridBackground>,
    );

    expect(container.firstElementChild!.className).not.toMatch(/grid-animated/);
    expect(container.querySelector(".gradient-overlay")).toBeNull();
  });

  it("keeps the overlay out of the way of clicks", () => {
    const { container } = render(<GridBackground>content</GridBackground>);

    // It sits over the whole section, so anything under it would be unclickable
    // without this.
    expect(container.querySelector(".gradient-overlay")!.className).toMatch(/pointer-events-none/);
  });

  it("forwards a ref and passes the rest through", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <GridBackground ref={ref} data-testid="grid" className="mt-4">
        content
      </GridBackground>,
    );

    expect(ref.current).toBe(screen.getByTestId("grid"));
    expect(ref.current!.className).toMatch(/mt-4/);
  });
});

describe("SystemsPreview", () => {
  it("shows a card per enabled system, linking to its page, and none for a disabled one", () => {
    render(<SystemsPreview />);

    const enabled = FEATURED_SYSTEMS.filter((system) => system.enabled);
    expect(enabled.length).toBeGreaterThan(0);
    for (const system of enabled) {
      expect(screen.getByRole("link", { name: new RegExp(system.name) })).toHaveAttribute("href", system.href);
    }
    for (const system of FEATURED_SYSTEMS.filter((entry) => !entry.enabled)) {
      expect(screen.queryByText(system.name)).not.toBeInTheDocument();
    }
  });

  it("renders nothing at all while no system is enabled", async () => {
    // An empty heading over an empty grid would advertise a section with nothing in it.
    await jest.isolateModulesAsync(async () => {
      jest.doMock("@/home/lib/featured", () => {
        const actual = jest.requireActual<typeof import("@/home/lib/featured")>("@/home/lib/featured");
        return { ...actual, FEATURED_SYSTEMS: actual.FEATURED_SYSTEMS.map((system) => ({ ...system, enabled: false })) };
      });
      const { SystemsPreview: WithNoneEnabled } = await import("../SystemsPreview");

      const { container } = render(<WithNoneEnabled />);

      expect(container).toBeEmptyDOMElement();
    });
  });
});

describe("ToolsPreview", () => {
  /*
   * The Assembly IDE and the Logic Simulator were held back while they wore
   * the chrome of the apps they came from. They have the site's since, and
   * are in its navigation, and the home page still showed three tools.
   */
  it("features the Assembly IDE and the Logic Simulator beside the editors and the studio", () => {
    render(<ToolsPreview />);

    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "Character ROM Editor",
      "Binary ROM Editor",
      "Assembly IDE",
      "Logic Simulator",
      "Chiptune Studio",
    ]);
    expect(screen.getByRole("heading", { name: "Assembly IDE" }).closest("a")).toHaveAttribute("href", "/tools/ide");
    expect(screen.getByRole("heading", { name: "Logic Simulator" }).closest("a")).toHaveAttribute("href", "/tools/logic");
  });

  it("shows a card per enabled tool, with what it says of itself", () => {
    render(<ToolsPreview />);

    const enabled = FEATURED_TOOLS.filter((tool) => tool.enabled);
    expect(enabled.length).toBeGreaterThan(0);
    for (const tool of enabled) {
      expect(screen.getByRole("heading", { name: tool.name })).toBeInTheDocument();
      expect(screen.getByText(tool.description)).toBeInTheDocument();
    }
  });

  // Every tool is featured today, so the flag is tried on one that is switched off for the test.
  it("shows no card for a tool that is not enabled", async () => {
    await jest.isolateModulesAsync(async () => {
      jest.doMock("@/home/lib/featured", () => {
        const actual = jest.requireActual<typeof import("@/home/lib/featured")>("@/home/lib/featured");
        return { ...actual, FEATURED_TOOLS: actual.FEATURED_TOOLS.map((tool) => ({ ...tool, enabled: tool.href !== "/tools/logic" })) };
      });
      const { ToolsPreview: WithOneHeldBack } = await import("../ToolsPreview");

      render(<WithOneHeldBack />);

      expect(screen.queryByRole("heading", { name: "Logic Simulator" })).toBeNull();
      expect(screen.getByRole("heading", { name: "Assembly IDE" })).toBeInTheDocument();
    });
  });

  it("links each card at the tool it advertises", () => {
    render(<ToolsPreview />);

    for (const tool of FEATURED_TOOLS.filter((entry) => entry.enabled)) {
      const card = screen.getByRole("heading", { name: tool.name }).closest("a")!;
      expect(card).toHaveAttribute("href", tool.href);
    }
  });

  it("offers the full list alongside the featured few", () => {
    render(<ToolsPreview />);

    expect(screen.getByRole("link", { name: /View All Tools/ })).toHaveAttribute("href", "/tools");
  });

  it("gives every featured tool its icon", () => {
    render(<ToolsPreview />);

    // The icons were kept by display name, and the Binary ROM Editor had none:
    // its card showed an empty box where the others have artwork. Each card
    // holds two drawings, the icon and the arrow.
    const cards = FEATURED_TOOLS.filter((tool) => tool.enabled).map((tool) => ({
      tool,
      svgs: screen.getByRole("heading", { name: tool.name }).closest("a")!.querySelectorAll("svg").length,
    }));

    const iconless = cards.filter((card) => card.svgs < 2).map((card) => card.tool.name);
    expect(iconless).toEqual([]);
  });

  it("has an icon ready for every tool that can be featured, shown or not", () => {
    // Kept by address, which a tool keeps when its name is reworded.
    expect(FEATURED_TOOLS.filter((tool) => !hasToolIcon(tool.href)).map((tool) => tool.name)).toEqual([]);
  });
});
