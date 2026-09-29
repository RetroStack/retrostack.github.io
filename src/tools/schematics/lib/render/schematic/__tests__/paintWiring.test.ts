/** @jest-environment node */
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import { HitIndex } from "@/tools/schematics/lib/render/core/hitIndex";
import { paintWiring } from "@/tools/schematics/lib/render/schematic/paintWiring";
import { createSchPaintContext, type SchPaintOptions } from "@/tools/schematics/lib/render/schematic/schPaintContext";
import { schematicStyle } from "@/tools/schematics/lib/render/schematic/schematicStyle";

const sheet = (items: string) => parseSchematic(`(kicad_sch (version 20231120) (generator "eeschema") (paper "A4") ${items})`, "t.kicad_sch");

function paint(items: string, options?: SchPaintOptions) {
  const ctx = createSchPaintContext(schematicStyle(), options);
  paintWiring(ctx, sheet(items));
  return { ctx, list: ctx.builder.build() };
}

describe("paintWiring", () => {
  it("draws wires and buses with net class widths and theme colours, keyed by net", () => {
    const { list } = paint(
      `(wire (pts (xy 0 0) (xy 10 0)) (stroke (width 0) (type default)) (uuid "w1"))
       (bus (pts (xy 0 5) (xy 10 5)) (stroke (width 0) (type default)) (uuid "b1"))`,
      { netOf: (key) => (key === "w:w1" ? 7 : -1) },
    );
    expect(list.layers.get("wire")!.map((b) => [b.role, b.width, b.net])).toEqual([["wire", 0.1524, 7]]);
    expect(list.layers.get("bus")!.map((b) => [b.role, b.width, b.net])).toEqual([["bus", 0.3048, -1]]);
  });

  it("honours explicit wire width, colour and dash style", () => {
    const { list } = paint(`(wire (pts (xy 0 0) (xy 10 0)) (stroke (width 0.5) (type dash) (color 255 0 0 1)) (uuid "w1"))`);
    const [wire] = list.layers.get("wire")!;
    expect(wire!.role).toBe("rgba:255,0,0,1");
    expect(wire!.width).toBe(0.5);
    // 11 w dashes with 4 w gaps: pieces start at 0 and 7.5 on a 10 mm wire.
    expect(wire!.shapes.map((s) => (s.kind === "polyline" ? s.points.map((p) => p[0]) : []))).toEqual([
      [0, 5.5],
      [7.5, 10],
    ]);
  });

  it("draws bus entries as wires from their position by their size", () => {
    const { list } = paint(`(bus_entry (at 10 10) (size 2.54 -2.54) (stroke (width 0) (type default)) (uuid "e1"))`);
    const [entry] = list.layers.get("wire")!;
    expect(entry!.shapes).toEqual([{ kind: "polyline", points: [[10, 10], [12.54, 7.46]], closed: false }]);
  });

  it("sizes junctions like KiCad and switches to the bus colour where a bus passes", () => {
    const { list } = paint(
      `(junction (at 1 1) (diameter 0) (color 0 0 0 0) (uuid "j1"))
       (junction (at 2 2) (diameter 0.1) (color 0 0 0 0) (uuid "j2"))
       (junction (at 3 3) (diameter 1.5) (color 0 0 0 0) (uuid "j3"))
       (bus (pts (xy 0 3.15) (xy 10 3.15)) (stroke (width 0) (type default)) (uuid "b1"))`,
    );
    const radii = (layer: string) => list.layers.get(layer)!.flatMap((b) => b.shapes.map((s) => (s.kind === "circle" ? s.radius : 0)));
    expect(radii("junction")[0]).toBeCloseTo(0.4572, 12);
    // Explicit diameters never go below 170 % of the wire width.
    expect(radii("junction")[1]).toBeCloseTo((0.1524 * 1.7) / 2, 12);
    expect(radii("bus_junction")).toEqual([0.75]);
  });

  it("draws no-connect crosses 48 mil wide with the default line width", () => {
    const { list, ctx } = paint(`(no_connect (at 5 5) (uuid "n1"))`);
    const [cross] = list.layers.get("no_connect")!;
    expect(cross!.width).toBe(0.1524);
    expect(cross!.shapes).toEqual([
      { kind: "polyline", points: [[4.3904, 4.3904], [5.6096, 5.6096]] },
      { kind: "polyline", points: [[4.3904, 5.6096], [5.6096, 4.3904]] },
    ]);
    expect(new HitIndex(ctx.hits).pick([5.5, 5], 0.01)?.data).toEqual({ kind: "noConnect", key: "nc:n1", net: -1 });
  });

  it("makes wires pickable a few pixels away and ranks junctions above wires", () => {
    const { ctx } = paint(
      `(wire (pts (xy 0 0) (xy 10 0)) (stroke (width 0) (type default)) (uuid "w1"))
       (junction (at 10 0) (diameter 0) (color 0 0 0 0) (uuid "j1"))`,
      { netOf: () => 3 },
    );
    const index = new HitIndex(ctx.hits);
    expect(index.pick([5, 1], 1.5)?.data).toEqual({ kind: "wire", key: "w:w1", net: 3 });
    expect(index.pick([9.8, 0.3], 1.5)?.data.kind).toBe("junction");
  });
});
