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
});
