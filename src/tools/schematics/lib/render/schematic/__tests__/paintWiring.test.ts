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

/*
 * A net class has a colour, widths and a line style for the wires of its
 * nets. They were read from the project and never used: only the Default
 * class's widths were.
 */
describe("a net's class on its wires", () => {
  const WIRING = `(wire (pts (xy 0 0) (xy 10 0)) (stroke (width 0) (type default)) (uuid "w1"))
    (wire (pts (xy 0 2) (xy 10 2)) (stroke (width 0) (type default)) (uuid "w2"))
    (bus (pts (xy 0 5) (xy 10 5)) (stroke (width 0) (type default)) (uuid "b1"))
    (bus_entry (at 2 5) (size 2.54 -2.54) (stroke (width 0) (type default)) (uuid "e1"))
    (junction (at 5 0) (diameter 0) (color 0 0 0 0) (uuid "j1"))`;
  const nets: Record<string, number> = { "w:w1": 1, "j:j1": 1, "be:e1": 1, "b:b1": 1, "w:w2": 2 };
  const options = (style: NonNullable<ReturnType<NonNullable<SchPaintOptions["netClassOf"]>>>): SchPaintOptions => ({
    netOf: (key) => nets[key] ?? -1,
    netClassOf: (net) => (net === 1 ? style : undefined),
  });
  const drawn = (layer: string, list: ReturnType<typeof paint>["list"]) => (list.layers.get(layer) ?? []).map((batch) => [batch.role, batch.width, batch.net]);

  it("colours the net's wires, bus entries and junctions, and leaves another net's as they were", () => {
    const { list } = paint(WIRING, options({ color: [0, 132, 0, 1] }));

    expect(drawn("wire", list)).toEqual([
      ["rgba:0,132,0,1", 0.1524, 1],
      ["wire", 0.1524, 2],
    ]);
    expect(drawn("bus", list)).toEqual([["rgba:0,132,0,1", 0.3048, 1]]);
    expect(drawn("junction", list).map(([role]) => role)).toEqual(["rgba:0,132,0,1"]);
  });

  it("draws them at the class's widths and in its line style", () => {
    const solid = paint(WIRING, options({ wireWidth: 0.5, busWidth: 1 })).list;
    expect(drawn("wire", solid)).toEqual([
      ["wire", 0.5, 1],
      ["wire", 0.1524, 2],
    ]);
    expect(drawn("bus", solid)).toEqual([["bus", 1, 1]]);

    // Dashed: the one stroke of the class's wire becomes several, and the other net's stays whole.
    const dashed = paint(WIRING, options({ lineStyle: "dash" })).list;
    const pieces = (net: number) => dashed.layers.get("wire")!.filter((batch) => batch.net === net).flatMap((batch) => batch.shapes).length;
    expect(pieces(1)).toBeGreaterThan(2);
    expect(pieces(2)).toBe(1);
  });

  it("sizes a junction by the class's wire: no smaller than 1.7 times its width", () => {
    const radius = (list: ReturnType<typeof paint>["list"]) => {
      const [shape] = list.layers.get("junction")!.flatMap((batch) => batch.shapes);
      return shape!.kind === "circle" ? shape.radius : NaN;
    };

    expect(radius(paint(WIRING, options({ wireWidth: 2 })).list)).toBeCloseTo(1.7, 6);
    expect(radius(paint(WIRING, options({})).list)).toBeLessThan(1);
  });

  it("keeps what a wire says of itself: its own colour, width and style come before the class's", () => {
    const own = `(wire (pts (xy 0 0) (xy 10 0)) (stroke (width 0.25) (type solid) (color 255 0 0 1)) (uuid "w1"))`;
    const { list } = paint(own, options({ color: [0, 132, 0, 1], wireWidth: 0.5, lineStyle: "dash" }));

    expect(list.layers.get("wire")!.map((batch) => [batch.role, batch.width, batch.shapes.length])).toEqual([["rgba:255,0,0,1", 0.25, 1]]);
  });
});

