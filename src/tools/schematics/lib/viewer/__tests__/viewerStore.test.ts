/** @jest-environment node */
import { createViewerStore, focusMove, followsSelection, type FocusRequest } from "@/tools/schematics/lib/viewer/viewerStore";
import { CROSSREF, DEVICES, INSTANCES, NETLIST } from "@/tools/schematics/lib/viewer/__tests__/navigationFixture";

const create = (withBoard = true) => createViewerStore({ instances: INSTANCES, netlist: NETLIST, crossRef: withBoard ? CROSSREF : undefined, devices: DEVICES });

describe("createViewerStore", () => {
  it("opens the root sheet, and the board pane only when there is a board", () => {
    expect(create().getState()).toMatchObject({ sheetPath: "/R", panes: { schematic: true, board: true } });
    expect(create(false).getState().panes).toEqual({ schematic: true, board: false });
  });

  it("closes and reopens panes but never closes the last open one", () => {
    const store = create();
    const { togglePane } = store.getState();
    togglePane("schematic");
    expect(store.getState().panes).toEqual({ schematic: false, board: true });
    togglePane("board");
    expect(store.getState().panes).toEqual({ schematic: false, board: true });
    togglePane("schematic");
    togglePane("board");
    expect(store.getState().panes).toEqual({ schematic: true, board: false });
  });

  it("never opens a board pane for a project without a board", () => {
    const store = create(false);
    store.getState().togglePane("board");
    store.getState().togglePane("schematic");
    expect(store.getState().panes).toEqual({ schematic: true, board: false });
  });

  it("selects nets from either view, several with Shift, and clears the selection", () => {
    const store = create();
    store.getState().pickNet("board", 1);
    expect(store.getState().selection).toMatchObject({ origin: "board", items: [{ side: "board", net: 1, sch: [0], pcb: [1] }] });
    store.getState().pickNet("schematic", 2, "add");
    expect(store.getState().selection.items.map((item) => (item.kind === "net" ? item.net : item.ref))).toEqual([1, 2]);
    store.getState().pickNet("schematic", -1);
    expect(store.getState().selection.items).toEqual([]);
    store.getState().pickNet("schematic", 0);
    store.getState().clearSelection();
    expect(store.getState().selection.items).toEqual([]);
  });

  it("enters sheets through their sheet symbols and leaves them to the parent", () => {
    const store = create();
    const { enterSheet, leaveSheet, showSheet } = store.getState();
    enterSheet("V");
    enterSheet("L");
    expect(store.getState().sheetPath).toBe("/R/V/L");
    enterSheet("missing");
    expect(store.getState().sheetPath).toBe("/R/V/L");
    leaveSheet();
    expect(store.getState().sheetPath).toBe("/R/V");
    leaveSheet();
    leaveSheet();
    expect(store.getState().sheetPath).toBe("/R");
    showSheet("/R/C");
    showSheet("/nowhere");
    expect(store.getState().sheetPath).toBe("/R/C");
  });

  it("follows a board selection to the sheet with its pins, unless following is off", () => {
    const store = create();
    store.getState().showSheet("/R/V");
    store.getState().pickNet("board", 1);
    expect(store.getState().sheetPath).toBe("/R/V/L");
    // Unselecting follows nothing.
    store.getState().showSheet("/R/V");
    store.getState().pickNet("board", 1, "toggle");
    expect(store.getState().sheetPath).toBe("/R/V");
    store.getState().setFollowSelection("schematic", false);
    store.getState().pickNet("board", 1);
    expect(store.getState().sheetPath).toBe("/R/V");
  });

  it("locates a pin on its own sheet and numbers each request", () => {
    const store = create();
    store.getState().locate({ ref: "Z2", pin: "1", sheet: "/R/V/L", symbol: "Z2" });
    expect(store.getState()).toMatchObject({ sheetPath: "/R/V/L", focus: { ref: "Z2", pin: "1", id: 1 } });
    store.getState().locate({ ref: "J9", pin: "3" });
    expect(store.getState()).toMatchObject({ sheetPath: "/R/V/L", focus: { ref: "J9", id: 2 } });
  });

  it("replaces and clears marks, which select nothing and open no sheet", () => {
    const store = create();
    store.getState().setMarks(new Map([["Z7", "suspect"]]));
    store.getState().setMarks(new Map([["Z1", "tested-good"]]));
    expect([...store.getState().marks]).toEqual([["Z1", "tested-good"]]);
    expect(store.getState()).toMatchObject({ sheetPath: "/R", selection: { items: [] } });
    store.getState().setMarks(new Map());
    expect(store.getState().marks.size).toBe(0);
  });

  it("flips the board view and switches layers off and on again", () => {
    const store = create();
    store.getState().flipBoard();
    store.getState().toggleLayer("F.SilkS");
    store.getState().toggleLayer("B.Cu");
    store.getState().toggleLayer("F.SilkS");
    expect(store.getState().boardSide).toBe("back");
    expect([...store.getState().hiddenLayers]).toEqual(["B.Cu"]);
    store.getState().flipBoard();
    expect(store.getState().boardSide).toBe("front");
  });

  it("selects devices alongside nets and follows a device picked on the board to its sheet", () => {
    const store = create();
    store.getState().pickNet("schematic", 0);
    store.getState().pickDevice("board", "Z7", "add");
    expect(store.getState().selection.items.map((item) => item.kind)).toEqual(["net", "device"]);
    expect(store.getState().sheetPath).toBe("/R/V/L");
    store.getState().pickDevice("schematic", "Z7", "toggle");
    expect(store.getState().selection.items.map((item) => item.kind)).toEqual(["net"]);
  });

  it("switches sheets for searches and links even when not following, but never for its own picks", () => {
    const store = create();
    store.getState().setFollowSelection("schematic", false);
    store.getState().showSheet("/R/V");
    store.getState().pickNet("schematic", 0, "replace", "external");
    expect(store.getState().sheetPath).toBe("/R/V/L");
    store.getState().setFollowSelection("schematic", true);
    store.getState().showSheet("/R/V");
    store.getState().pickNet("schematic", 0);
    expect(store.getState().sheetPath).toBe("/R/V");
  });
});

