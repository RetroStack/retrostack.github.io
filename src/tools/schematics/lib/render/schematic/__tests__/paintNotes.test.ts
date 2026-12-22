/** @jest-environment node */
import { pointsBounds } from "@/tools/schematics/lib/kicad/common/geometry";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import { paintNotes, paintShape, paintTable } from "@/tools/schematics/lib/render/schematic/paintNotes";
import { createSchPaintContext } from "@/tools/schematics/lib/render/schematic/schPaintContext";
import { schematicStyle } from "@/tools/schematics/lib/render/schematic/schematicStyle";

function paint(items: string) {
  const sheet = parseSchematic(`(kicad_sch (version 20231120) (generator "eeschema") (paper "A4") ${items})`, "t.kicad_sch");
  const ctx = createSchPaintContext(schematicStyle());
  paintNotes(ctx, sheet);
  return { ctx, sheet, list: ctx.builder.build() };
}

describe("paintNotes", () => {
  it("draws free text 0.25 mm above its anchor like KiCad", () => {
    // kicad-cli draws this note from the TRS-80 Address Decoder sheet with these extents.
    const { list } = paint(`(text "0001" (at 144.78 83.185 0) (effects (font (size 1 1)) (justify right bottom)) (uuid "t1"))`);
    const pts = list.layers.get("notes")!.flatMap((b) => b.shapes.flatMap((s) => (s.kind === "polyline" ? s.points : [])));
    const b = pointsBounds(pts)!;
    [b.minX, b.minY, b.maxX, b.maxY].forEach((v, i) => expect(Math.abs(v - [141.0606, 81.8046, 144.4893, 82.8046][i]!)).toBeLessThan(0.001));
  });

  it("dots each rectangle edge separately with 0.2 w dots and 4 w gaps", () => {
    const { list } = paint(`(rectangle (start 0 0) (end 10 5) (stroke (width 0) (type dot)) (fill (type none)) (uuid "r1"))`);
    const dots = list.layers.get("notes")!.flatMap((b) => b.shapes);
    const w = 0.1524;
    const perEdge = (length: number) => Math.ceil(length / (4.2 * w));
    expect(dots).toHaveLength(2 * perEdge(10) + 2 * perEdge(5));
    const first = dots[0]!;
    expect(first.kind === "polyline" && first.points).toEqual([[0, 0], [0.2 * w, 0]]);
  });

  it("draws graphic lines with the default width and colour, dashed when asked", () => {
    const { list } = paint(`(polyline (pts (xy 0 0) (xy 20 0)) (stroke (width 0) (type dash)) (uuid "p1"))`);
    const [line] = list.layers.get("notes")!;
    // 11 w dashes and 4 w gaps: nine dashes fit on 20 mm at 6 mil.
    expect([line!.role, line!.width, line!.shapes.length]).toEqual(["note", 0.1524, 9]);
  });

  it("skips hidden text", () => {
    const { list } = paint(`(text "secret" (at 1 1 0) (effects (font (size 1 1)) hide) (uuid "t1"))`);
    expect(list.layers.size).toBe(0);
  });
});

describe("paintShape fills", () => {
  const shape = (fill: string, stroke = "(stroke (width 0) (type default))") =>
    parseSchematic(`(kicad_sch (version 20231120) (generator "eeschema") (paper "A4") (circle (center 5 5) (radius 2) ${stroke} ${fill} (uuid "c1")))`, "t")
      .shapes[0]!;

  it("fills symbol bodies with the body colour and outline fills with the stroke colour", () => {
    const ctx = createSchPaintContext(schematicStyle());
    paintShape(ctx, shape("(fill (type background))"), { symbol: true });
    paintShape(ctx, shape("(fill (type outline))"), { symbol: true });
    const list = ctx.builder.build();
    expect(list.layers.get("device_background")!.map((b) => [b.mode, b.role])).toEqual([["fill", "component_body"]]);
    expect(list.layers.get("device")!.map((b) => [b.mode, b.role])).toEqual([
      ["stroke", "component_outline"],
      ["fill", "component_outline"],
    ]);
  });

  it("uses explicit fill colours and draws no outline for negative widths", () => {
    const ctx = createSchPaintContext(schematicStyle());
    paintShape(ctx, shape("(fill (type color) (color 10 20 30 1))", "(stroke (width -1) (type default))"));
    const list = ctx.builder.build();
    expect(list.layers.get("shapes_background")!.map((b) => b.role)).toEqual(["rgba:10,20,30,1"]);
    expect(list.layers.get("notes")).toBeUndefined();
  });

  it("maps library coordinates through the given transform", () => {
    const ctx = createSchPaintContext(schematicStyle());
    paintShape(ctx, shape("(fill (type none))"), { symbol: true, transform: ([x, y]) => [x + 100, y + 50] });
    const [outline] = ctx.builder.build().layers.get("device")!;
    expect(outline!.shapes).toEqual([{ kind: "circle", center: [105, 55], radius: 2 }]);
  });
});

