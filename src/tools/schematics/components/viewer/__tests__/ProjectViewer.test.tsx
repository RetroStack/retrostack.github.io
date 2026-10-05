import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ProjectViewer } from "@/tools/schematics/components/viewer/ProjectViewer";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import type { ProjectReader } from "@/tools/schematics/lib/viewer/loadProject";
import { embeddedReader } from "@/tools/schematics/lib/viewer/projectReader";
import { readMini } from "@/tools/schematics/lib/viewer/__tests__/miniProject";
import { MINI_BOARD } from "@/tools/schematics/components/viewer/__tests__/viewerFixture";

jest.mock("@/layout/views/Header", () => ({ Header: () => <div data-testid="site-header" /> }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }) }));
// jsdom has no 2D canvas; the view's own behaviour is covered by the view controller's tests.
jest.mock("@/tools/schematics/components/viewer/CanvasView", () => ({
  CanvasView: ({ label }: { label: string }) => <canvas aria-label={label} />,
}));

let smallScreen = false;
jest.mock("@/core/hooks/useMediaQuery", () => ({
  ...jest.requireActual("@/core/hooks/useMediaQuery"),
  useIsSmallScreen: () => smallScreen,
}));

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverStub, configurable: true, writable: true });
  Element.prototype.scrollIntoView = () => {};
});

beforeEach(() => {
  smallScreen = false;
  document.title = "";
  window.history.replaceState(null, "", "/tools/schematics/view/?file=abc");
});

/** The mini fixture as a .kicad.json file keeps it: every bundle file's text by path. */
async function buildMiniReader(withBoard: boolean): Promise<ProjectReader> {
  const bundle = await buildBundle({
    id: "mini",
    name: "mini",
    source: { kind: "directory", name: "mini" },
    read: (file) => (withBoard && file === "mini.kicad_pcb" ? MINI_BOARD : readMini(file)),
    defaultDrawingSheet: DEFAULT_DRAWING_SHEET,
  });
  return embeddedReader(Object.fromEntries(bundle.files));
}

// Building the bundle is the slow part, slower still under coverage, so each kind is built once.
const readers = new Map<boolean, ProjectReader>();
beforeAll(async () => {
  for (const withBoard of [false, true]) readers.set(withBoard, await buildMiniReader(withBoard));
}, 60_000);

async function miniReader(withBoard = false): Promise<ProjectReader> {
  return readers.get(withBoard)!;
}

describe("ProjectViewer", () => {
  it("names the project and says it is loading until its files arrive", () => {
    const reader: ProjectReader = { bundle: () => new Promise(() => {}) };
    render(<ProjectViewer reader={reader} name="My board" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading project…");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("My board");
    expect(screen.getByRole("link", { name: "← Projects" })).toHaveAttribute("href", "/tools/schematics");
  });

  it("says why a project cannot be opened", async () => {
    const reader: ProjectReader = { bundle: async () => ({ formatVersion: 0, kind: "project" }) };
    render(<ProjectViewer reader={reader} name="Old board" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Unsupported bundle format 0.*Re-import the project/);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("opens with the title block's title and revision, both views and the inspector", async () => {
    render(<ProjectViewer reader={await miniReader(true)} name="mini" />);
    expect(await screen.findByRole("region", { name: "Schematic" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "PCB" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Mini fixture");
    expect(screen.getByText("Rev 1")).toBeInTheDocument();
    expect(document.title).toBe("Mini fixture - KiCad Viewer - RetroStack");
    for (const name of ["Schematic", "PCB", "Inspector"]) expect(screen.getByRole("button", { name, pressed: true })).toBeInTheDocument();
  });

  it("offers no PCB toggle for a project without a board", async () => {
    render(<ProjectViewer reader={await miniReader()} name="mini" />);
    await screen.findByRole("region", { name: "Schematic" });
    expect(screen.queryByRole("button", { name: "PCB" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "PCB" })).not.toBeInTheDocument();
  });

  it("opens the view a link describes", async () => {
    window.history.replaceState(null, "", "/tools/schematics/view/?file=abc&side=back&panels=sheets");
    render(<ProjectViewer reader={await miniReader(true)} name="mini" identity="file=abc" />);
    const board = await screen.findByRole("region", { name: "PCB" });
    expect(within(board).getByText("PCB · Back")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inspector", pressed: false })).toBeInTheDocument();
  });

  it("hides and shows the views and the inspector from the header", async () => {
    render(<ProjectViewer reader={await miniReader(true)} name="mini" />);
    await screen.findByRole("region", { name: "PCB" });
    fireEvent.click(screen.getByRole("button", { name: "PCB" }));
    expect(screen.queryByRole("region", { name: "PCB" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "PCB", pressed: false })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Inspector" }));
    expect(screen.getByRole("button", { name: "Inspector", pressed: false })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "PCB" }));
    expect(screen.getByRole("region", { name: "PCB" })).toBeInTheDocument();
  });

  it("keeps the file in the address bar as the view changes", async () => {
    render(<ProjectViewer reader={await miniReader(true)} name="mini" identity="file=abc" />);
    await screen.findByRole("region", { name: "PCB" });
    jest.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "Inspector" }));
      act(() => jest.advanceTimersByTime(250));
    } finally {
      jest.useRealTimers();
    }
    expect(window.location.search).toBe("?file=abc&panels=sheets");
  });

  it("puts the views side by side on a large screen and stacks them on a small one", async () => {
    const orientation = () => screen.getAllByRole("separator").map((separator) => separator.getAttribute("aria-orientation"));
    const { unmount } = render(<ProjectViewer reader={await miniReader(true)} name="mini" />);
    await screen.findByRole("region", { name: "PCB" });
    // The views' divider, then the inspector's.
    expect(orientation()).toEqual(["vertical", "horizontal"]);
    unmount();
    smallScreen = true;
    render(<ProjectViewer reader={await miniReader(true)} name="mini" />);
    await screen.findByRole("region", { name: "PCB" });
    expect(orientation()).toEqual(["horizontal", "horizontal"]);
  });
});
