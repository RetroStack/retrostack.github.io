/** @jest-environment node */
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import { buildSheetHierarchy, resolveSymbolInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";

const DIR = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");
const files = new Map<string, SchematicFile>(["mini.kicad_sch", "sub.kicad_sch"].map((f) => [f, parseSchematic(readFileSync(path.join(DIR, f), "utf8"), f)]));
const golden: { nets: { name: string; nodes: { ref: string; pin: string }[] }[] } = JSON.parse(readFileSync(path.join(DIR, "mini.golden.json"), "utf8"));
const nodesOf = (name: string) => golden.nets.find((n) => n.name === name)?.nodes.map((n) => `${n.ref}:${n.pin}`);

describe("mini fixture project", () => {
  const { instances, issues } = buildSheetHierarchy(files, "mini.kicad_sch");

  it("instantiates the sub-sheet twice", () => {
    expect(issues).toEqual([]);
    expect(instances.map((i) => [i.humanPath, i.file, i.page])).toEqual([
      ["/", "mini.kicad_sch", "1"],
      ["/ChanA/", "sub.kicad_sch", "2"],
      ["/ChanB/", "sub.kicad_sch", "3"],
    ]);
  });

  it("gives the shared symbols a reference and unit per sheet instance", () => {
    const gate = files.get("sub.kicad_sch")!.symbols.find((s) => s.libId === "mini:NAND")!;
    expect(resolveSymbolInstance(gate, instances[1]!.path)).toEqual({ reference: "U1", unit: 2 });
    expect(resolveSymbolInstance(gate, instances[2]!.path)).toEqual({ reference: "U3", unit: 1 });
  });

  it("carries KiCad's own netlist for the connectivity rules it exercises", () => {
    expect(golden.nets).toHaveLength(21);
    // A label on a wire interior names the net; a T joint without a junction does not connect.
    expect(nodesOf("/SIG")).toEqual(["J1:1", "R10:1"]);
    expect(nodesOf("unconnected-(U1A-A-Pad1)")).toEqual(["U1:1"]);
    // The root bus names members in both sheet instances; a local GND label joins the power net.
    expect(nodesOf("/D0")).toEqual(["J2:1", "R11:1", "R21:1"]);
    expect(nodesOf("GND")).toContain("R4:2");
    // Second label on a wire gathers its namesake; hidden power pins form their own global net.
    expect(nodesOf("/ALPHA")).toEqual(["R5:1", "R6:1"]);
    expect(nodesOf("VCC")).toEqual(["U2:4"]);
  });
});