describe("zoom requests", () => {
  it("numbers each pane's zooms in one sequence, so asking the same zoom again zooms again", () => {
    const store = create();
    const { zoomPane } = store.getState();
    expect(store.getState().zoomRequests).toEqual({});
    zoomPane("schematic", "in");
    zoomPane("board", "fit");
    zoomPane("schematic", "in");
    expect(store.getState().zoomRequests).toEqual({ schematic: { id: 3, action: "in" }, board: { id: 2, action: "fit" } });
  });
});

describe("createViewerStore with a link's state", () => {
  it("starts from the link, but never opens a board pane without a board or closes both", () => {
    const store = createViewerStore({ instances: INSTANCES, netlist: NETLIST, devices: DEVICES, initial: { sheetPath: "/R/C", panes: { schematic: false, board: true } } });
    expect(store.getState()).toMatchObject({ sheetPath: "/R/C", panes: { schematic: true, board: false } });
  });

  it("opens the sheet that shows a linked selection, unless the link names a sheet", () => {
    const selection = { items: [{ kind: "device" as const, side: "schematic" as const, ref: "Z7" }], origin: "external" as const, focus: { kind: "device" as const, side: "schematic" as const, ref: "Z7" }, id: 1 };
    const linked = (sheetPath?: string) => createViewerStore({ instances: INSTANCES, netlist: NETLIST, devices: DEVICES, initial: { selection, ...(sheetPath && { sheetPath }) } }).getState().sheetPath;
    expect(linked()).toBe("/R/V/L");
    expect(linked("/R/C")).toBe("/R/C");
  });
});

describe("followsSelection", () => {
  it("follows the other view's picks when on, outside picks always, its own never", () => {
    const state = { followSelection: { schematic: true, board: false } };
    expect(followsSelection(state, "schematic", "board")).toBe(true);
    expect(followsSelection(state, "schematic", "schematic")).toBe(false);
    expect(followsSelection(state, "board", "schematic")).toBe(false);
    expect(followsSelection(state, "board", "external")).toBe(true);
  });
});

