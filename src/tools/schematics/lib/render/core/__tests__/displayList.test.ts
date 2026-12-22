/** @jest-environment node */
import { DisplayListBuilder, MAX_NESTING_WORK, tracePath, type DisplayBatch } from "@/tools/schematics/lib/render/core/displayList";

const WIRE = { layer: "wire", role: "wire" };

describe("DisplayListBuilder", () => {
  it("batches shapes by layer, role, net, paint mode and width", () => {
    const builder = new DisplayListBuilder();
    builder.stroke({ ...WIRE, net: 1 }, 0.1524, { kind: "polyline", points: [[0, 0], [10, 0]] });
    builder.stroke({ ...WIRE, net: 1 }, 0.1524, { kind: "polyline", points: [[10, 0], [10, 5]] });
    builder.stroke({ ...WIRE, net: 2 }, 0.1524, { kind: "polyline", points: [[0, 5], [5, 5]] });
    builder.stroke({ ...WIRE, net: 1 }, 0.3048, { kind: "polyline", points: [[0, 9], [5, 9]] });
    builder.fill({ layer: "junction", role: "junction", net: 1 }, { kind: "circle", center: [10, 0], radius: 0.4572 });
    const list = builder.build();
    const wires = list.layers.get("wire")!;
    expect(wires.map((b) => [b.net, b.width, b.shapes.length])).toEqual([
      [1, 0.1524, 2],
      [2, 0.1524, 1],
      [1, 0.3048, 1],
    ]);
    expect(list.layers.get("junction")![0]!.mode).toBe("fill");
  });

  it("keeps batches apart when one style object is reused with other widths or modes", () => {
    const builder = new DisplayListBuilder();
    const style = { ...WIRE, net: 1 };
    builder.stroke(style, 0.1, { kind: "polyline", points: [[0, 0], [1, 0]] });
    builder.stroke(style, 0.2, { kind: "polyline", points: [[0, 1], [1, 1]] });
    builder.fill(style, { kind: "circle", center: [0, 2], radius: 1 });
    builder.stroke(style, 0.1, { kind: "polyline", points: [[0, 3], [1, 3]] });
    const batches = builder.build().layers.get("wire")!;
    expect(batches.map((b) => [b.mode, b.width, b.shapes.length])).toEqual([
      ["stroke", 0.1, 2],
      ["stroke", 0.2, 1],
      ["fill", 0, 1],
    ]);
    expect(batches[0]!.bounds).toEqual({ minX: -0.05, minY: -0.05, maxX: 1.05, maxY: 3.05 });
  });

  it("gives items without a net net -1 and keeps zoom thresholds apart", () => {
    const builder = new DisplayListBuilder();
    builder.stroke({ layer: "text", role: "notes" }, 0.15, { kind: "polyline", points: [[0, 0], [1, 1]] });
    builder.stroke({ layer: "text", role: "notes", minScale: 3 }, 0.15, { kind: "polyline", points: [[0, 0], [1, 1]] });
    const batches = builder.build().layers.get("text")!;
    expect(batches.map((b) => [b.net, b.minScale])).toEqual([
      [-1, 0],
      [-1, 3],
    ]);
  });

  it("includes half the stroke width in batch and list bounds", () => {
    const builder = new DisplayListBuilder();
    builder.stroke(WIRE, 1, { kind: "polyline", points: [[0, 0], [10, 0]] });
    builder.fill({ layer: "pad", role: "pad" }, { kind: "circle", center: [20, 0], radius: 2 });
    const list = builder.build();
    expect(list.layers.get("wire")![0]!.bounds).toEqual({ minX: -0.5, minY: -0.5, maxX: 10.5, maxY: 0.5 });
    expect(list.bounds).toEqual({ minX: -0.5, minY: -2, maxX: 22, maxY: 2 });
  });

  it("ignores shapes without points", () => {
    const builder = new DisplayListBuilder();
    builder.stroke(WIRE, 1, { kind: "polyline", points: [] });
    expect(builder.build().layers.size).toBe(0);
  });
});

