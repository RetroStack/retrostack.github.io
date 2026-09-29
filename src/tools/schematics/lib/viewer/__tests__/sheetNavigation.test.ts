/** @jest-environment node */
import { EMPTY_SELECTION, type NetItem, type Selection } from "@/tools/schematics/lib/viewer/selection";
import { selectedSheets, sheetForSelection, sheetTrail, sheetTree } from "@/tools/schematics/lib/viewer/sheetNavigation";
import { DEVICES, INSTANCES, NETLIST } from "@/tools/schematics/lib/viewer/__tests__/navigationFixture";

/** Board picks of the given schematic nets, the last one just picked. */
const selecting = (...sch: number[]): Selection => {
  const items = sch.map((id): NetItem => ({ kind: "net", side: "board", net: id + 1, sch: [id], pcb: [id + 1] }));
  return { items, origin: "board", focus: items.at(-1), id: 1 };
};

describe("sheetTree", () => {
  it("lists each sheet under its parent, siblings in page order", () => {
    expect(sheetTree(INSTANCES).map((i) => i.name)).toEqual(["Root", "Clock", "Video", "Video Latch"]);
    const reordered = [INSTANCES[0]!, INSTANCES[3]!, INSTANCES[2]!, INSTANCES[1]!];
    expect(sheetTree(reordered).map((i) => i.name)).toEqual(["Root", "Video", "Video Latch", "Clock"]);
  });
});

describe("sheetTrail", () => {
  it("runs from the root down to the sheet", () => {
    expect(sheetTrail(INSTANCES, "/R/V/L").map((i) => i.name)).toEqual(["Root", "Video", "Video Latch"]);
    expect(sheetTrail(INSTANCES, "/R").map((i) => i.name)).toEqual(["Root"]);
  });
});

describe("selectedSheets", () => {
  it("marks every sheet a selected net is drawn on", () => {
    expect(selectedSheets(NETLIST, DEVICES, selecting(1, 2))).toEqual(new Set(["/R/V", "/R/C"]));
    expect(selectedSheets(NETLIST, DEVICES, EMPTY_SELECTION)).toEqual(new Set());
  });
});

describe("sheetForSelection", () => {
  it("stays on the sheet on screen when it shows a selected net", () => {
    expect(sheetForSelection(NETLIST, INSTANCES, DEVICES, selecting(0), "/R/C")).toBe("/R/C");
  });

  it("moves to the sheet with most of the selected pins", () => {
    expect(sheetForSelection(NETLIST, INSTANCES, DEVICES, selecting(0), "/R/V")).toBe("/R/V/L");
  });

  it("takes the earlier page when sheets hold as many pins", () => {
    expect(sheetForSelection(NETLIST, INSTANCES, DEVICES, selecting(2), "/R")).toBe("/R/C");
  });

  it("moves to where a net without pins is drawn, and stays put without a pick to follow", () => {
    expect(sheetForSelection(NETLIST, INSTANCES, DEVICES, selecting(1), "/R")).toBe("/R/V");
    expect(sheetForSelection(NETLIST, INSTANCES, DEVICES, { ...selecting(1), focus: undefined }, "/R")).toBe("/R");
  });

  it("follows the net just picked, not earlier ones", () => {
    expect(sheetForSelection(NETLIST, INSTANCES, DEVICES, selecting(0, 1), "/R")).toBe("/R/V");
  });

  it("moves to the first unit of a device, unless one is on screen", () => {
    const picked: Selection = { items: [{ kind: "device", side: "board", ref: "Z7" }], origin: "board", focus: { kind: "device", side: "board", ref: "Z7" }, id: 1 };
    expect(sheetForSelection(NETLIST, INSTANCES, DEVICES, picked, "/R")).toBe("/R/V/L");
    expect(sheetForSelection(NETLIST, INSTANCES, DEVICES, picked, "/R/C")).toBe("/R/C");
    expect(selectedSheets(NETLIST, DEVICES, picked)).toEqual(new Set(["/R/V/L", "/R/C"]));
  });
});
