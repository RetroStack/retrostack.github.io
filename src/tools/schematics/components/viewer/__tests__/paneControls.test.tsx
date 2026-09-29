import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FollowToggles } from "@/tools/schematics/components/viewer/FollowToggles";
import { LayerPanel } from "@/tools/schematics/components/viewer/LayerPanel";
import { PaneFrame } from "@/tools/schematics/components/viewer/PaneFrame";
import type { BoardLayer } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import { loadMiniProject, renderInView, storeFor } from "@/tools/schematics/components/viewer/__tests__/viewerFixture";

describe("PaneFrame", () => {
  it("keeps the last open pane from closing, and says why", async () => {
    const store = storeFor(await loadMiniProject());
    renderInView(<PaneFrame pane="schematic" title="Root">content</PaneFrame>, store);
    expect(screen.getByRole("region", { name: "Schematic" })).toHaveTextContent("content");
    const close = screen.getByRole("button", { name: "Close pane" });
    expect(close).toBeDisabled();
    expect(close).toHaveAttribute("title", "The last open pane cannot be closed");
  });

  it("closes a pane while the other stays open", async () => {
    const store = storeFor(await loadMiniProject(true));
    renderInView(<PaneFrame pane="board" title="PCB">board</PaneFrame>, store);
    expect(screen.getByRole("region", { name: "PCB" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close pane" }));
    expect(store.getState().panes).toEqual({ schematic: true, board: false });
  });

  it("reads left to right: the title and its tools, the middle tools, then the right-hand tools and Close", async () => {
    const store = storeFor(await loadMiniProject(true));
    renderInView(
      <PaneFrame pane="board" title="PCB" leading={<button type="button">Lead</button>} center={<button type="button">Middle</button>} trailing={<button type="button">Trail</button>}>
        board
      </PaneFrame>,
      store,
    );
    // Source order is the visual and the Tab order.
    const names = within(screen.getByRole("region", { name: "PCB" })).getAllByRole("button").map((button) => button.textContent === "✕" ? "Close" : button.textContent);
    expect(names).toEqual(["Lead", "Middle", "Trail", "Close"]);
    expect(screen.getByText("PCB").compareDocumentPosition(screen.getByRole("button", { name: "Lead" }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

describe("FollowToggles", () => {
  it("follows and zooms to fit by default, as a labelled pair", async () => {
    renderInView(<FollowToggles pane="schematic" />, storeFor(await loadMiniProject()));
    const group = screen.getByRole("group", { name: "Cross-probing" });
    expect(within(group).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Follow", "Zoom to fit"]);
    expect(screen.getByRole("button", { name: "Follow", pressed: true })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Zoom to fit", pressed: true })).toBeEnabled();
  });

  it("toggles on click, and each pane keeps its own settings", async () => {
    const store = storeFor(await loadMiniProject());
    renderInView(<FollowToggles pane="board" />, store);
    fireEvent.click(screen.getByRole("button", { name: "Zoom to fit" }));
    expect(store.getState().zoomToFit).toEqual({ schematic: true, board: false });
    expect(screen.getByRole("button", { name: "Zoom to fit", pressed: false })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Follow" }));
    expect(store.getState().followSelection).toEqual({ schematic: true, board: false });
    expect(screen.getByRole("button", { name: "Follow", pressed: false })).toBeInTheDocument();
  });

  it("offers zoom to fit only while the pane follows, and keeps its setting meanwhile", async () => {
    const store = storeFor(await loadMiniProject());
    renderInView(<FollowToggles pane="board" />, store);
    fireEvent.click(screen.getByRole("button", { name: "Follow" }));
    // Still on, but it has nothing to act on until the pane follows again.
    expect(screen.getByRole("button", { name: "Zoom to fit", pressed: true })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Zoom to fit" }));
    expect(store.getState().zoomToFit.board).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Follow" }));
    expect(screen.getByRole("button", { name: "Zoom to fit", pressed: true })).toBeEnabled();

    // An off setting survives the same round trip.
    fireEvent.click(screen.getByRole("button", { name: "Zoom to fit" }));
    fireEvent.click(screen.getByRole("button", { name: "Follow" }));
    fireEvent.click(screen.getByRole("button", { name: "Follow" }));
    expect(screen.getByRole("button", { name: "Zoom to fit", pressed: false })).toBeEnabled();
  });

  it("toggles from the keyboard", async () => {
    const store = storeFor(await loadMiniProject());
    renderInView(<FollowToggles pane="schematic" />, store);
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole("button", { name: "Follow" })).toHaveFocus();
    await user.keyboard(" ");
    expect(store.getState().followSelection.schematic).toBe(false);
    await user.keyboard("{Enter}");
    expect(store.getState().followSelection.schematic).toBe(true);
  });

  it("says what each toggle does on keyboard focus", async () => {
    renderInView(<FollowToggles pane="schematic" />, storeFor(await loadMiniProject()));
    jest.useFakeTimers();
    try {
      act(() => screen.getByRole("button", { name: "Follow" }).focus());
      act(() => jest.advanceTimersByTime(300));
      expect(screen.getByRole("tooltip")).toHaveTextContent("Bring what is picked in the PCB into view here, switching sheets");
      act(() => screen.getByRole("button", { name: "Zoom to fit" }).focus());
      act(() => jest.advanceTimersByTime(300));
      expect(screen.getByRole("tooltip")).toHaveTextContent("Zoom to fit what is followed, not only centre it");
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("LayerPanel", () => {
  const LAYERS: BoardLayer[] = [
    { id: 0, name: "F.Cu", type: "signal" },
    { id: 31, name: "B.Cu", type: "signal" },
    { id: 37, name: "F.SilkS", type: "user", userName: "F.Silkscreen" },
    { id: 44, name: "Edge.Cuts", type: "user" },
  ];

  it("lists the layers in pcbnew's order, each with a switch named as the board names it", async () => {
    renderInView(<LayerPanel layers={LAYERS} />, storeFor(await loadMiniProject()));
    const names = screen.getAllByRole("switch").map((control) => control.getAttribute("aria-label"));
    expect(names).toEqual(expect.arrayContaining(["F.Cu", "B.Cu", "F.Silkscreen", "Edge.Cuts"]));
    expect(names.indexOf("F.Cu")).toBeLessThan(names.indexOf("B.Cu"));
    for (const control of screen.getAllByRole("switch")) expect(control).toHaveAttribute("aria-checked", "true");
  });

  it("hides and shows a layer", async () => {
    const store = storeFor(await loadMiniProject());
    renderInView(<LayerPanel layers={LAYERS} />, store);
    fireEvent.click(screen.getByRole("switch", { name: "F.Silkscreen" }));
    expect(store.getState().hiddenLayers.has("F.SilkS")).toBe(true);
    expect(screen.getByRole("switch", { name: "F.Silkscreen" })).toHaveAttribute("aria-checked", "false");
    fireEvent.click(screen.getByRole("switch", { name: "F.Silkscreen" }));
    expect(store.getState().hiddenLayers.has("F.SilkS")).toBe(false);
  });
});