describe("tables", () => {
  // The Video Mode jumper table of the Jap20 board, cut to two columns.
  const cell = (text: string, x: number, y: number, w: number, effects: string) =>
    `(table_cell "${text}" (at ${x} ${y} 0) (size ${w} 2.54) (margins 0.9525 0.9525 0.9525 0.9525) (span 1 1) (fill (type none)) (effects ${effects}) (uuid "c${x}${y}"))`;
  const TABLE = `(table (column_count 2)
    (border (external yes) (header yes) (stroke (width 0.3) (type solid) (color 0 0 0 1)))
    (separators (rows yes) (cols yes) (stroke (width 0) (type solid)))
    (cells ${cell("Video Mode", 100, 50, 16.51, "(font (size 1 1)) (justify right top)")} ${cell("JP7", 116.51, 50, 5.715, "(font (size 1.27 1.27) (thickness 0.254) (bold yes))")}
      ${cell("PAL", 100, 52.54, 16.51, "(font (size 1.27 1.27)) (justify right)")} ${cell("C→2", 116.51, 52.54, 5.715, "(font (size 1.27 1.27))")}
      ${cell("NTSC", 100, 55.08, 16.51, "(font (size 1.27 1.27)) (justify right)")} ${cell("C→1", 116.51, 55.08, 5.715, "(font (size 1.27 1.27))")}))`;
  const segments = (list: ReturnType<typeof paint>["list"], role: string, width: number) =>
    list.layers.get("notes")!.filter((b) => b.role === role && b.width === width).flatMap((b) => b.shapes.map((s) => (s.kind === "polyline" ? s.points : [])));

  it("draws the outline and header rule in the border stroke, the other separators at the default width", () => {
    const { list } = paint(TABLE);
    const x = [100, 116.51, 116.51 + 5.715];
    const y = [50, 52.54, 55.08, 57.62];
    expect(segments(list, "rgba:0,0,0,1", 0.3)).toEqual([
      [[x[1], y[1]], [x[0], y[1]]],
      [[x[2], y[1]], [x[1], y[1]]],
      [[x[0], y[0]], [x[2], y[0]]],
      [[x[2], y[0]], [x[2], y[3]]],
      [[x[2], y[3]], [x[0], y[3]]],
      [[x[0], y[3]], [x[0], y[0]]],
    ]);
    // Regular cell text shares the separators' colour and width; keep the lines on the grid.
    const onGrid = ([px, py]: number[]) => x.includes(px!) && y.includes(py!);
    expect(segments(list, "note", 0.1524).filter((points) => points.length === 2 && points.every(onGrid))).toEqual([
      [[x[1], y[0]], [x[1], y[1]]],
      [[x[1], y[1]], [x[1], y[2]]],
      [[x[1], y[2]], [x[1], y[3]]],
      [[x[1], y[2]], [x[0], y[2]]],
      [[x[2], y[2]], [x[1], y[2]]],
    ]);
  });

  it("draws nothing of a table whose columns do not count its cells out, and does not stop the sheet", () => {
    // Such a table is not read from a file. One that reaches the painter by
    // another road threw on the cell at place 1.5, and the sheet's scene
    // with it.
    const { sheet } = paint(TABLE);
    const [table] = sheet.tables;
    for (const columnCount of [1.5, 0, -2, 4, Number.NaN]) {
      const ctx = createSchPaintContext(schematicStyle());

      expect(() => paintTable(ctx, { ...table!, columnCount })).not.toThrow();
      expect(ctx.builder.build().layers.size).toBe(0);
    }
  });

  it("sets cell text inside the margins on its justified sides", () => {
    const { list } = paint(TABLE);
    // Glyph strokes strictly inside one cell; the lines between cells sit on its edges.
    const textIn = (x0: number, y0: number, x1: number, y1: number) =>
      pointsBounds(
        list.layers
          .get("notes")!
          .flatMap((b) => b.shapes.flatMap((s) => (s.kind === "polyline" ? s.points : [])))
          .filter(([x, y]) => x > x0 + 0.01 && x < x1 - 0.01 && y > y0 + 0.01 && y < y1 - 0.01),
      )!;
    const margin = 0.9525;
    // "Video Mode": right and top.
    const header = textIn(100, 50, 116.51, 52.54);
    expect(116.51 - margin - header.maxX).toBeGreaterThan(0);
    expect(116.51 - margin - header.maxX).toBeLessThan(0.4);
    expect(header.minY - (50 + margin)).toBeGreaterThan(-0.1);
    expect(header.minY - (50 + margin)).toBeLessThan(0.3);
    // "JP7", bold with no justify: left and top.
    const jp7 = textIn(116.51, 50, 116.51 + 5.715, 52.54);
    expect(jp7.minX - (116.51 + margin)).toBeGreaterThan(-0.1);
    expect(jp7.minX - (116.51 + margin)).toBeLessThan(0.4);
    expect(jp7.minY - (50 + margin)).toBeGreaterThan(-0.1);
    expect(jp7.minY - (50 + margin)).toBeLessThan(0.3);
  });
});
