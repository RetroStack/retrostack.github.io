/** @jest-environment node */
import type { Board, Zone } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import { createBoardPaintContext } from "@/tools/schematics/lib/render/board/boardPaintContext";
import { displayNetName, paintTracks, paintVias, zoneHatchLines } from "@/tools/schematics/lib/render/board/paintCopper";
import { emptyBoard } from "@/tools/schematics/lib/render/board/__tests__/emptyBoard";

const COPPER = ["F.Cu", "In1.Cu", "In2.Cu", "B.Cu"];

const board = (overrides: Partial<Board>) =>
  emptyBoard({ layers: COPPER.map((name, id) => ({ id, name, type: "signal" })), nets: [{ name: "" }, { name: "/CPU/~{RD}" }, { name: "GND" }], ...overrides });

const square = (style: Zone["hatch"]["style"], layer = "F.Cu"): Zone => ({
  net: 2,
  netName: "GND",
  layers: [layer],
  hatch: { style, pitch: 0.5 },
  keepout: false,
  outline: [
    [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ],
  ],
  fills: [],
});

describe("zoneHatchLines", () => {
  it("draws one-pitch stubs from the outline for the edge style, whole chords only near corners", () => {
    const lines = zoneHatchLines(square("edge"));
    const spans = lines.map(([a, b]) => Math.abs(b[0] - a[0]));
    expect(spans.filter((dx) => Math.abs(dx - 0.5) < 1e-9).length).toBeGreaterThan(20);
    expect(Math.max(...spans)).toBeLessThan(1);
    const onOutline = ([x, y]: [number, number]) => [x, y].some((v) => Math.abs(v) < 1e-9 || Math.abs(v - 10) < 1e-9);
    for (const [a] of lines) expect(onOutline(a)).toBe(true);
  });

  it("crosses the whole zone at twice the pitch for the full style", () => {
    const edge = zoneHatchLines(square("edge"));
    const full = zoneHatchLines(square("full"));
    expect(full.length).toBeLessThan(edge.length);
    expect(Math.max(...full.map(([a, b]) => Math.abs(b[0] - a[0])))).toBeGreaterThan(5);
  });

  it("slopes down on copper and up on other layers, and draws nothing for no hatch", () => {
    const slope = ([a, b]: [number, number][]) => (b![1] - a![1]) / (b![0] - a![0]);
    expect(slope(zoneHatchLines(square("full"))[0]!)).toBeCloseTo(-0.707106, 5);
    expect(slope(zoneHatchLines(square("full", "F.SilkS"))[0]!)).toBeCloseTo(0.707106, 5);
    expect(zoneHatchLines(square("none"))).toEqual([]);
  });
});

describe("a hatch pitch finer than any board has", () => {
  const large = (pitch: number): Zone => ({ ...square("edge"), hatch: { style: "edge", pitch }, outline: [[[0, 0], [100, 0], [100, 100], [0, 100]]] });

  it("is drawn at ten thousand lines across the zone, not at its own count", () => {
    // A thousandth of a millimetre across 100 mm was 170,000 lines, and 341,000 pieces to draw.
    const lines = zoneHatchLines(large(0.001));

    expect(lines.length).toBeGreaterThan(1_000);
    expect(lines.length).toBeLessThanOrEqual(2 * 10_000);
  });

  it("still ends when the pitch is too small to move a coordinate at all", () => {
    // Added to 100, 1e-20 is 100: the line never advanced.
    expect(zoneHatchLines(large(1e-20)).length).toBeLessThanOrEqual(2 * 10_000);
  });

  it("is drawn coarser across an outline of many edges, which every line is tested against", () => {
    // A comb of 200 teeth, 10 mm wide: 1,700 lines at this pitch, each crossing 400 edges.
    const comb: [number, number][] = [];
    for (let tooth = 0; tooth < 200; tooth++) comb.push([tooth * 0.05, 0], [tooth * 0.05 + 0.025, 10]);
    const zone: Zone = { ...square("full"), hatch: { style: "full", pitch: 0.005 }, outline: [[...comb, [10, 10.5], [0, 10.5]]] };

    // Every piece lies on its line y = a - 0.707106 x: count the lines by their a. Half a million tests over 402 edges are 1,243 of them.
    const drawn = new Set(zoneHatchLines(zone).map(([from]) => Math.round((from[1] + 0.707106 * from[0]) * 1e6)));
    expect(drawn.size).toBeGreaterThan(1_000);
    expect(drawn.size).toBeLessThanOrEqual(Math.floor(500_000 / 402) + 1);
  });

  it("still ends when the zone is so far from the origin that a pitch does not move a line", () => {
    // At 1e18 the next representable number is 128 away: a line a pitch further on is the same line.
    const far = 1e18;
    const zone: Zone = { ...square("edge"), outline: [[[far, far], [far + 1024, far], [far + 1024, far + 1024], [far, far + 1024]]] };

    expect(zoneHatchLines(zone).length).toBeLessThanOrEqual(2 * 10_000);
  });

  it("is drawn at its own pitch when that is a pitch a board has", () => {
    // Half a millimetre over a 10 mm square, as before: a line every pitch along 24 mm of diagonal span.
    expect(zoneHatchLines(square("edge")).length).toBe(zoneHatchLines({ ...square("edge"), hatch: { style: "edge", pitch: 0.5 } }).length);
    expect(zoneHatchLines(large(0.5)).length).toBeGreaterThan(600);
  });
});

