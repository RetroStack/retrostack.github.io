/** @jest-environment node */
import type { Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { TitleBlock } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { parseWks } from "@/tools/schematics/lib/kicad/wks/parseWks";
import { DisplayListBuilder } from "@/tools/schematics/lib/render/core/displayList";
import { layoutStrokeText } from "@/tools/schematics/lib/render/text/strokeText";
import { incrementLabel, layoutDrawingSheet, paintDrawingSheet, sheetVariableResolver, type SheetPage } from "@/tools/schematics/lib/render/wks/drawingSheet";

const DEFAULT_SHEET = parseWks(DEFAULT_DRAWING_SHEET);

// Root sheet of the TRS-80 Model I E1 schematic; expected numbers come from kicad-cli 9.0's SVG export.
const TITLE_BLOCK: TitleBlock = {
  title: "TRS-80 Model I Rev G",
  date: "2024-11-29",
  rev: "E1C",
  company: "RetroStack - Marcel Erz",
  comments: { 2: "Full overview of the system", 4: "System Overview" },
};
const resolve = sheetVariableResolver({
  titleBlock: TITLE_BLOCK,
  paper: "USLetter",
  pageNumber: "1",
  sheetCount: 21,
  sheetName: "Root",
  sheetPath: "/",
  fileName: "TRS80_Model_I_G_E1.kicad_sch",
  kicadVersion: "KiCad E.D.A. 9.0.7",
});
const US_LETTER: SheetPage = { width: 279.4, height: 215.9, firstPage: true, defaultPen: 0.1524, resolve };

function expectBounds(actual: Bounds, expected: [number, number, number, number]) {
  [actual.minX, actual.minY, actual.maxX, actual.maxY].forEach((v, i) => expect(Math.abs(v - expected[i]!)).toBeLessThan(0.001));
}

describe("layoutDrawingSheet with KiCad's default sheet", () => {
  const layout = layoutDrawingSheet(DEFAULT_SHEET, US_LETTER);

  it("draws the double border and the title block frame where KiCad does", () => {
    const rects = layout.lines.filter((l) => l.closed).map((l) => [...l.points[0]!, ...l.points[2]!].map((v) => Number(v.toFixed(6))));
    expect(rects).toEqual([
      [159.4, 171.9, 267.4, 203.9],
      [10, 10, 269.4, 205.9],
      [12, 12, 267.4, 203.9],
    ]);
    // 3 frames, 10 ticks along top and bottom, 6 along the sides, 6 title block rules.
    expect(layout.lines).toHaveLength(25);
    expect(layout.lines.every((l) => l.width === 0.1524)).toBe(true);
  });

  it("numbers the border every 50 mm and stops at the page edge", () => {
    const labels = (x: number | undefined, y: number | undefined) =>
      layout.texts.filter((t) => (x === undefined || t.position[0] === x) && (y === undefined || t.position[1] === y)).map((t) => t.text);
    expect(labels(undefined, 11)).toEqual(["1", "2", "3", "4", "5"]);
    expect(labels(11, undefined)).toEqual(["A", "B", "C", "D"]);
    expect(labels(268.4, undefined)).toEqual(["A", "B", "C", "D"]);
  });

  it("fills the title block from the sheet's variables with KiCad's text metrics and pens", () => {
    const bounds = (text: string) => {
      const item = layout.texts.find((t) => t.text === text);
      // Jest's expect takes no message, so a missing text names itself this way.
      if (!item) throw new Error(`No "${text}" in the laid-out title block`);
      return layoutStrokeText(item.text, item.position, item.attrs).bounds;
    };
    expectBounds(bounds("Date: 2024-11-29"), [182.8573, 198.1145, 204.2145, 199.6859]);
    expectBounds(bounds("Title: TRS-80 Model I Rev G"), [161.0916, 194.1044, 203.937, 196.1044]);
    expectBounds(bounds("Rev: E1C"), [245.9544, 198.1783, 255.383, 199.6783]);
    expectBounds(bounds("Id: 1/21"), [245.8573, 200.9145, 255.0002, 202.843]);
    expectBounds(bounds("System Overview"), [160.7859, 173.0859, 179.0003, 175.0859]);
    const pen = (text: string) => layout.texts.find((t) => t.text.startsWith(text))!.attrs.strokeWidth;
    expect(pen("Title")).toBeCloseTo(0.4, 12);
    expect(pen("Rev")).toBeCloseTo(0.3, 12);
    expect(pen("Date")).toBe(0.1524);
  });

  it("paints lines and text strokes into the drawing-sheet layer", () => {
    const builder = new DisplayListBuilder();
    paintDrawingSheet(builder, layout, { layer: "drawingsheet", role: "worksheet" });
    const batches = builder.build().layers.get("drawingsheet")!;
    expect(new Set(batches.map((b) => b.role))).toEqual(new Set(["worksheet"]));
    expect(batches.reduce((n, b) => n + b.shapes.length, 0)).toBeGreaterThan(layout.lines.length + layout.texts.length);
  });
});

describe("drawing sheet rules", () => {
  it("resolves page, title block and project variables and keeps unknown ones", () => {
    const withProject = sheetVariableResolver({
      titleBlock: { title: "${BOARD} main", comments: { 1: "c1" } },
      paper: "A4",
      pageNumber: "3",
      sheetCount: 7,
      sheetName: "CPU",
      sheetPath: "/CPU/",
      fileName: "cpu.kicad_sch",
      kicadVersion: "KiCad E.D.A. 8.0",
      project: { BOARD: "E1" },
    });
    expect(["#", "##", "SHEETPATH", "PAPER", "COMMENT1", "COMMENT2", "BOARD", "NOPE"].map(withProject)).toEqual([
      "3",
      "7",
      "/CPU/",
      "A4",
      "c1",
      "",
      "E1",
      undefined,
    ]);
    const layout = layoutDrawingSheet(
      { ...DEFAULT_SHEET, items: [{ ...DEFAULT_SHEET.items.find((i) => i.kind === "text" && i.text.startsWith("Title"))!, repeat: 1 }] },
      { ...US_LETTER, resolve: withProject },
    );
    expect(layout.texts[0]!.text).toBe("Title: E1 main");
  });

  it("increments repeated labels by their last character", () => {
    expect(incrementLabel("1", 9)).toBe("10");
    expect(incrementLabel("A", 2)).toBe("C");
    expect(incrementLabel("Row9", 1)).toBe("Row10");
    expect(incrementLabel("", 1)).toBe("");
  });

  it("honours first-page-only and not-on-first-page items", () => {
    const sheet = parseWks(`(kicad_wks (version 20231118)
      (line (start 0 0) (end 10 0) (option page1only))
      (line (start 0 5) (end 10 5) (option notonpage1)))`);
    const ys = (firstPage: boolean) => layoutDrawingSheet(sheet, { ...US_LETTER, firstPage }).lines.map((l) => l.points[0]![1]);
    expect(ys(true)).toEqual([205.9]);
    expect(ys(false)).toEqual([200.9]);
  });

  it("shrinks text that exceeds its maximum length", () => {
    const sheet = parseWks(`(kicad_wks (version 20231118)
      (tbtext "WWWWWWWWWWWWWWWWWWWW" (pos 100 100) (maxlen 10))
      (tbtext "WWWWWWWWWWWWWWWWWWWW" (pos 100 100)))`);
    const [limited, free] = layoutDrawingSheet(sheet, US_LETTER).texts;
    expect(limited!.attrs.width).toBeLessThan(free!.attrs.width);
    expect(limited!.attrs.height).toBe(free!.attrs.height);
    const drawn = layoutStrokeText(limited!.text, limited!.position, limited!.attrs).bounds;
    expect(drawn.maxX - drawn.minX).toBeLessThan(10.5);
  });
});