describe("DisplayListBuilder tiles", () => {
  // A new style object per call: each dot starts a run of its own.
  const dot = (builder: DisplayListBuilder, x: number) => builder.fill({ layer: "F.Cu", role: "F.Cu", net: 1 }, { kind: "circle", center: [x, 1], radius: 0.5 });

  it("splits a batch by the tile each run of shapes starts in, and keeps every shape in the whole batch", () => {
    const builder = new DisplayListBuilder(10);
    for (const x of [1, 3, 25, -4]) dot(builder, x);
    const [batch] = builder.build().layers.get("F.Cu")!;
    expect(batch!.shapes).toHaveLength(4);
    expect(batch!.tiles!.map((tile) => [tile.shapes.length, tile.bounds.minX, tile.bounds.maxX])).toEqual([
      [2, 0.5, 3.5],
      [1, 24.5, 25.5],
      [1, -4.5, -3.5],
    ]);
    expect(batch!.tiles!.every((tile) => tile.layer === "F.Cu" && tile.net === 1 && tile.mode === "fill" && tile.tiles === undefined)).toBe(true);
  });

  it("keeps a run of shapes sharing one style object in one tile, as the strokes of one text", () => {
    const builder = new DisplayListBuilder(10);
    const text = { layer: "F.SilkS", role: "F.SilkS" };
    builder.stroke(text, 0.15, { kind: "polyline", points: [[8, 1], [9, 1]] });
    builder.stroke(text, 0.15, { kind: "polyline", points: [[11, 1], [12, 1]] });
    expect(builder.build().layers.get("F.SilkS")![0]!.tiles).toBeUndefined();
  });

  it("leaves a batch within one tile, or built without tiles, whole", () => {
    const tiled = new DisplayListBuilder(10);
    for (const x of [1, 3]) dot(tiled, x);
    expect(tiled.build().layers.get("F.Cu")![0]!.tiles).toBeUndefined();
    const plain = new DisplayListBuilder();
    for (const x of [1, 25]) dot(plain, x);
    const [batch] = plain.build().layers.get("F.Cu")!;
    expect(batch!.shapes).toHaveLength(2);
    expect(batch!.tiles).toBeUndefined();
  });
});

describe("tracePath", () => {
  const record = (batch: Pick<DisplayBatch, "shapes">) => {
    const calls: string[] = [];
    tracePath(batch as DisplayBatch, {
      moveTo: (x, y) => calls.push(`M${x},${y}`),
      lineTo: (x, y) => calls.push(`L${x},${y}`),
      arc: (x, y, r) => calls.push(`A${x},${y},${r}`),
      closePath: () => calls.push("Z"),
    });
    return calls;
  };

  it("traces open and closed polylines, polygon rings and circles as separate subpaths", () => {
    expect(
      record({
        shapes: [
          { kind: "polyline", points: [[0, 0], [1, 0], [1, 1]] },
          { kind: "polyline", points: [[5, 5], [6, 5], [6, 6]], closed: true },
          { kind: "polygon", rings: [[[0, 0], [4, 0], [4, 4]], [[1, 1], [2, 1], [2, 2]]] },
          { kind: "circle", center: [3, 3], radius: 1 },
        ],
      }),
    ).toEqual(["M0,0", "L1,0", "L1,1", "M5,5", "L6,5", "L6,6", "Z", "M0,0", "L4,0", "L4,4", "Z", "M1,1", "L2,1", "L2,2", "Z", "M4,3", "A3,3,1"]);
  });

  it("turns a single point into a zero-length stroke so it draws as a dot", () => {
    expect(record({ shapes: [{ kind: "polyline", points: [[2, 3]] }] })).toEqual(["M2,3", "L2,3"]);
  });
});

/*
 * Every shape of a fill batch goes into one path, and the path was filled
 * with the even-odd rule, by which a point under two shapes is under none.
 * All the body fills of a sheet's symbols are one batch: an OR gate's body
 * is two pies that overlap, and it was drawn with holes where they do. A
 * custom pad's anchor and its primitives cancelled the same way.
 *
 * The path is filled with the non-zero rule now, and a ring winds by how
 * deep it is nested in its own polygon: an outer ring one way, a hole the
 * other. Held here by counting the windings of the traced path at a point.
 */
