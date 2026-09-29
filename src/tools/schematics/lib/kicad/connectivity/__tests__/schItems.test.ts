/** @jest-environment node */
import { readFileSync } from "node:fs";
import path from "node:path";
import { junction, label, line, parseSheet, ROOT, sheetSymbol, stroke, symbol } from "@/tools/schematics/lib/kicad/connectivity/__tests__/schFixture";
import { connectItems, sheetItems } from "@/tools/schematics/lib/kicad/connectivity/schItems";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import { buildSheetHierarchy, type SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";

const isBusLabel = (text: string) => text.includes("[");
const parse = parseSheet;

/** Subgraphs as sorted item keys (split wires appear once). */
const groups = (items: string) => connectItems(sheetItems(parse(items), ROOT), isBusLabel).map((g) => [...new Set(g.map((i) => i.key))].sort());

describe("connectItems", () => {
  it("joins a T only where a junction splits the through wire", () => {
    const tee = line("wire", "wa", [0, 0], [20, 0]) + line("wire", "wb", [10, 0], [10, 10]);
    expect(groups(tee)).toEqual([["w:wa"], ["w:wb"]]);
    expect(groups(tee + junction("j1", [10, 0]))).toEqual([["j:j1", "w:wa", "w:wb"]]);
  });

  it("puts a label on the wire beneath it unless it already meets a pin there", () => {
    // R1 pin 1 lands on the wire's interior at (15, 0), where pins do not connect.
    const items = line("wire", "wa", [0, 0], [20, 0]) + label("la", "A", [5, 0]) + label("lb", "B", [15, 0]) + symbol("r1", "T:R", "R1", [15, 2.54]);
    expect(groups(items)).toEqual([["l:la", "w:wa"], ["l:lb", "p:r1/1"], ["p:r1/2"]]);
  });

  it("joins every line under a label that sits on two or more", () => {
    const cross = line("wire", "wa", [0, 0], [20, 0]) + line("wire", "wb", [10, -10], [10, 10]);
    expect(groups(cross)).toEqual([["w:wa"], ["w:wb"]]);
    expect(groups(cross + label("lx", "X", [10, 0]))).toEqual([["l:lx", "w:wa", "w:wb"]]);
  });

  it("attaches a sheet pin to the bus rather than the wire crossing under it", () => {
    const sheet = sheetSymbol("sh1", [30, -5], [{ id: "sp1", name: "P[0..1]", shape: "input", at: [30, 0] }]);
    expect(groups(line("wire", "wv", [30, -10], [30, 10]) + line("bus", "bh", [20, 0], [40, 0]) + sheet)).toEqual([["w:wv"], ["b:bh", "sp:sp1"]]);
  });

  it("links a bus entry to its wire but never to the bus or a bus label at the bus end", () => {
    const items =
      line("bus", "b1", [0, 0], [20, 0]) +
      `(bus_entry (at 10 0) (size 2.54 2.54) ${stroke} (uuid "e1"))` +
      line("wire", "w1", [5, 2.54], [20, 2.54]) +
      label("lbus", "D[0..1]", [10, 0]) +
      label("ld0", "D0", [20, 2.54]) +
      junction("jb", [5, 0]);
    // The entry's wire end splits the wire it lands on; the junction on the bus is a bus junction.
    expect(groups(items)).toEqual([["be:e1", "l:ld0", "w:w1"], ["b:b1", "j:jb", "l:lbus"]]);
    expect(sheetItems(parse(items), ROOT).find((i) => i.key === "j:jb")).toMatchObject({ kind: "junction", bus: true });
  });

  it("keeps no-connect pins apart and honours alternate pin functions", () => {
    const items =
      line("wire", "w2", [40, 0], [50, 0]) +
      symbol("u1", "T:X", "U1", [50, 2.54], { pins: `(pin "1" (uuid "u1p1")) (pin "2" (uuid "u1p2") (alternate "SDA"))` }) +
      symbol("r1", "T:R", "R1", [40, 2.54]);
    expect(groups(items)).toEqual([["p:r1/1", "w:w2"], ["p:u1/1"], ["p:u1/2"], ["p:r1/2"]]);
    const io = sheetItems(parse(items), ROOT).find((i) => i.key === "p:u1/2");
    expect(io?.kind === "pin" && [io.pin.type, io.pin.name, io.at]).toEqual(["open_collector", "SDA", [500000, 50800]]);
  });
});

describe("sheetItems", () => {
  it("places a reused sheet's pins for each instance's reference and unit", () => {
    const dir = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");
    const files = new Map<string, SchematicFile>(["mini.kicad_sch", "sub.kicad_sch"].map((f) => [f, parseSchematic(readFileSync(path.join(dir, f), "utf8"), f)]));
    const { instances } = buildSheetHierarchy(files, "mini.kicad_sch");
    const gatePins = (instance: SheetInstance) =>
      sheetItems(files.get("sub.kicad_sch")!, instance).flatMap((i) => (i.kind === "pin" && i.pin.lib.id === "mini:NAND" ? [{ at: i.at, pin: `${i.pin.reference}:${i.pin.libPin.number}` }] : []));
    const [chanA, chanB] = [gatePins(instances[1]!), gatePins(instances[2]!)];
    expect(chanA.map((p) => p.pin)).toEqual(["U1:4", "U1:5", "U1:6"]);
    expect(chanB.map((p) => p.pin)).toEqual(["U3:1", "U3:2", "U3:3"]);
    expect(chanA.map((p) => p.at)).toEqual(chanB.map((p) => p.at));
  });
});
