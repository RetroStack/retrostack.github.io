/**
 * Content bounds frame fit-to-content and export. The canvas used to compute
 * them from the device body alone - top-left at position.y although devices
 * are drawn centred on it, no pins, no transforms, no wires, no junctions,
 * text guessed at 100 wide - so an exported schematic could cut off pins,
 * rotated devices and wire corners.
 */

import { computeContentBounds, exportViewBox } from "@/tools/logic/lib/content-bounds";
import { getDeviceBounds } from "@/tools/logic/lib/transform-utils";
import { getDeviceBoundsWithPins } from "@/tools/logic/lib/wire-utils";
import type { Decoration, PinConfiguration } from "@/tools/logic/lib/types";

/** A 60x40 body with a pin sticking out 20 to the left and one 20 to the right. */
const layout = {
  width: 60,
  height: 40,
  pins: {
    IN: { x: -20, y: 0, direction: "input", orientation: "left" },
    OUT: { x: 80, y: 0, direction: "output", orientation: "right" },
  } as unknown as PinConfiguration,
};

const empty = { wires: [], junctions: [], junctionRadius: 4, decorations: [] as Decoration[] };

describe("getDeviceBounds", () => {
  it("boxes the body around its vertical centre and includes the pin ends", () => {
    expect(getDeviceBounds({ x: 100, y: 100 }, layout)).toEqual({ minX: 80, minY: 80, maxX: 180, maxY: 120 });
  });

  it("matches the classic untransformed bounds exactly", () => {
    const position = { x: 37, y: -12 };
    expect(getDeviceBounds(position, layout)).toEqual(getDeviceBoundsWithPins(position, layout.width, layout.height, layout.pins));
  });

  it("swaps the body and moves the pins for a rotated device", () => {
    const rotated = getDeviceBounds({ x: 100, y: 100 }, layout, { rotation: 90, flipH: false, flipV: false });
    // The body is now 40 wide and 60 tall; the pins stick out above and below.
    expect(rotated.maxX - rotated.minX).toBe(40);
    expect(rotated.maxY - rotated.minY).toBe(100);
  });
});

describe("computeContentBounds", () => {
  it("is null for an empty schematic", () => {
    expect(computeContentBounds({ devices: [], ...empty })).toBeNull();
  });

  it("wraps devices with their pins", () => {
    const bounds = computeContentBounds({ devices: [{ position: { x: 100, y: 100 }, layout }], ...empty });
    expect(bounds).toEqual({ minX: 80, minY: 80, maxX: 180, maxY: 120 });
  });

  it("includes every wire corner and the junction dots", () => {
    const bounds = computeContentBounds({
      devices: [],
      wires: [{ points: [{ x: 0, y: 0 }, { x: 0, y: 300 }, { x: 50, y: 300 }] }],
      junctions: [{ position: { x: -10, y: 10 } }],
      junctionRadius: 4,
      decorations: [],
    });
    expect(bounds).toEqual({ minX: -14, minY: 0, maxX: 50, maxY: 300 });
  });

  it("includes decorations through the geometry registry", () => {
    const style = { strokeColor: "#fff", strokeWidth: 1, opacity: 1 };
    const bounds = computeContentBounds({
      devices: [],
      wires: [],
      junctions: [],
      junctionRadius: 4,
      decorations: [
        { id: "R1", type: "circle", style, center: { x: 500, y: 500 }, radius: 25 },
        { id: "R2", type: "text", style, position: { x: 0, y: 20 }, text: "Hi", fontSize: 10, fontFamily: "sans-serif" },
      ],
    });
    expect(bounds).toEqual({ minX: 0, minY: 10, maxX: 525, maxY: 525 });
  });
});

describe("exportViewBox", () => {
  it("pads the bounds on every side at scale 1", () => {
    expect(exportViewBox({ minX: 10, minY: 20, maxX: 110, maxY: 70 }, 20)).toEqual({ x: -10, y: 0, width: 140, height: 90 });
  });
});
