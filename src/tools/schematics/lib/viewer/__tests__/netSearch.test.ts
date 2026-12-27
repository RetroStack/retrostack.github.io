/** @jest-environment node */
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { buildDeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import { buildSearchIndex, searchExact, searchIndex, type SearchEntry } from "@/tools/schematics/lib/viewer/netSearch";
import { loadMini } from "@/tools/schematics/testing/miniProject";
import { AGREEING_BOARD, SPLIT_BOARD } from "@/tools/schematics/lib/viewer/__tests__/splitBoard";

let loaded: LoadedProject;
let index: SearchEntry[];
const label = (query: string, limit?: number) => searchIndex(index, query, limit).map((r) => (r.kind === "net" ? r.name : r.kind === "device" ? `part ${r.ref}` : `${r.ref}:${r.pin}`));

beforeAll(async () => {
  loaded = await loadMini();
  index = buildSearchIndex(loaded, buildDeviceIndex(loaded));
});

describe("searchIndex", () => {
  it("puts a net whose own name matches before nets that only contain the query", () => {
    expect(label("d0")[0]).toBe("/D0");
    expect(label("clk")).toEqual(["CLK"]);
  });

  it("finds a pin by REF:PIN, also written with a space", () => {
    expect(label("U1:5")).toEqual(["U1:5"]);
    expect(label("u1 5")).toEqual(["U1:5"]);
    expect(searchIndex(index, "U1:5")[0]).toMatchObject({ kind: "pin", net: loaded.netlist.nets.findIndex((n) => n.name === "CLK") });
  });

  it("lists a part's pins in pin order for its reference", () => {
    expect(label("u1:", 4)).toEqual(["U1:1", "U1:2", "U1:3", "U1:4"]);
  });

  it("finds a part by its reference before its pins", () => {
    expect(label("U1", 3)).toEqual(["part U1", "U1:1", "U1:2"]);
    expect(label("R1", 3)).toEqual(["part R10", "part R11", "part R12"]);
  });

  it("matches names as displayed, without markup or escapes", () => {
    expect(label("reset")).toEqual(["/~{RESET}"]);
    expect(label("~{RESET}")).toEqual(["/~{RESET}"]);
    expect(label("chana/out")).toEqual(["/ChanA/OUT"]);
  });

  it("returns nothing for an empty query and keeps to the limit", () => {
    expect(label("  ")).toEqual([]);
    expect(label("/", 3)).toHaveLength(3);
  });
});

describe("searchExact", () => {
  const exact = (query: string) => searchExact(index, query).map((r) => (r.kind === "net" ? r.name : r.kind === "device" ? `part ${r.ref}` : `${r.ref}:${r.pin}`));

  it("names a net by its whole name or its name on its sheet, as typed", () => {
    expect(exact("/D0")).toEqual(["/D0"]);
    expect(exact("clk")).toEqual(["CLK"]);
    expect(exact("reset")).toEqual(["/~{RESET}"]);
  });

  it("names a part by its reference and a pin as REF:PIN, never by a prefix", () => {
    expect(exact("U1")).toEqual(["part U1"]);
    expect(exact("u1 5")).toEqual(["U1:5"]);
    expect(exact("R1")).toEqual([]);
  });

  it("returns every net a name on its sheet could mean", () => {
    expect(exact("OUT")).toEqual(["/ChanA/OUT", "/ChanB/OUT"]);
  });

  it("returns nothing for an empty query", () => {
    expect(exact(" ")).toEqual([]);
  });
});

/*
 * A link and an agent can select a board net, and a part only the board
 * has. The search box could find neither: it knew the schematic alone.
 *
 * On the split board, R21:1 sits on /D6, so the board splits the
 * schematic's /D0 over /D0 and /D6; the board's GND joins the schematic's
 * GND and /D1; and H1 is on the board alone.
 */
describe("the board's side of a search", () => {
  let split: LoadedProject;
  let entries: SearchEntry[];
  const boardNet = (name: string) => split.board!.nets.findIndex((net) => net.name === name);
  const found = (query: string) => searchIndex(entries, query);

  beforeAll(async () => {
    split = await loadMini({ "mini.kicad_pcb": SPLIT_BOARD });
    entries = buildSearchIndex(split, buildDeviceIndex(split));
  });

  it("finds a board net the schematic has no net of its own for, on the board's side", () => {
    expect(found("D6")).toEqual([{ kind: "net", side: "board", net: boardNet("/D6"), name: "/D6" }]);
  });

  it("lists a board net beside the schematic net of the same name where the two are not one and the same, the schematic's first", () => {
    const nets = found("/D0").filter((result) => result.kind === "net");

    expect(nets).toEqual([
      { kind: "net", side: "schematic", net: split.netlist.nets.findIndex((net) => net.name === "/D0"), name: "/D0" },
      { kind: "net", side: "board", net: boardNet("/D0"), name: "/D0" },
    ]);
  });

  it("finds a part only the board has, by its reference", () => {
    expect(found("H1")).toEqual([{ kind: "device", side: "board", ref: "H1" }]);
    // A part of the schematic is found once, as the schematic's.
    expect(found("R11").filter((result) => result.kind === "device")).toEqual([{ kind: "device", side: "schematic", ref: "R11", value: "R" }]);
  });

  it("leaves out a board net that is one schematic net and no more: that net is found already", async () => {
    const agreeing = await loadMini({ "mini.kicad_pcb": AGREEING_BOARD });
    const nets = searchIndex(buildSearchIndex(agreeing, buildDeviceIndex(agreeing)), "/D0").filter((result) => result.kind === "net");

    expect(nets).toEqual([{ kind: "net", side: "schematic", net: agreeing.netlist.nets.findIndex((net) => net.name === "/D0"), name: "/D0" }]);
  });

  it("has nothing of the board's for a project without one", () => {
    expect(index.some((entry) => entry.result.kind !== "pin" && entry.result.side === "board")).toBe(false);
  });
});
