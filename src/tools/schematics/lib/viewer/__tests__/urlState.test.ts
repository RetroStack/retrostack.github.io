/** @jest-environment node */
import { parseBoard } from "@/tools/schematics/lib/kicad/board/parseBoard";
import { EMPTY_SELECTION } from "@/tools/schematics/lib/viewer/selection";
import { readLink, writeLink, type LinkContext } from "@/tools/schematics/lib/viewer/urlState";
import type { LinkableState } from "@/tools/schematics/lib/viewer/viewerStore";
import { CROSSREF, DEVICES, INSTANCES, NETLIST } from "@/tools/schematics/lib/viewer/__tests__/navigationFixture";

const board = parseBoard(`(kicad_pcb (version 20240108) (generator "pcbnew") (net 0 "") (net 1 "/CLK") (net 2 "/VID") (net 3 "/X"))`);
const ctx: LinkContext = { instances: INSTANCES, netlist: NETLIST, crossRef: CROSSREF, board, devices: DEVICES };

const DEFAULTS: LinkableState = {
  sheetPath: "/R",
  selection: EMPTY_SELECTION,
  boardSide: "front",
  hiddenLayers: new Set(),
  panes: { schematic: true, board: true },
  panels: { inspector: true, sheets: true, layers: false },
  followSelection: { schematic: true, board: true },
  zoomToFit: { schematic: true, board: true },
  marks: new Map(),
};

describe("writeLink and readLink", () => {
  it("write nothing for the default view", () => {
    expect(writeLink(DEFAULTS, ctx)).toBe("");
    expect(readLink("", ctx)).toEqual({ state: {} });
  });

  it("carry every option of the view through a link", () => {
    const state: LinkableState = {
      sheetPath: "/R/V/L",
      selection: {
        items: [
          { kind: "net", side: "schematic", net: 0, sch: [0], pcb: [1] },
          { kind: "net", side: "board", net: 3, sch: [2], pcb: [3] },
          { kind: "device", side: "schematic", ref: "Z7" },
        ],
        origin: "board",
        focus: { kind: "device", side: "schematic", ref: "Z7" },
        id: 9,
      },
      boardSide: "back",
      hiddenLayers: new Set(["F.SilkS", "B.Cu"]),
      panes: { schematic: true, board: false },
      panels: { inspector: false, sheets: true, layers: true },
      followSelection: { schematic: true, board: false },
      zoomToFit: { schematic: false, board: true },
      marks: new Map([
        ["Z7", "suspect"],
        ["Z1", "tested-good"],
      ]),
    };
    const query = writeLink(state, ctx);
    expect(query).toBe(
      "sheet=%2FVideo+Latch%2F&select=net%3A%2FCLK&select=pcb%3A%2FX&select=ref%3AZ7&mark=suspect%3AZ7&mark=tested-good%3AZ1&side=back&hide=B.Cu%2CF.SilkS&panes=schematic&panels=sheets%2Clayers&follow=schematic&fit=board",
    );
    const { state: read } = readLink(`?${query}`, ctx);
    expect(read).toEqual({ ...state, selection: { ...state.selection, origin: "external", id: 1 } });
  });

  it("skips names the design no longer has", () => {
    expect(readLink("?select=net:/GONE&select=ref:Z99&sheet=/Gone/&mark=suspect:Z99", ctx)).toEqual({ state: {} });
  });

  it("reads marks as runs, drops a mark of an unknown state, and lets a later mark win", () => {
    const { state } = readLink("?mark=suspect:Z1-2,Z7&mark=glowing:Z1&mark=by-eye:Z7", ctx);
    expect(state.marks).toEqual(
      new Map([
        ["Z1", "suspect"],
        ["Z7", "by-eye"],
      ]),
    );
    expect(state.selection).toBeUndefined();
  });

  it("shows a linked pin and selects its net when nothing else is selected", () => {
    const { state, pin } = readLink("?pin=Z2:1", ctx);
    expect(pin).toEqual({ ref: "Z2", pin: "1", sheet: "/R/V/L", symbol: "Z2" });
    expect(state.selection?.items).toEqual([{ kind: "net", side: "schematic", net: 0, sch: [0], pcb: [1] }]);
    expect(readLink("?pin=Z2:1&select=ref:Z7", ctx).state.selection?.items).toEqual([{ kind: "device", side: "schematic", ref: "Z7" }]);
  });
});
