import { pointsBounds, rotatePoint } from "@/tools/schematics/lib/kicad/common/geometry";
import { expandTextVariables, type VariableResolver } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { TitleBlock, Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import type { DrawingSheet, WksCoord, WksItem } from "@/tools/schematics/lib/kicad/wks/parseWks";
import type { BatchStyle, DisplayListBuilder } from "@/tools/schematics/lib/render/core/displayList";
import { effectiveTextPenWidth, layoutStrokeText, textBox, type StrokeTextAttributes } from "@/tools/schematics/lib/render/text/strokeText";

export interface SheetPage {
  /** Paper size in millimetres. */
  width: number;
  height: number;
  firstPage: boolean;
  /** The view's default pen; KiCad never draws sheet lines or text thinner than this. */
  defaultPen: number;
  resolve: VariableResolver;
}

export interface SheetLine {
  points: Vec2[];
  width: number;
  closed: boolean;
}

export interface SheetText {
  text: string;
  position: Vec2;
  attrs: StrokeTextAttributes;
}

export interface SheetLayout {
  lines: SheetLine[];
  texts: SheetText[];
  /** Filled outlines. */
  polygons: Vec2[][];
}

export interface SheetVariables {
  titleBlock: TitleBlock;
  paper: string;
  pageNumber: string;
  sheetCount: number;
  sheetName: string;
  /** Human-readable path: "/" for the root sheet, "/Sub/" below it. */
  sheetPath: string;
  fileName: string;
  kicadVersion: string;
  layer?: string;
  currentDate?: string;
  project?: Record<string, string>;
}

/** Variables KiCad's drawing sheet resolves (`DS_DRAW_ITEM_LIST::BuildFullText`, `TITLE_BLOCK`). */
export function sheetVariableResolver(vars: SheetVariables): VariableResolver {
  const fixed: Record<string, string | undefined> = {
    KICAD_VERSION: vars.kicadVersion,
    "#": vars.pageNumber,
    "##": String(vars.sheetCount),
    SHEETNAME: vars.sheetName,
    SHEETPATH: vars.sheetPath,
    FILENAME: vars.fileName,
    FILEPATH: vars.fileName,
    PAPER: vars.paper,
    LAYER: vars.layer ?? "",
    ISSUE_DATE: vars.titleBlock.date ?? "",
    CURRENT_DATE: vars.currentDate,
    REVISION: vars.titleBlock.rev ?? "",
    TITLE: vars.titleBlock.title ?? "",
    COMPANY: vars.titleBlock.company ?? "",
  };
  return (name) => {
    if (fixed[name] !== undefined) return fixed[name];
    const comment = /^COMMENT([1-9])$/.exec(name);
    if (comment) return vars.titleBlock.comments[Number(comment[1])] ?? "";
    return vars.project?.[name];
  };
}

/** `DS_DATA_ITEM_TEXT::IncrementLabel`: bumps the last character (digits count on as numbers). */
export function incrementLabel(text: string, by: number): string {
  if (!text) return text;
  const last = text[text.length - 1]!;
  const head = text.slice(0, -1);
  if (last >= "0" && last <= "9") return head + String(by + Number(last));
  return head + String.fromCharCode(last.charCodeAt(0) + by);
}

/** `ReplaceAntiSlashSequence`: `\n` starts a new line and `\\` is a backslash. */
function replaceBackslashSequences(text: string): string {
  return text.replace(/\\(\\|n)/g, (_, c: string) => (c === "n" ? "\n" : "\\"));
}

const DEFAULT_END: WksCoord = { x: 0, y: 0, corner: "rbcorner" };

/** Lays out a drawing sheet on one page the way KiCad's `DS_DATA_ITEM::SyncDrawItems` does. */
export function layoutDrawingSheet(sheet: DrawingSheet, page: SheetPage): SheetLayout {
  const lt: Vec2 = [sheet.margins.left, sheet.margins.top];
  const rb: Vec2 = [page.width - sheet.margins.right, page.height - sheet.margins.bottom];
  const place = (c: WksCoord, repeat: number, [ix, iy]: Vec2): Vec2 => {
    const x = c.x + ix * repeat;
    const y = c.y + iy * repeat;
    if (c.corner === "rbcorner") return [rb[0] - x, rb[1] - y];
    if (c.corner === "rtcorner") return [rb[0] - x, lt[1] + y];
    if (c.corner === "lbcorner") return [lt[0] + x, rb[1] - y];
    return [lt[0] + x, lt[1] + y];
  };
  const onPage = ([x, y]: Vec2) => x >= lt[0] && x <= rb[0] && y >= lt[1] && y <= rb[1];
  const pen = (width: number) => Math.max(width || page.defaultPen, page.defaultPen);
  const layout: SheetLayout = { lines: [], texts: [], polygons: [] };

  const addText = (item: Extract<WksItem, { kind: "text" }>) => {
    const full = replaceBackslashSequences(expandTextVariables(item.text, page.resolve));
    const multiline = full.includes("\n");
    let [width, height] = [item.size[0] || sheet.textSize[0], item.size[1] || sheet.textSize[1]];
    if (item.maxSize[0] > 0 || item.maxSize[1] > 0) {
      const probe = { width, height, strokeWidth: effectiveTextPenWidth({ width, height, bold: item.bold }), angle: item.rotation };
      const box = textBox(full, [0, 0], { ...probe, hJustify: item.hJustify, vJustify: item.vJustify, italic: item.italic });
      // KiCad measures the box in whole millimetres here.
      const [boxW, boxH] = [Math.round(box.maxX - box.minX), Math.round(box.maxY - box.minY)];
      if (item.maxSize[0] > 0 && boxW > item.maxSize[0]) width *= item.maxSize[0] / boxW;
      if (item.maxSize[1] > 0 && boxH > item.maxSize[1]) height *= item.maxSize[1] / boxH;
    }
    let thickness = item.lineWidth || sheet.textLineWidth || page.defaultPen;
    if (item.bold) thickness = Math.min(width, height) / 5;
    const attrs: StrokeTextAttributes = {
      width,
      height,
      strokeWidth: Math.max(effectiveTextPenWidth({ width, height, thickness }), page.defaultPen),
      angle: item.rotation,
      hJustify: item.hJustify,
      vJustify: item.vJustify,
      italic: item.italic,
    };
    for (let j = 0; j < item.repeat; j++) {
      if (j > 0 && !(onPage(place(item.pos, j, item.increment)) && onPage(place(DEFAULT_END, j, item.increment)))) continue;
      const text = j === 0 || multiline ? full : incrementLabel(item.text, j * item.labelIncrement);
      layout.texts.push({ text, position: place(item.pos, j, item.increment), attrs });
    }
  };

  for (const item of sheet.items) {
    if ((item.pages === "first" && !page.firstPage) || (item.pages === "subsequent" && page.firstPage)) continue;
    if (item.kind === "text") {
      addText(item);
      continue;
    }
    for (let j = 0; j < item.repeat; j++) {
      if (item.kind === "polygon") {
        const origin = place(item.pos, j, item.increment);
        const outlines = item.outlines.map((ring) => ring.map((p): Vec2 => {
          const [x, y] = rotatePoint(p, [0, 0], item.rotation);
          return [origin[0] + x, origin[1] + y];
        }));
        const bounds = pointsBounds(outlines.flat());
        if (j > 0 && bounds && !(onPage([bounds.minX, bounds.minY]) && onPage([bounds.maxX, bounds.maxY]))) continue;
        layout.polygons.push(...outlines);
        continue;
      }
      const start = place(item.start, j, item.increment);
      const end = place(item.end, j, item.increment);
      if (j > 0 && !(onPage(start) && onPage(end))) continue;
      const points: Vec2[] = item.kind === "line" ? [start, end] : [start, [end[0], start[1]], end, [start[0], end[1]]];
      layout.lines.push({ points, width: pen(item.lineWidth || sheet.lineWidth), closed: item.kind === "rect" });
    }
  }
  return layout;
}

/** Adds a laid-out drawing sheet to a display list. */
export function paintDrawingSheet(builder: DisplayListBuilder, layout: SheetLayout, style: BatchStyle): void {
  for (const line of layout.lines) builder.stroke(style, line.width, { kind: "polyline", points: line.points, closed: line.closed });
  for (const text of layout.texts) {
    for (const stroke of layoutStrokeText(text.text, text.position, text.attrs).strokes) {
      builder.stroke(style, text.attrs.strokeWidth, { kind: "polyline", points: stroke });
    }
  }
  for (const ring of layout.polygons) builder.fill(style, { kind: "polygon", rings: [ring] });
}
