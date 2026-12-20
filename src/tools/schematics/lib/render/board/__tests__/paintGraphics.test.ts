/** @jest-environment node */
import type { BoardText, Dimension } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { createBoardPaintContext } from "@/tools/schematics/lib/render/board/boardPaintContext";
import { dimensionLines, paintBoardShape, paintBoardText, textDrawAngle } from "@/tools/schematics/lib/render/board/paintGraphics";
import { emptyBoard } from "@/tools/schematics/lib/render/board/__tests__/emptyBoard";

const text = (angle: number, keepUpright?: boolean): BoardText => ({
  kind: "reference",
  text: "R1",
  at: [0, 0],
  angle,
  layer: "F.SilkS",
  effects: { width: 1, height: 1, hJustify: "center", vJustify: "center" },
  keepUpright,
});

describe("textDrawAngle", () => {
  it("keeps upright footprint texts within (-90°, 90°]", () => {
    expect([180, 270, -90, 91, 90].map((a) => textDrawAngle(text(a, true)))).toEqual([0, 90, 90, -89, 90]);
  });

  it("only normalises other texts to [0°, 360°)", () => {
    expect([180, -90, 450].map((a) => textDrawAngle(text(a)))).toEqual([180, 270, 90]);
  });
});

describe("dimensionLines", () => {
  // The TRS-80 board's width dimension.
  const width: Dimension = { kind: "aligned", layer: "User.3", points: [[-16, 228.5], [391, 228.5]], height: 4.975, width: 0.2, arrowLength: 1.27, extensionHeight: 0.58642, extensionOffset: 0.5 };
  const round = (lines: [Vec2, Vec2][]) => lines.map((line) => line.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]));

  it("draws extension lines from the offset to past the crossbar, and the crossbar", () => {
    const [ext1, ext2, crossbar] = round(dimensionLines(width));
    expect(ext1).toEqual([[-16, 229], [-16, 234.0614]]);
    expect(ext2).toEqual([[391, 234.0614], [391, 229]]);
    expect(crossbar).toEqual([[-16, 233.475], [391, 233.475]]);
  });

  it("puts outward arrows at both crossbar ends, 27.5° either side of the crossbar", () => {
    const arrows = round(dimensionLines(width).slice(3));
    const dx = Math.round(1.27 * Math.cos((27.5 * Math.PI) / 180) * 1e4) / 1e4;
    const dy = Math.round(1.27 * Math.sin((27.5 * Math.PI) / 180) * 1e4) / 1e4;
    expect(arrows).toEqual([
      [[-16, 233.475], [-16 + dx, 233.475 - dy]],
      [[-16, 233.475], [-16 + dx, 233.475 + dy]],
      [[391, 233.475], [391 - dx, 233.475 + dy]],
      [[391, 233.475], [391 - dx, 233.475 - dy]],
    ]);
  });

  it("measures orthogonal dimensions along their axis only", () => {
    const lines = round(dimensionLines({ kind: "orthogonal", layer: "Dwgs.User", points: [[0, 0], [10, 3]], height: 5, orientation: "horizontal", width: 0.1 }));
    expect(lines[0]).toEqual([[0, 0], [0, 5]]);
    expect(lines[1]).toEqual([[10, 5], [10, 3]]);
    expect(lines[2]).toEqual([[0, 5], [10, 5]]);
  });
});

describe("paintBoardShape", () => {
  const ctx = () => createBoardPaintContext(emptyBoard(), ["F.Cu", "B.Cu"], "front");

  it("restarts dashes at every rectangle corner", () => {
    const c = ctx();
    paintBoardShape(c, { kind: "rect", start: [0, 0], end: [10, 10], width: 0.1, strokeType: "dash", layer: "Dwgs.User", fill: false });
    const pieces = c.builder.build().layers.get("Dwgs.User")![0]!.shapes.map((s) => (s.kind === "polyline" ? s.points[0] : undefined));
    for (const corner of [[0, 0], [10, 0], [10, 10], [0, 10]]) expect(pieces).toContainEqual(corner);
  });

  it("fills filled circles out to the outer stroke edge and gives copper shapes their net", () => {
    const c = ctx();
    paintBoardShape(c, { kind: "circle", center: [1, 1], radius: 2, width: 0.5, strokeType: "solid", layer: "F.Cu", fill: true, net: 3 }, ([x, y]) => [x + 10, y]);
    expect(c.builder.build().layers.get("F.Cu")![0]).toMatchObject({ mode: "fill", net: 3, shapes: [{ kind: "circle", center: [11, 1], radius: 2.25 }] });
  });
});

describe("paintBoardText", () => {
  const minScales = (painted: BoardText) => {
    const ctx = createBoardPaintContext(emptyBoard(), ["F.Cu", "B.Cu"], "front");
    paintBoardText(ctx, painted, painted.at, () => undefined);
    return [...new Set(ctx.builder.build().layers.get("F.SilkS")!.map((batch) => batch.minScale))];
  };

  it("draws text only once it is 3 px tall on screen, whether stroked or from its render cache", () => {
    expect(minScales(text(0))).toEqual([3]);
    expect(minScales({ ...text(0), effects: { ...text(0).effects, width: 2, height: 2 } })).toEqual([1.5]);
    expect(minScales({ ...text(0), renderCache: [[[0, 0], [1, 0], [1, 1]]] })).toEqual([3]);
  });
});

describe("a dashed line a file gives no width", () => {
  it("is painted, and painting it ends", () => {
    // (gr_line (start 0 0) (end 10 0) (stroke (width 0) (type dash)) (layer "F.SilkS")): its dashes had no
    // length, and the loop that cut the line into them never used the line up.
    const ctx = createBoardPaintContext(emptyBoard({}), ["F.Cu"], "front");

    paintBoardShape(ctx, { kind: "line", start: [0, 0], end: [10, 0], width: 0, strokeType: "dash", layer: "F.SilkS", fill: false });

    expect(ctx.builder.build().layers.get("F.SilkS")![0]!.shapes).toHaveLength(1);
  });
});
