/** @jest-environment node */
import type { SchNet, SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import type { CrossRef } from "@/tools/schematics/lib/kicad/crossref/crossref";
import { applyPick, boardNetItem, EMPTY_SELECTION, schematicNetItem, selectedDevices, selectedNets, type SelectionContext } from "@/tools/schematics/lib/viewer/selection";

const net = (id: number, name: string, members?: number[]): SchNet => ({ id, name, nodes: [], sheets: [], ...(members && { members }) });

/**
 * The TRS-80 Rev C shape: junction dots short /D2, /D6 and ~{MEM} into one schematic
 * net, while the board keeps them apart. /D0 maps one to one; D[0..7] is a bus.
 */
const netlist: SchNetlist = {
  nets: [net(0, "/D0"), net(1, "/D2"), net(2, "/D[0..7]", [0, 1]), net(3, "/DATA", [2, 4]), net(4, "/CLK"), net(5, "")],
  items: new Map(),
};
const crossRef: CrossRef = {
  pads: new Map(),
  // Board nets: 1 /D0, 2 /D2, 3 /D6, 4 /Address Decoder/~{MEM}, 5 /CLK.
  schToPcb: [[1], [2, 3, 4, 0], [], [], [5], []],
  pcbToSch: [[], [0], [1], [1], [1], [4]],
  issues: [{ kind: "split", sch: 1, pcb: [2, 3, 4, 0] }],
};
const ctx: SelectionContext = { netlist, crossRef };
const sch = (id: number) => schematicNetItem(ctx, id)!;
const board = (id: number) => boardNetItem(ctx, id)!;

describe("schematicNetItem", () => {
  it("lights a net on the board by the nets of its pads", () => {
    expect(sch(0)).toEqual({ kind: "net", side: "schematic", net: 0, sch: [0], pcb: [1] });
  });

  it("lights every board net of a schematic net the board keeps apart, but not unconnected pads", () => {
    expect(sch(1).pcb).toEqual([2, 3, 4]);
  });

  it("takes a bus with all its member nets, through nested bus groups", () => {
    expect(sch(2)).toMatchObject({ sch: [2, 0, 1], pcb: [1, 2, 3, 4] });
    expect(sch(3).sch).toEqual([3, 2, 0, 1, 4]);
  });

  it("stays on the schematic for undriven wiring and projects without a board, and is nothing for -1", () => {
    expect(sch(5).pcb).toEqual([]);
    expect(schematicNetItem({ netlist }, 1)?.pcb).toEqual([]);
    expect(schematicNetItem(ctx, -1)).toBeUndefined();
  });
});

describe("boardNetItem", () => {
  it("lights the schematic net behind a board net, the whole short for a split one", () => {
    expect(board(3)).toEqual({ kind: "net", side: "board", net: 3, sch: [1], pcb: [3] });
    expect(boardNetItem(ctx, 0)).toBeUndefined();
  });
});

describe("applyPick", () => {
  it("replaces the selection with a plain click, and clears it on empty space", () => {
    const one = applyPick(EMPTY_SELECTION, sch(0), "replace", "schematic");
    expect(one).toEqual({ items: [sch(0)], origin: "schematic", focus: sch(0), id: 1 });
    expect(applyPick(one, sch(4), "replace", "board").items).toEqual([sch(4)]);
    expect(applyPick(one, undefined, "replace", "schematic")).toEqual({ items: [], origin: "schematic", id: 2 });
  });

  it("adds with Shift, once per net, and leaves the selection alone on empty space", () => {
    const one = applyPick(EMPTY_SELECTION, sch(0), "replace", "schematic");
    const two = applyPick(one, board(5), "add", "board");
    expect(two).toMatchObject({ items: [sch(0), board(5)], origin: "board", focus: board(5) });
    expect(applyPick(two, sch(4), "add", "schematic")).toBe(two);
    expect(applyPick(two, undefined, "add", "schematic")).toBe(two);
  });

  it("toggles with Ctrl: unselects every item lighting the net, else adds it", () => {
    const bus = applyPick(EMPTY_SELECTION, sch(2), "replace", "schematic");
    // A member of the selected bus, picked on the board: the bus goes.
    const cleared = applyPick(bus, board(3), "toggle", "board");
    expect(cleared.items).toEqual([]);
    expect(cleared.focus).toBeUndefined();
    expect(applyPick(bus, sch(4), "toggle", "schematic").items).toEqual([sch(2), sch(4)]);
  });
});

describe("devices in the selection", () => {
  it("toggles a device by reference, apart from nets, and keeps devices out of the lit nets", () => {
    const z40 = { kind: "device" as const, side: "board" as const, ref: "Z40" };
    const both = applyPick(applyPick(EMPTY_SELECTION, sch(0), "replace", "schematic"), z40, "add", "board");
    expect(selectedDevices(both)).toEqual(new Set(["Z40"]));
    expect(selectedNets(both).sch).toEqual(new Set([0]));
    expect(applyPick(both, { ...z40, side: "schematic" }, "toggle", "schematic").items).toEqual([sch(0)]);
  });
});

describe("selectedNets", () => {
  it("joins the nets of every selected item", () => {
    const selection = applyPick(applyPick(EMPTY_SELECTION, sch(0), "replace", "schematic"), board(5), "add", "board");
    expect(selectedNets(selection)).toEqual({ sch: new Set([0, 4]), pcb: new Set([1, 5]) });
  });
});
