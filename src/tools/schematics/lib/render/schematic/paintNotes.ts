import { bezierPoints, circlePoints, rotatePoint } from "@/tools/schematics/lib/kicad/common/geometry";
import { arcCenter, tessellateArc } from "@/tools/schematics/lib/kicad/common/parseCommon";
import { unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { Stroke, Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import type { SchematicFile, SchShape, SchTable, SchTextBox } from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import type { Shape } from "@/tools/schematics/lib/render/core/displayList";
import { lineStyleOf, strokePath, strokeText, type SchPaintContext } from "@/tools/schematics/lib/render/schematic/schPaintContext";
import { colorRole, dimmedRole } from "@/tools/schematics/lib/render/schematic/schematicStyle";
import { effectiveTextPenWidth, linebreakText, textBox, type StrokeTextAttributes } from "@/tools/schematics/lib/render/text/strokeText";

/** `SCH_TEXT::GetSchematicTextOffset`: KiCad 6 compatibility shift, the same for every angle. */
const TEXT_OFFSET_Y = -0.25;

export interface ShapePaintOptions {
  /** Symbol body graphics use device colours and layers; sheet graphics use notes. */
  symbol?: boolean;
  /** Maps library or local coordinates to sheet coordinates. */
  transform?: (p: Vec2) => Vec2;
  net?: number;
  /** Do-not-populate symbols draw in dimmed colours. */
  dimmed?: boolean;
}

/**
 * `SCH_PAINTER::draw(SCH_SHAPE)`: optional fill (outline fills use the stroke
 * colour in the foreground), then the stroke, dashed per KiCad where each
 * rectangle edge and polyline segment restarts the pattern.
 */
export function paintShape(ctx: SchPaintContext, shape: SchShape, options: ShapePaintOptions = {}): void {
  const t = options.transform ?? ((p: Vec2) => p);
  const symbol = options.symbol === true;
  const net = options.net ?? -1;
  const dim = (role: string) => (options.dimmed ? dimmedRole(role) : role);
  const strokeLayer = symbol ? "device" : "notes";
  const outlineRole = dim(colorRole(shape.stroke.color, symbol ? "component_outline" : "note"));

  let path: Vec2[];
  let segments: Vec2[][];
  let fillShape: Shape;
  switch (shape.kind) {
    case "rectangle": {
      const [a, b] = [t(shape.start), t(shape.end)];
      path = [a, [b[0], a[1]], b, [a[0], b[1]], a];
      segments = path.slice(1).map((p, i) => [path[i]!, p]);
      fillShape = { kind: "polygon", rings: [path.slice(0, 4)] };
      break;
    }
    case "polyline":
      path = shape.points.map(t);
      segments = path.slice(1).map((p, i) => [path[i]!, p]);
      fillShape = { kind: "polygon", rings: [path] };
      break;
    case "circle":
      path = circlePoints(t(shape.center), shape.radius);
      segments = [path];
      fillShape = { kind: "circle", center: t(shape.center), radius: shape.radius };
      break;
    case "arc": {
      const [start, mid, end] = [t(shape.start), t(shape.mid), t(shape.end)];
      path = tessellateArc(start, mid, end);
      segments = [path];
      const center = arcCenter(start, mid, end) ?? mid;
      fillShape = { kind: "polygon", rings: [[center, ...path]] };
      break;
    }
    case "bezier":
      path = bezierPoints(shape.points.map(t));
      segments = [path];
      fillShape = { kind: "polygon", rings: [path] };
      break;
  }

  if (shape.fill.type === "outline") ctx.builder.fill({ layer: strokeLayer, role: outlineRole, net }, fillShape);
  else if (shape.fill.type === "background" || shape.fill.type === "color") {
    const role = dim(symbol && shape.fill.type === "background" ? "component_body" : colorRole(shape.fill.color, symbol ? "component_body" : "note"));
    ctx.builder.fill({ layer: symbol ? "device_background" : "shapes_background", role, net }, fillShape);
  }

  if (shape.stroke.width < 0) return;
  const width = Math.max(shape.stroke.width > 0 ? shape.stroke.width : ctx.style.defaultLineWidth, ctx.style.minPenWidth);
  const style = { layer: strokeLayer, role: outlineRole, net };
  const lineStyle = lineStyleOf(shape.stroke.type);
  if (lineStyle === "solid") {
    if (shape.kind === "circle") ctx.builder.stroke(style, width, { kind: "circle", center: t(shape.center), radius: shape.radius });
    else ctx.builder.stroke(style, width, { kind: "polyline", points: path });
    return;
  }
  for (const segment of segments) strokePath(ctx, style, width, segment, lineStyle);
}

/** `SCH_TEXTBOX::GetDrawPos`: the text anchor, inside the margins on the justified sides. */
function textBoxAnchor({ at: [x0, y0], size, angle, effects }: SchTextBox, [left, top, right, bottom]: [number, number, number, number]): Vec2 {
  const [x1, y1] = [x0 + size[0], y0 + size[1]];
  const along = (justify: string, start: number, end: number, startMargin: number, endMargin: number) =>
    justify === "center" ? (start + end) / 2 : justify === "left" || justify === "top" ? start + startMargin : end - endMargin;
  if (Math.abs(angle % 180) === 90) {
    // Vertical text runs bottom to top: its left end is at the bottom of the box.
    const y = effects.hJustify === "center" ? (y0 + y1) / 2 : effects.hJustify === "left" ? y1 - bottom : y0 + top;
    return [along(effects.vJustify, x0, x1, left, right), y];
  }
  return [along(effects.hJustify, x0, x1, left, right), along(effects.vJustify, y0, y1, top, bottom)];
}

/** Where a library symbol's text box lies on the sheet: on a placed symbol. */
export interface PlacedTextBox {
  /** Maps the symbol's own coordinates to the sheet's. */
  transform: (p: Vec2) => Vec2;
  /** The symbol lies on its side, a quarter turn from how it is drawn in the library. */
  onItsSide: boolean;
  /** Do-not-populate symbols draw in dimmed colours. */
  dimmed: boolean;
  /** Text variables as the symbol's texts read them: the symbol's own, then the sheet's. */
  expandText: (text: string) => string;
}

/**
 * `SCH_PAINTER::draw(SCH_TEXTBOX)`: fill and border like a rectangle (table cells have
 * no border of their own), then the text wrapped to the box inside its margins.
 *
 * With `placed`, the box is one of a library symbol's, on a placed symbol:
 * frame and fill in the symbol's colours, through its transform, and the
 * text as a library text is drawn: laid out in the symbol, then centred on
 * where that lies on the sheet, upright, or up the sheet where the symbol
 * is on its side. So a mirrored symbol does not mirror its writing. The
 * lines of a text that wraps are centred on each other there.
 */
export function paintTextBox(ctx: SchPaintContext, box: SchTextBox, border = true, placed?: PlacedTextBox): void {
  const end: Vec2 = [box.at[0] + box.size[0], box.at[1] + box.size[1]];
  paintShape(
    ctx,
    { kind: "rectangle", start: box.at, end, stroke: border ? box.stroke : { ...box.stroke, width: -1 }, fill: box.fill },
    placed && { symbol: true, transform: placed.transform, dimmed: placed.dimmed },
  );
  const e = box.effects;
  if (e.hidden) return;
  const margin = Math.max(box.stroke.width, 0) / 2 + e.height * 0.75;
  const margins = box.margins ?? [margin, margin, margin, margin];
  const attrs: StrokeTextAttributes = {
    width: e.width,
    height: e.height,
    strokeWidth: effectiveTextPenWidth(e, ctx.style.defaultLineWidth),
    angle: box.angle,
    hJustify: e.hJustify,
    vJustify: e.vJustify,
    italic: e.italic,
    lineSpacing: e.lineSpacing,
  };
  const column = Math.abs(box.angle % 180) === 90 ? box.size[1] - margins[1] - margins[3] : box.size[0] - margins[0] - margins[2];
  const text = linebreakText((placed?.expandText ?? ctx.expandText)(unescapeKicadString(box.text)), column, attrs);
  const anchor = textBoxAnchor(box, margins);
  if (!placed) {
    strokeText(ctx, { layer: "notes", role: colorRole(e.color, "note") }, text, anchor, attrs);
    return;
  }
  const lies = textBox(text, anchor, attrs);
  const [a, b] = [placed.transform(rotatePoint([lies.minX, lies.minY], anchor, box.angle)), placed.transform(rotatePoint([lies.maxX, lies.maxY], anchor, box.angle))];
  const angle = placed.onItsSide ? (box.angle === 0 || box.angle === 180 ? 90 : 0) : box.angle;
  const role = placed.dimmed ? dimmedRole("component_outline") : colorRole(e.color, "component_outline");
  strokeText(ctx, { layer: "device", role }, text, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], { ...attrs, angle, hJustify: "center", vJustify: "center" });
}

/**
 * `SCH_TABLE::DrawBorders`: separators right of and below each cell unless a span
 * reaches the edge, the header rule in the border stroke, then the outline. Width 0
 * is the default line width. Corners assume an unrotated table.
 */
export function paintTable(ctx: SchPaintContext, table: SchTable): void {
  // The cells are read by row and column below: a count that does not count
  // them out in whole rows names cells that are not there.
  if (!Number.isInteger(table.columnCount) || table.columnCount < 1 || table.cells.length % table.columnCount !== 0) return;
  for (const cell of table.cells) if (cell.colSpan > 0 && cell.rowSpan > 0) paintTextBox(ctx, cell, false);
  const rows = table.cells.length / table.columnCount;
  const cell = (row: number, col: number) => table.cells[row * table.columnCount + col]!;
  const corners = ({ at: [x, y], size: [w, h] }: SchTextBox): Vec2[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const line = (a: Vec2, b: Vec2, stroke: Stroke) => {
    if (stroke.width < 0) return;
    const width = Math.max(stroke.width > 0 ? stroke.width : ctx.style.defaultLineWidth, ctx.style.minPenWidth);
    strokePath(ctx, { layer: "notes", role: colorRole(stroke.color, "note") }, width, [a, b], lineStyleOf(stroke.type));
  };
  if (table.separators.columns) {
    for (let col = 0; col < table.columnCount - 1; col++) {
      for (let row = 0; row < rows; row++) {
        const c = cell(row, col);
        if (c.colSpan === 0 || col + c.colSpan === table.columnCount) continue;
        const [, topRight, bottomRight] = corners(c);
        line(topRight!, bottomRight!, table.separators.stroke);
      }
    }
  }
  for (let row = 0; row < rows - 1; row++) {
    const stroke = row === 0 && table.border.header ? table.border.stroke : table.separators.rows ? table.separators.stroke : undefined;
    if (!stroke) continue;
    for (let col = 0; col < table.columnCount; col++) {
      const c = cell(row, col);
      if (c.rowSpan === 0 || row + c.rowSpan === rows) continue;
      const [, , bottomRight, bottomLeft] = corners(c);
      line(bottomRight!, bottomLeft!, stroke);
    }
  }
  if (table.border.external && table.border.stroke.width >= 0) {
    const [topLeft] = corners(cell(0, 0));
    const [, topRight] = corners(cell(0, table.columnCount - 1));
    const [, , bottomRight] = corners(cell(rows - 1, table.columnCount - 1));
    const [, , , bottomLeft] = corners(cell(rows - 1, 0));
    for (const [a, b] of [[topLeft, topRight], [topRight, bottomRight], [bottomRight, bottomLeft], [bottomLeft, topLeft]] as const) line(a!, b!, table.border.stroke);
  }
}

/** Free text, graphic lines and shapes drawn on the sheet itself. */
export function paintNotes(ctx: SchPaintContext, sheet: SchematicFile): void {
  for (const text of sheet.texts) {
    if (text.effects.hidden) continue;
    const e = text.effects;
    strokeText(ctx, { layer: "notes", role: colorRole(e.color, "note") }, ctx.expandText(unescapeKicadString(text.text)), [text.at[0], text.at[1] + TEXT_OFFSET_Y], {
      width: e.width,
      height: e.height,
      strokeWidth: effectiveTextPenWidth(e, ctx.style.defaultLineWidth),
      angle: text.angle,
      hJustify: e.hJustify,
      vJustify: e.vJustify,
      italic: e.italic,
      mirror: e.mirror,
      lineSpacing: e.lineSpacing,
    });
  }
  for (const line of sheet.lines) {
    const width = Math.max(line.stroke.width > 0 ? line.stroke.width : ctx.style.defaultLineWidth, ctx.style.minPenWidth);
    strokePath(ctx, { layer: "notes", role: colorRole(line.stroke.color, "note") }, width, [line.start, line.end], lineStyleOf(line.stroke.type));
  }
  for (const shape of sheet.shapes) paintShape(ctx, shape);
  for (const box of sheet.textBoxes) paintTextBox(ctx, box);
  for (const table of sheet.tables) paintTable(ctx, table);
}
