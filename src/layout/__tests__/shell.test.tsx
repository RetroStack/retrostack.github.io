/** @jest-environment jsdom */

/**
 * The pieces of the site shell that sit outside any tool.
 *
 * `HydrationMarker` is the one that matters most and looks least important: the
 * whole e2e suite waits on the attribute it sets, so if it broke the suite
 * would *hang* rather than fail, and nobody would learn what went wrong from
 * the output. `SkipLink` is the first focusable element on every route.
 * `ToolLayout` wraps every tool page, and its `showFooter` default of `false`
 * is the reason the owner-mode launcher is unreachable from inside a tool.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { HydrationMarker } from "../HydrationMarker";
import { SkipLink } from "../SkipLink";
import { ToolLayout, ToolContent } from "../ToolLayout";

jest.mock("@/layout/views/Header", () => ({
  Header: ({ toolName, toolNameShort }: { toolName?: string; toolNameShort?: string }) => (
    <header data-testid="header">
      {toolName}
      {toolNameShort}
    </header>
  ),
}));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => <footer data-testid="footer" /> }));

let smallScreen = false;
jest.mock("@/core/hooks/useMediaQuery", () => ({
  ...jest.requireActual("@/core/hooks/useMediaQuery"),
  useIsSmallScreen: () => smallScreen,
}));

beforeAll(() => {
  if (!("ResizeObserver" in globalThis)) {
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

beforeEach(() => {
  smallScreen = false;
  delete document.documentElement.dataset.hydrated;
});

describe("HydrationMarker", () => {
  it("marks the document hydrated, and renders nothing while doing it", () => {
    expect(document.documentElement.dataset.hydrated).toBeUndefined();

    const { container } = render(<HydrationMarker />);

    // The e2e suite waits on this attribute before driving any page. If it
    // stopped being set, every spec would time out rather than fail with
    // something readable.
    expect(document.documentElement.dataset.hydrated).toBe("true");
    expect(container).toBeEmptyDOMElement();
  });
});

describe("SkipLink", () => {
  it("is a link to the main landmark", () => {
    render(<SkipLink />);

    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
      "href",
      "#main-content",
    );
  });

  it("moves focus to #main-content and makes it focusable on the way", () => {
    const main = document.createElement("main");
    main.id = "main-content";
    main.scrollIntoView = jest.fn();
    document.body.appendChild(main);
    render(<SkipLink />);

    fireEvent.click(screen.getByRole("link"));

    // A `<main>` is not focusable by default, so a bare fragment jump moves the
    // viewport but leaves the keyboard back at the top of the header.
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(document.activeElement).toBe(main);
    expect(main.scrollIntoView).toHaveBeenCalled();

    document.body.removeChild(main);
  });

  it("falls back to the page's first main for a route that composes its own", () => {
    const main = document.createElement("main");
    main.scrollIntoView = jest.fn();
    document.body.appendChild(main);
    render(<SkipLink />);

    fireEvent.click(screen.getByRole("link"));

    expect(document.activeElement).toBe(main);

    document.body.removeChild(main);
  });

  it("leaves the browser to it when there is no main at all", () => {
    render(<SkipLink />);

    const event = fireEvent.click(screen.getByRole("link"));

    // Nothing to focus, so the fragment jump must not be cancelled.
    expect(event).toBe(true);
  });

  it("does not stack tabindex on a main that already has one", () => {
    const main = document.createElement("main");
    main.id = "main-content";
    main.setAttribute("tabindex", "0");
    main.scrollIntoView = jest.fn();
    document.body.appendChild(main);
    render(<SkipLink />);

    fireEvent.click(screen.getByRole("link"));

    expect(main).toHaveAttribute("tabindex", "0");

    document.body.removeChild(main);
  });
});

describe("ToolLayout", () => {
  it("gives the tool a heading only a screen reader sees", () => {
    render(<ToolLayout title="Character ROM Editor">the tool</ToolLayout>);

    const heading = screen.getByRole("heading", { name: "Character ROM Editor", level: 1 });
    expect(heading).toHaveClass("sr-only");
    expect(screen.getByText("the tool")).toBeInTheDocument();
  });

  it("keeps the page below the fixed header with no toolbar, and leaves that room to a toolbar that has items", () => {
    const { unmount } = render(<ToolLayout title="Tool">x</ToolLayout>);
    expect(screen.getByRole("main")).toHaveClass("mt-[var(--header-height)]");
    unmount();

    render(
      <ToolLayout title="Tool" toolbar={[{ id: "save", label: "Save", icon: <span />, onClick: () => {} }]}>
        x
      </ToolLayout>,
    );
    expect(screen.getByRole("main")).not.toHaveClass("mt-[var(--header-height)]");
  });

  it("hides the footer by default", () => {
    render(<ToolLayout title="Tool">x</ToolLayout>);

    // This default is why the owner-mode launcher, which lives in the footer,
    // is unreachable from inside a tool page.
    expect(screen.queryByTestId("footer")).toBeNull();
  });

  it("shows the footer when a tool asks for one", () => {
    render(
      <ToolLayout title="Tool" showFooter>
        x
      </ToolLayout>,
    );

    expect(screen.getByTestId("footer")).toBeInTheDocument();
  });

  it("passes the tool's name to the header, long and short", () => {
    render(
      <ToolLayout title="Tool" toolName="Character ROM Editor" toolNameShort="Char ROM">
        x
      </ToolLayout>,
    );

    expect(screen.getByTestId("header")).toHaveTextContent("Character ROM EditorChar ROM");
  });

  it("locks the viewport by default and releases it when asked", () => {
    const { container, rerender } = render(<ToolLayout title="Tool">x</ToolLayout>);
    expect(container.firstElementChild!.className).toMatch(/viewport-locked/);

    rerender(
      <ToolLayout title="Tool" fullHeight={false}>
        x
      </ToolLayout>,
    );
    expect(container.firstElementChild!.className).toMatch(/min-h-screen/);
  });

  it("marks a tool that prints its own report, and keeps the site header off the paper", () => {
    const { container, rerender } = render(<ToolLayout title="Tool">x</ToolLayout>);
    expect(container.firstElementChild!.className).not.toMatch(/tool-printable/);
    expect(screen.getByTestId("header").closest(".print\\:hidden")).toBeNull();

    rerender(
      <ToolLayout title="Tool" printable>
        x
      </ToolLayout>,
    );
    expect(container.firstElementChild!.className).toMatch(/tool-printable/);
    expect(screen.getByTestId("header").closest(".print\\:hidden")).not.toBeNull();
  });

  it("renders a toolbar when it is given one, and reserves header height when it is not", () => {
    const { container: without } = render(<ToolLayout title="Tool">x</ToolLayout>);
    expect(without.querySelector("main")!.className).toMatch(/mt-\[var\(--header-height\)\]/);

    render(
      <ToolLayout title="Tool" toolbar={[{ id: "save", label: "Save", icon: <span aria-hidden>S</span>, onClick: jest.fn() }]}>
        x
      </ToolLayout>,
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("renders no bar for an empty toolbar, and still keeps the page below the fixed header", () => {
    const { container } = render(
      <ToolLayout title="Tool" toolbar={[]}>
        x
      </ToolLayout>,
    );

    // The bar is drawn only when the toolbar has items, and it is the bar that
    // carries the room for the fixed header. The margin used to be given up
    // for any toolbar, an empty list included, so the page then had neither
    // and began underneath the header.
    expect(container.querySelector("[data-toolbar]")).toBeNull();
    expect(screen.getByRole("main")).toHaveClass("mt-[var(--header-height)]");
  });
});

describe("ToolContent", () => {
  it("is a plain scroll container when there are no sidebars", () => {
    const { container } = render(<ToolContent>the canvas</ToolContent>);

    expect(container.querySelector("aside")).toBeNull();
    expect(screen.getByText("the canvas")).toBeInTheDocument();
  });

  it("puts sidebars either side on a large screen", () => {
    const { container } = render(
      <ToolContent leftSidebar={<div>tools</div>} rightSidebar={<div>layers</div>}>
        the canvas
      </ToolContent>,
    );

    expect(container.querySelectorAll("aside")).toHaveLength(2);
    expect(screen.getByText("tools")).toBeInTheDocument();
    expect(screen.getByText("layers")).toBeInTheDocument();
  });

  it("still honours the legacy single-sidebar props, on both sides", () => {
    const left = render(<ToolContent sidebar={<div>legacy left</div>}>x</ToolContent>);
    expect(left.container.querySelectorAll("aside")).toHaveLength(1);
    expect(screen.getByText("legacy left")).toBeInTheDocument();
    left.unmount();

    const right = render(
      <ToolContent sidebar={<div>legacy right</div>} sidebarPosition="right">
        x
      </ToolContent>,
    );
    expect(right.container.querySelectorAll("aside")).toHaveLength(1);
    expect(screen.getByText("legacy right")).toBeInTheDocument();
  });

  describe("on a small screen", () => {
    beforeEach(() => {
      smallScreen = true;
    });

    it("moves the sidebars into a bottom tab bar", () => {
      render(
        <ToolContent leftSidebar={<div>tools</div>} rightSidebar={<div>layers</div>} leftSidebarTitle="Tools" rightSidebarTitle="Layers">
          the canvas
        </ToolContent>,
      );

      expect(screen.getByRole("button", { name: "Open Tools" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Open Layers" })).toBeInTheDocument();
    });

    it("opens the matching sheet, and only that one", () => {
      render(
        <ToolContent leftSidebar={<div>tools</div>} rightSidebar={<div>layers</div>} leftSidebarTitle="Tools" rightSidebarTitle="Layers">
          the canvas
        </ToolContent>,
      );

      fireEvent.click(screen.getByRole("button", { name: "Open Tools" }));

      const sheets = screen.getAllByRole("dialog", { hidden: true });
      const open = sheets.filter((sheet) => !sheet.hasAttribute("aria-hidden"));
      expect(open).toHaveLength(1);
      expect(open[0]).toHaveAttribute("aria-label", "Tools");
    });

    it("carries the tool's own extra panels into the same bar", () => {
      render(
        <ToolContent
          leftSidebar={<div>tools</div>}
          additionalSmallScreenPanels={[
            { id: "history", title: "History", icon: <span>h</span>, content: <div>the history</div>, activeColor: "amber" },
            { id: "notes", title: "Notes", icon: <span>n</span>, content: <div>the notes</div>, activeColor: "pink" },
          ]}
        >
          the canvas
        </ToolContent>,
      );

      fireEvent.click(screen.getByRole("button", { name: "Open History" }));

      expect(screen.getByText("the history")).toBeInTheDocument();
    });

    it("reserves the bar's measured height under the content, not a guess", () => {
      // A hard `pb-14` under-reserved on every tool: the bar holds the tab row
      // and, for the three editors that enable it, the history slider too.
      const { container } = render(
        <ToolContent leftSidebar={<div>tools</div>} smallScreenFooter={<div>the slider</div>}>
          the canvas
        </ToolContent>,
      );

      const content = container.querySelector<HTMLElement>(".flex-1.overflow-auto")!;
      expect(content.style.paddingBottom).not.toBe("");
      expect(screen.getByText("the slider")).toBeInTheDocument();
    });

    it("keeps the desktop layout when a tool opts out of the sheets", () => {
      const { container } = render(
        <ToolContent leftSidebar={<div>tools</div>} useBottomSheets={false}>
          the canvas
        </ToolContent>,
      );

      expect(container.querySelector("aside")).not.toBeNull();
      expect(screen.queryByRole("button", { name: /^Open / })).toBeNull();
    });

    it("keeps the desktop layout when no sidebar is collapsible and there is nothing else to show", () => {
      const { container } = render(
        <ToolContent
          leftSidebar={<div>tools</div>}
          leftSidebarCollapsible={false}
          rightSidebarCollapsible={false}
        >
          the canvas
        </ToolContent>,
      );

      expect(container.querySelector("aside")).not.toBeNull();
    });
  });
});
