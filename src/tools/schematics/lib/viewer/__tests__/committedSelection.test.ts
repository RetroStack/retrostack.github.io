/** @jest-environment node */
import { readFileSync } from "node:fs";
import path from "node:path";
import { checkBundleFile, crossRefFromFile, netlistFromFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { boardNetItem, schematicNetItem } from "@/tools/schematics/lib/viewer/selection";

const read = (file: string): unknown => JSON.parse(readFileSync(path.join(process.cwd(), "public/data/schematics/trs80-model-i-g-e1/generated", file), "utf8"));
const netlist = netlistFromFile(checkBundleFile(read("netlist.json"), "netlist"));
const crossRef = crossRefFromFile(checkBundleFile(read("crossref.json"), "crossref"));
const boardNets = checkBundleFile(read("board.json"), "board").nets.map((net) => net.name);

describe("cross-probing the committed TRS-80 Rev G", () => {
  // Rev C junctions on the RAM-ROM Interface sheet short D2, D6 and ~{MEM}; the PCB keeps them apart.
  const d2 = netlist.nets.findIndex((net) => net.name === "/D2");

  it("lights all three board nets of the shorted schematic net, and reports the split", () => {
    const item = schematicNetItem({ netlist, crossRef }, d2)!;
    expect(item.pcb.map((id) => boardNets[id]).sort()).toEqual(["/Address Decoder/~{MEM}", "/D2", "/D6"]);
    expect(crossRef.issues).toEqual([expect.objectContaining({ kind: "split", sch: d2 })]);
  });

  it("lights the whole shorted schematic net from any of those board nets", () => {
    for (const name of ["/D6", "/Address Decoder/~{MEM}"]) expect(boardNetItem({ netlist, crossRef }, boardNets.indexOf(name))!.sch).toEqual([d2]);
  });
});