describe("what a fill batch covers", () => {
  type Ring = Array<[number, number]>;
  /** The subpaths a batch traces, a circle as a ring of 48 points in the direction the arc runs. */
  const traced = (shapes: DisplayBatch["shapes"]): Ring[] => {
    const rings: Ring[] = [];
    tracePath({ shapes, mode: "fill" } as DisplayBatch, {
      moveTo: (x, y) => rings.push([[x, y]]),
      lineTo: (x, y) => rings[rings.length - 1]!.push([x, y]),
      arc: (x, y, r, from, to) => {
        const ring = rings[rings.length - 1]!;
        for (let i = 1; i < 48; i++) ring.push([x + r * Math.cos(from + ((to - from) * i) / 48), y + r * Math.sin(from + ((to - from) * i) / 48)]);
      },
      closePath: () => {},
    });
    return rings;
  };
  /** The winding number of the traced path about a point: non-zero is filled. */
  const windings = (rings: Ring[], [px, py]: [number, number]) => {
    let count = 0;
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const [x1, y1] = ring[i]!;
        const [x2, y2] = ring[(i + 1) % ring.length]!;
        if (y1 <= py === y2 <= py) continue;
        const side = (x2 - x1) * (py - y1) - (px - x1) * (y2 - y1);
        if (y2 > py && side > 0) count += 1;
        else if (y2 <= py && side < 0) count -= 1;
      }
    }
    return count;
  };
  const filled = (shapes: DisplayBatch["shapes"], point: [number, number]) => windings(traced(shapes), point) !== 0;
  const square = (x: number, y: number, size: number): Ring => [[x, y], [x + size, y], [x + size, y + size], [x, y + size]];
  const reversed = (ring: Ring): Ring => [...ring].reverse();

  it("is everything under any of its shapes, whichever way each was drawn", () => {
    // Two squares that overlap between 4 and 6, drawn in opposite directions.
    for (const second of [square(4, 0, 6), reversed(square(4, 0, 6))]) {
      const shapes: DisplayBatch["shapes"] = [{ kind: "polygon", rings: [square(0, 0, 6)] }, { kind: "polygon", rings: [second] }];

      expect(filled(shapes, [2, 3])).toBe(true);
      expect(filled(shapes, [5, 3])).toBe(true);
      expect(filled(shapes, [8, 3])).toBe(true);
      expect(filled(shapes, [12, 3])).toBe(false);
    }
  });

  it("is everything under a circle and a polygon that overlap", () => {
    for (const ring of [square(0, 0, 6), reversed(square(0, 0, 6))]) {
      const shapes: DisplayBatch["shapes"] = [{ kind: "circle", center: [6, 3], radius: 2 }, { kind: "polygon", rings: [ring] }];

      expect(filled(shapes, [5, 3])).toBe(true);
      expect(filled(shapes, [7.5, 3])).toBe(true);
      expect(filled(shapes, [1, 1])).toBe(true);
    }
  });

  it("leaves a polygon's hole open, and fills an island inside the hole", () => {
    // However the rings are wound in the file: all the same way, or alternating.
    for (const turn of [(ring: Ring) => ring, reversed]) {
      const shapes: DisplayBatch["shapes"] = [{ kind: "polygon", rings: [square(0, 0, 20), turn(square(4, 4, 12)), square(8, 8, 4)] }];

      expect(filled(shapes, [2, 2])).toBe(true);
      expect(filled(shapes, [6, 6])).toBe(false);
      expect(filled(shapes, [10, 10])).toBe(true);
    }
  });

  it("keeps the counters of letters: several outlines and their holes in one polygon", () => {
    // An "o" beside an "i": two outer rings, one hole.
    const shapes: DisplayBatch["shapes"] = [{ kind: "polygon", rings: [square(0, 0, 10), square(3, 3, 4), square(12, 0, 2)] }];

    expect(filled(shapes, [1, 1])).toBe(true);
    expect(filled(shapes, [5, 5])).toBe(false);
    expect(filled(shapes, [13, 1])).toBe(true);
  });

  it("fills the body of an OR gate: two pies that overlap, in one batch with a holed shape", () => {
    // The two arcs of a 74LS32's body, each filled from its centre.
    const pie = (centre: [number, number], from: number, to: number): Ring => [centre, ...Array.from({ length: 13 }, (_, i): [number, number] => [centre[0] + 8 * Math.cos(from + ((to - from) * i) / 12), centre[1] + 8 * Math.sin(from + ((to - from) * i) / 12)])];
    const upper = pie([0, 4], -Math.PI / 2, 0);
    const lower = pie([0, -4], Math.PI / 2, 0);
    const shapes: DisplayBatch["shapes"] = [
      { kind: "polygon", rings: [upper] },
      { kind: "polygon", rings: [lower] },
      { kind: "polygon", rings: [square(20, 0, 10), square(23, 3, 4)] },
    ];

    // Under both pies, under one, and in the other shape's hole.
    expect(filled(shapes, [2, 0])).toBe(true);
    expect(filled(shapes, [1, -3])).toBe(true);
    expect(filled(shapes, [25, 5])).toBe(false);
  });

  it("does not test every ring of a huge shape against all the others, and traces it as the file winds it", () => {
    // Nesting is found by testing each ring against every other's edges: 4,000 rings of 4 points are 64 million tests.
    // A file can hold a shape of any size, so past MAX_NESTING_WORK the rings go out as they came.
    const outer = reversed(square(0, 0, 1000));
    const rings = [outer, ...Array.from({ length: 3999 }, (_, i) => square(1 + (i % 100) * 9, 1 + Math.floor(i / 100) * 9, 4))];
    expect(rings.length * rings.reduce((sum, ring) => sum + ring.length, 0)).toBeGreaterThan(MAX_NESTING_WORK);

    const out = traced([{ kind: "polygon", rings }]);

    expect(out).toEqual(rings);
    // The same outline with one hole is small enough to be wound: the outline is turned, the hole kept against it.
    expect(traced([{ kind: "polygon", rings: [outer, square(1, 1, 4)] }])).toEqual([reversed(outer), reversed(square(1, 1, 4))]);
  });

  it("leaves a stroke batch's rings as they were given", () => {
    const ring = reversed(square(0, 0, 4));
    const calls: string[] = [];
    tracePath({ shapes: [{ kind: "polyline", points: ring, closed: true }], mode: "stroke" } as DisplayBatch, {
      moveTo: (x, y) => calls.push(`M${x},${y}`),
      lineTo: (x, y) => calls.push(`L${x},${y}`),
      arc: () => {},
      closePath: () => calls.push("Z"),
    });

    expect(calls).toEqual(["M0,4", "L4,4", "L4,0", "L0,0", "Z"]);
  });
});
