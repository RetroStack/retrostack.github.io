/** @jest-environment node */
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { buildDeviceIndex } from "@/tools/schematics/lib/viewer/devices";
import { buildSearchIndex, searchExact, searchIndex, type SearchEntry } from "@/tools/schematics/lib/viewer/netSearch";
import { loadMini } from "@/tools/schematics/lib/viewer/__tests__/miniProject";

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
