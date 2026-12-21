/** @jest-environment node */
import { readFileSync } from "node:fs";
import path from "node:path";
import { line, parseSheet, ROOT, sheetSymbol, symbol } from "@/tools/schematics/lib/kicad/connectivity/__tests__/schFixture";
import { buildConnectionGraph } from "@/tools/schematics/lib/kicad/connectivity/connectionGraph";
import { buildNetlist, type SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import { buildSheetHierarchy } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";

const DIR = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");
const files = new Map<string, SchematicFile>(["mini.kicad_sch", "sub.kicad_sch"].map((f) => [f, parseSchematic(readFileSync(path.join(DIR, f), "utf8"), f)]));
const golden: { nets: unknown[] } = JSON.parse(readFileSync(path.join(DIR, "mini.golden.json"), "utf8"));
const { instances } = buildSheetHierarchy(files, "mini.kicad_sch");
const [root, chanA, chanB] = instances;
const netlist = buildNetlist(buildConnectionGraph(files, instances), instances);

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const netAt = (list: SchNetlist, sheet: string, key: string) => list.nets[list.items.get(sheet)!.get(key)!.net]!;

describe("buildNetlist on the mini fixture", () => {
  it("reproduces KiCad's netlist: names, nodes, pin functions, types and order", () => {
    const ours = netlist.nets
      .filter((net) => net.nodes.length > 0)
      .map((net) => ({ name: net.name, nodes: net.nodes.map(({ ref, pin, pinFunction, pinType }) => ({ ref, pin, ...(pinFunction ? { pinFunction } : {}), pinType })) }));
    expect(ours).toEqual(golden.nets);
  });

  it("puts each instance of a reused sheet on its own nets", () => {
    const out = `l:${uuid(14)}`;
    expect(netAt(netlist, chanA!.path, out).name).toBe("/ChanA/OUT");
    expect(netAt(netlist, chanB!.path, out).name).toBe("/ChanB/OUT");
  });

  it("names bus members after the root bus in every instance and lists the sheets they cross", () => {
    const member = `l:${uuid(23)}`;
    const d0 = netAt(netlist, chanA!.path, member);
    expect(d0.name).toBe("/D0");
    expect(netAt(netlist, chanB!.path, member)).toBe(d0);
    expect(d0.sheets).toEqual([root!.path, chanA!.path, chanB!.path]);
  });

  it("keeps buses as nets with members and marks their items as bus items", () => {
    const busLabel = netlist.items.get(root!.path)!.get(`l:${uuid(108)}`)!;
    const bus = netlist.nets[busLabel.net]!;
    expect([bus.name, busLabel.bus]).toEqual(["/D[0..1]", true]);
    expect(bus.members?.map((id) => netlist.nets[id]!.name)).toEqual(["/D0", "/D1"]);
    expect(netlist.items.get(root!.path)!.get(`l:${uuid(118)}`)).toEqual({ net: bus.members![0], bus: false });
  });
});

describe("buildConnectionGraph", () => {
  it("names a net carrying two power symbols by the lower name and merges the other name into it", () => {
    const file = parseSheet(
      symbol("r1", "T:R", "R1", [20, 12.54]) +
        symbol("p1", "power:+5V", "#PWR01", [10, 10], { value: "VCC" }) +
        symbol("p2", "power:+5V", "#PWR02", [30, 10], { value: "+5V" }) +
        line("wire", "w1", [10, 10], [20, 10]) +
        line("wire", "w2", [20, 10], [30, 10]) +
        symbol("r2", "T:R", "R2", [60, 12.54]) +
        symbol("p3", "power:+5V", "#PWR03", [50, 10], { value: "VCC" }) +
        line("wire", "w3", [50, 10], [60, 10]),
    );
    const nets = buildNetlist(buildConnectionGraph(new Map([["t.kicad_sch", file]]), [ROOT]), [ROOT]).nets.filter((net) => net.nodes.length > 0);
    expect(nets.map((net) => [net.name, net.nodes.map((n) => `${n.ref}:${n.pin}`)])).toEqual([
      ["+5V", ["R1:1", "R2:1"]],
      ["unconnected-(R1-Pad2)", ["R1:2"]],
      ["unconnected-(R2-Pad2)", ["R2:2"]],
    ]);
  });

  it("numbers two bus groups of one name apart on the group's own name, members and all", () => {
    // Two sheets each bring out a group DATA{A B} on a bus of its own. Neither
    // is named by anything stronger, so KiCad numbers one apart: DATA_1{A B},
    // with members DATA_1.A and DATA_1.B. The number was spliced into the name
    // with its sheet path still on it, which gave "DATA_1A{A B}" and DATA_1A.A.
    const file = parseSheet(
      sheetSymbol("s1", [50, 10], [{ id: "p1", name: "DATA{A B}", shape: "bidirectional", at: [50, 15] }]) +
        line("bus", "b1", [40, 15], [50, 15]) +
        sheetSymbol("s2", [50, 40], [{ id: "p2", name: "DATA{A B}", shape: "bidirectional", at: [50, 45] }]) +
        line("bus", "b2", [40, 45], [50, 45]),
    );

    const graph = buildConnectionGraph(new Map([["t.kicad_sch", file]]), [ROOT]);
    const buses = graph.driven.map((sg) => sg.driverConnection!).filter((connection) => connection.isBus());

    expect(buses.map((bus) => bus.name()).sort()).toEqual(["/DATA_1{A B}", "/DATA{A B}"]);
    const numbered = buses.find((bus) => bus.name() === "/DATA_1{A B}")!;
    expect(numbered.members.map((member) => member.name())).toEqual(["/DATA_1.A", "/DATA_1.B"]);
  });

  it("gives a group with no name of its own one, so that two of them are not shorted together", () => {
    const file = parseSheet(
      sheetSymbol("s1", [50, 10], [{ id: "p1", name: "{A B}", shape: "bidirectional", at: [50, 15] }]) +
        line("bus", "b1", [40, 15], [50, 15]) +
        sheetSymbol("s2", [50, 40], [{ id: "p2", name: "{A B}", shape: "bidirectional", at: [50, 45] }]) +
        line("bus", "b2", [40, 45], [50, 45]),
    );

    const graph = buildConnectionGraph(new Map([["t.kicad_sch", file]]), [ROOT]);
    const names = graph.driven.map((sg) => sg.driverConnection!).filter((connection) => connection.isBus()).map((bus) => bus.name());

    expect(names.sort()).toEqual(["/BUS_1{A B}", "/{A B}"]);
  });
});
