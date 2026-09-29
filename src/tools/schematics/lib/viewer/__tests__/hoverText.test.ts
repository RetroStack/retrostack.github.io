/** @jest-environment node */
import { pinKey } from "@/tools/schematics/lib/kicad/schematic/itemKeys";
import { describeBoardHit, describeSchematicHit } from "@/tools/schematics/lib/viewer/hoverText";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { loadMini } from "@/tools/schematics/lib/viewer/__tests__/miniProject";

const BOARD = `(kicad_pcb (version 20240108) (generator "pcbnew") (paper "A4")
  (layers (0 "F.Cu" signal "Top") (31 "B.Cu" signal))
  (net 0 "") (net 1 "/~{RESET}"))`;

let loaded: LoadedProject;
beforeAll(async () => {
  loaded = await loadMini({ "mini.kicad_pcb": BOARD });
});

describe("describeSchematicHit", () => {
  it("names a pin by reference and number with its pin name and net", () => {
    const clk = loaded.netlist.nets.findIndex((n) => n.name === "CLK");
    const node = loaded.netlist.nets[clk]!.nodes.find((n) => n.ref === "U1")!;
    const instance = loaded.project.instances.find((i) => i.path === node.sheet)!;
    expect(describeSchematicHit(loaded, instance, { kind: "pin", key: pinKey(node.symbol, node.pin), net: clk })).toEqual({ title: "Pin U1:5", detail: node.pinFunction, net: "CLK" });
  });

  it("names a symbol by its reference on the sheet instance, with its value", () => {
    const node = loaded.netlist.nets.find((n) => n.name === "/D0")!.nodes.find((n) => n.ref === "R21")!;
    const instance = loaded.project.instances.find((i) => i.path === node.sheet)!;
    expect(describeSchematicHit(loaded, instance, { kind: "symbol", key: node.symbol, net: -1 }).title).toBe("Symbol R21");
  });

  it("gives wires their net, unnamed wiring an empty name", () => {
    const root = loaded.project.instances[0]!;
    expect(describeSchematicHit(loaded, root, { kind: "wire", key: "w:x", net: loaded.netlist.nets.findIndex((n) => n.name === "CLK") })).toEqual({ title: "Wire", net: "CLK" });
    expect(describeSchematicHit(loaded, root, { kind: "noConnect", key: "nc:x", net: -1 })).toEqual({ title: "No connect", net: undefined });
  });
});

describe("describeBoardHit", () => {
  it("names pads by reference and pin, tracks by their layer's user name, and leaves out net 0", () => {
    expect(describeBoardHit(loaded, { kind: "pad", key: "pad:x/0", net: 1, layer: "F.Cu", ref: "U1", pin: "3" })).toEqual({ title: "Pad U1:3", detail: undefined, net: "/~{RESET}" });
    expect(describeBoardHit(loaded, { kind: "track", key: "t:x", net: 1, layer: "F.Cu" })).toEqual({ title: "Track", detail: "Top", net: "/~{RESET}" });
    expect(describeBoardHit(loaded, { kind: "via", key: "v:x", net: 0, layer: "F.Cu" })).toEqual({ title: "Via", net: undefined });
    expect(describeBoardHit(loaded, { kind: "footprint", key: "fp:x", net: 0, layer: "F.Cu", ref: "U9" })).toEqual({ title: "Footprint U9", detail: undefined });
  });
});
