/** @jest-environment node */
import { HitIndex, hitTolerance, type HitItem } from "@/tools/schematics/lib/render/core/hitIndex";

type Tag = string;

const wire = (data: Tag, y: number): HitItem<Tag> => ({
  shape: { kind: "polyline", points: [[0, y], [10, y]], width: 0.1524 },
  priority: 5,
  data,
});

describe("hitTolerance", () => {
  it("is five screen pixels, but never less than the floor", () => {
    expect(hitTolerance(4)).toBe(1.25);
    expect(hitTolerance(100, 0.635)).toBe(0.635);
  });
});

describe("HitIndex.pick", () => {
  // Fit-to-page zoom of an A4 sheet in a ~900 px pane.
  const FIT_SCALE = 3.2;

  it("selects a 6-mil wire clicked 3 px beside it at fit zoom, but not 6 px away", () => {
    const index = new HitIndex([wire("wire", 0)]);
    const tolerance = hitTolerance(FIT_SCALE);
    expect(index.pick([5, 3 / FIT_SCALE], tolerance)?.data).toBe("wire");
    expect(index.pick([5, 6 / FIT_SCALE], tolerance)).toBeUndefined();
  });

  it("prefers a pin over a closer wire when neither is under the cursor", () => {
    const pin: HitItem<Tag> = { shape: { kind: "polyline", points: [[10, 0], [12.54, 0]], width: 0.1524 }, priority: 0, data: "pin" };
    const index = new HitIndex([wire("wire", 0), pin]);
    expect(index.pick([9.8, 0.3], 1)?.data).toBe("pin");
  });

  it("prefers the item under the cursor to a nearby one of better priority", () => {
    const via: HitItem<Tag> = { shape: { kind: "circle", center: [0, 0], radius: 0.4 }, priority: 2, data: "via" };
    const pad: HitItem<Tag> = { shape: { kind: "box", bounds: { minX: 0.6, minY: -0.5, maxX: 1.6, maxY: 0.5 } }, priority: 1, data: "pad" };
    const index = new HitIndex([pad, via]);
    expect(index.pick([0.2, 0], 1)?.data).toBe("via");
    expect(index.pick([0.5, 0], 1)?.data).toBe("pad");
  });

  it("falls back to areas such as zones only when nothing else is near", () => {
    const zone: HitItem<Tag> = {
      shape: { kind: "polygon", rings: [[[-5, -5], [15, -5], [15, 15], [-5, 15]]] },
      priority: 9,
      area: true,
      data: "zone",
    };
    const index = new HitIndex([zone, wire("track", 0)]);
    expect(index.pick([5, 0.5], 1)?.data).toBe("track");
    expect(index.pick([5, 8], 1)?.data).toBe("zone");
  });

  it("treats inner polygon rings as holes", () => {
    const zone: HitItem<Tag> = {
      shape: {
        kind: "polygon",
        rings: [
          [[0, 0], [10, 0], [10, 10], [0, 10]],
          [[4, 4], [6, 4], [6, 6], [4, 6]],
        ],
      },
      priority: 9,
      data: "zone",
    };
    const index = new HitIndex([zone]);
    expect(index.pick([2, 2], 0.1)?.data).toBe("zone");
    expect(index.pick([5, 5], 0.1)).toBeUndefined();
    expect(index.pick([5, 5], 1.5)?.data).toBe("zone");
  });

  it("skips items that cannot be picked, falling back to the next best", () => {
    const index = new HitIndex([wire("hidden", 0), wire("shown", 1)]);
    expect(index.pick([5, 0.2], 1, (tag) => tag !== "hidden")?.data).toBe("shown");
  });

  it("picks the closer of two equal candidates and handles empty indexes", () => {
    const index = new HitIndex([wire("far", 1), wire("near", 0)]);
    expect(index.pick([5, 0.4], 1)?.data).toBe("near");
    expect(new HitIndex<Tag>([]).pick([0, 0], 1)).toBeUndefined();
  });
});

describe("HitIndex.locate", () => {
  it("finds an item's drawn extent by its data, stroke width included", () => {
    const index = new HitIndex([wire("a", 0), wire("b", 2)]);
    const bounds = index.locate((tag) => tag === "b")!;
    expect([bounds.minX, bounds.maxX, bounds.minY, bounds.maxY]).toEqual([-0.0762, 10.0762, 2 - 0.0762, 2 + 0.0762]);
    expect(index.locate((tag) => tag === "c")).toBeUndefined();
  });
});