describe("displayNetName", () => {
  it("drops the sheet path and unescapes the name", () => {
    expect(displayNetName("/CPU/~{RD}")).toBe("~{RD}");
    expect(displayNetName("/Bus/A{slash}B")).toBe("A/B");
    expect(displayNetName("GND")).toBe("GND");
  });
});

describe("paintVias", () => {
  it("draws half-and-half holes in the layer colours for blind vias and labels the layer pair", () => {
    const ctx = createBoardPaintContext(board({ vias: [{ at: [5, 5], size: 1, drill: 0.5, layers: ["F.Cu", "In2.Cu"], viaType: "blind", net: 2 }] }), COPPER, "front");
    paintVias(ctx);
    const list = ctx.builder.build();
    expect(list.layers.get("via_holes")!.map((b) => b.role).sort()).toEqual(["F.Cu", "In2.Cu"]);
    expect([...list.layers.keys()].filter((l) => l.startsWith("via:"))).toEqual(["via:F.Cu", "via:In1.Cu", "via:In2.Cu"]);
    expect(list.layers.get("via_netnames")!.length).toBeGreaterThan(0);
  });

  it("keeps only connected layers of vias that remove unused layers", () => {
    const b = board({
      vias: [{ at: [5, 5], size: 1, drill: 0.5, layers: ["F.Cu", "B.Cu"], viaType: "through", net: 2, unusedLayers: { keepEndLayers: false, zoneLayers: ["In1.Cu"] } }],
      tracks: [{ kind: "segment", start: [5, 5], end: [9, 5], width: 0.25, layer: "B.Cu", net: 2 }],
    });
    const ctx = createBoardPaintContext(b, COPPER, "front");
    paintVias(ctx);
    expect([...ctx.builder.build().layers.keys()].filter((l) => l.startsWith("via:")).sort()).toEqual(["via:B.Cu", "via:In1.Cu"]);
  });
});

describe("paintTracks", () => {
  it("names only tracks long enough to hold the name, readable along the track", () => {
    const ctx = createBoardPaintContext(
      board({
        tracks: [
          { kind: "segment", start: [0, 0], end: [10, 10], width: 0.5, layer: "F.Cu", net: 1 },
          { kind: "segment", start: [0, 20], end: [1.2, 20], width: 0.5, layer: "F.Cu", net: 2 },
        ],
      }),
      COPPER,
      "front",
    );
    paintTracks(ctx);
    const names = ctx.builder.build().layers.get("netname:F.Cu")!;
    expect(names.map((b) => b.net)).toEqual([1]);
    expect(names[0]!.minScale).toBeCloseTo((4 * 96) / 25.4 / 0.5, 6);
  });

  it("repeats a name along a track a bounded number of times, however thin the track", () => {
    // The repeat distance follows the width: a track a thousandth of a millimetre wide and 100 mm long was 1,512 names.
    const ctx = createBoardPaintContext(board({ tracks: [{ kind: "segment", start: [0, 0], end: [100, 0], width: 0.001, layer: "F.Cu", net: 2 }] }), COPPER, "front");
    paintTracks(ctx);
    const letters = ctx.builder.build().layers.get("netname:F.Cu")![0]!.shapes.length;

    // "GND" is three letters a name.
    expect(letters).toBe(3 * 256);
  });

  it("repeats it as often as before on a track a board has", () => {
    const ctx = createBoardPaintContext(board({ tracks: [{ kind: "segment", start: [0, 0], end: [300, 0], width: 0.25, layer: "F.Cu", net: 2 }] }), COPPER, "front");
    paintTracks(ctx);

    // A name every 16.5 mm of a 300 mm track.
    expect(ctx.builder.build().layers.get("netname:F.Cu")![0]!.shapes.length).toBe(3 * 18);
  });
});