describe("pin cross-probing", () => {
  const Z1 = { ref: "Z1", pin: "1" };

  it("opens a clicked pad's pin on its own sheet, even where the sheet on screen shows the net or another has more of its pins", () => {
    const store = create();
    // Clock shows /CLK but holds none of its pins; the old rule stayed there.
    store.getState().showSheet("/R/C");
    store.getState().pickPin("board", 1, { ref: "Z2", pin: "1" });
    expect(store.getState()).toMatchObject({ sheetPath: "/R/V/L", focus: { ref: "Z2", pin: "1", sheet: "/R/V/L", symbol: "Z2", origin: "board" } });
    expect(store.getState().selection.items).toEqual([expect.objectContaining({ side: "board", net: 1, sch: [0] })]);
    // Video does not show /CLK; the old rule opened Video Latch, which has most of its pins.
    store.getState().showSheet("/R/V");
    store.getState().pickPin("board", 1, Z1);
    expect(store.getState().sheetPath).toBe("/R");
  });

  it("leaves the schematic where it is for a pin clicked there, and shows the pin on the board", () => {
    const store = create();
    store.getState().showSheet("/R/V/L");
    store.getState().pickPin("schematic", 0, { ref: "Z2", pin: "1", sheet: "/R/V/L", symbol: "Z2" });
    expect(store.getState()).toMatchObject({ sheetPath: "/R/V/L", focus: { ref: "Z2", origin: "schematic" }, selection: { origin: "schematic" } });
  });

  it("keeps the sheet when the schematic does not follow, but still knows the pin", () => {
    const store = create();
    store.getState().setFollowSelection("schematic", false);
    store.getState().showSheet("/R/V");
    store.getState().pickPin("board", 1, Z1);
    expect(store.getState()).toMatchObject({ sheetPath: "/R/V", focus: { ref: "Z1", origin: "board" } });
  });

  it("shows the pin with Shift on a net already selected, and forgets it when Ctrl unselects the net", () => {
    const store = create();
    store.getState().pickPin("board", 1, Z1);
    const { selection } = store.getState();
    store.getState().showSheet("/R/V");
    store.getState().pickPin("board", 1, { ref: "Z2", pin: "1" }, "add");
    expect(store.getState().selection).toBe(selection);
    expect(store.getState()).toMatchObject({ sheetPath: "/R/V/L", focus: { ref: "Z2" } });
    store.getState().pickPin("board", 1, Z1, "toggle");
    expect(store.getState().selection.items).toEqual([]);
    expect(store.getState()).toMatchObject({ sheetPath: "/R/V/L", focus: undefined });
  });

  it("shows the pin of a pad without a net, while the selection clears as before", () => {
    const store = create();
    store.getState().pickNet("board", 1);
    store.getState().showSheet("/R/V");
    store.getState().pickPin("board", 0, Z1);
    expect(store.getState().selection.items).toEqual([]);
    expect(store.getState()).toMatchObject({ sheetPath: "/R", focus: { ref: "Z1", sheet: "/R", symbol: "Z1" } });
  });

  it("follows the whole net for a pad the schematic lacks, knowing only its reference and number", () => {
    const store = create();
    store.getState().showSheet("/R/V");
    store.getState().pickPin("board", 1, { ref: "H1", pin: "1" });
    expect(store.getState().sheetPath).toBe("/R/V/L");
    expect(store.getState().focus).toEqual({ ref: "H1", pin: "1", origin: "board", id: 1 });
  });

  it("forgets the pin on any other selection change", () => {
    const store = create();
    const changes = [() => store.getState().pickNet("schematic", 2), () => store.getState().pickDevice("board", "Z7"), () => store.getState().clearSelection()];
    for (const change of changes) {
      store.getState().pickPin("board", 1, Z1);
      change();
      expect(store.getState().focus).toBeUndefined();
    }
  });

  it("numbers pins shown by clicks and by locating in one sequence, so every request moves the views", () => {
    const store = create();
    store.getState().locate(Z1);
    expect(store.getState().focus).toMatchObject({ id: 1, origin: "external" });
    store.getState().clearSelection();
    store.getState().pickPin("board", 1, Z1);
    expect(store.getState().focus).toMatchObject({ id: 2, origin: "board" });
    store.getState().locate(Z1);
    expect(store.getState().focus).toMatchObject({ id: 3, origin: "external" });
  });
});

describe("focusMove", () => {
  it("shows pins from search, links and the inspector always and readably, the other view's as the pane's switches say, its own never", () => {
    const state = { followSelection: { schematic: true, board: false }, zoomToFit: { schematic: false, board: true } };
    const focus = (origin: FocusRequest["origin"]): FocusRequest => ({ ref: "Z1", pin: "1", id: 1, origin });
    expect(focusMove(state, "board", focus("external"))).toEqual({ zoom: true });
    expect(focusMove(state, "schematic", focus("board"))).toEqual({ zoom: false });
    expect(focusMove({ ...state, zoomToFit: { schematic: true, board: true } }, "schematic", focus("board"))).toEqual({ zoom: true });
    expect(focusMove(state, "board", focus("schematic"))).toBeUndefined();
    expect(focusMove(state, "schematic", focus("schematic"))).toBeUndefined();
  });
});
