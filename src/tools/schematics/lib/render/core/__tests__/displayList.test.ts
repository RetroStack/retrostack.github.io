/** @jest-environment node */
import { DisplayListBuilder, tracePath, type DisplayBatch } from "@/tools/schematics/lib/render/core/displayList";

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
