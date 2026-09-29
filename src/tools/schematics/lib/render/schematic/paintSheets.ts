import { inflateBounds, mergeBounds, pointsBounds, rotatePoint, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import { unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { schItemKey } from "@/tools/schematics/lib/kicad/schematic/itemKeys";
import type { LabelShape, SheetSymbol } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import { hierLabelShape } from "@/tools/schematics/lib/render/schematic/paintLabels";
import { addHit, strokeText, type SchPaintContext } from "@/tools/schematics/lib/render/schematic/schPaintContext";
import { colorRole, SCH_IU } from "@/tools/schematics/lib/render/schematic/schematicStyle";
import { effectiveTextPenWidth, textBox, type StrokeTextAttributes } from "@/tools/schematics/lib/render/text/strokeText";

type Spin = "left" | "up" | "right" | "bottom";

/** Sheet pins point into the sheet: the file angle names the edge (0 right, 90 top, 180 left, 270 bottom). */
const SPIN_BY_ANGLE: Record<number, Spin> = { 0: "left", 90: "bottom", 180: "right", 270: "up" };
/** Sheet pins use the opposite hierarchical-label flag (`SCH_SHEET_PIN::CreateGraphicShape`). */
const SWAPPED_SHAPE: Partial<Record<LabelShape, LabelShape>> = { input: "output", output: "input" };

const FIELD_STYLE: Record<string, string> = { Sheetname: "sheet_name", Sheetfile: "sheet_filename" };

/** Hierarchical sheet symbols: fill, border, fields and sheet pins (`SCH_PAINTER::draw(SCH_SHEET)`). */
export function paintSheet(ctx: SchPaintContext, sheet: SheetSymbol): void {
  const [x, y] = sheet.at;
  const [w, h] = sheet.size;
  const corners: Vec2[] = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
  if (sheet.fill.type !== "none") ctx.builder.fill({ layer: "sheet_background", role: colorRole(sheet.fill.color, "sheet_background") }, { kind: "polygon", rings: [corners] });
  const border = Math.max(sheet.stroke.width > 0 ? sheet.stroke.width : ctx.style.defaultLineWidth, ctx.style.minPenWidth);
  ctx.builder.stroke({ layer: "sheet", role: colorRole(sheet.stroke.color, "sheet") }, border, { kind: "polyline", points: corners, closed: true });
  addHit(ctx, "sheet", sheet.uuid, -1, { kind: "box", bounds: pointsBounds(corners)! });

  for (const field of sheet.fields) {
    if (field.effects.hidden) continue;
    let text = ctx.expandText(unescapeKicadString(field.value));
    if (field.showName) text = `${field.name}: ${text}`;
    else if (field.name === "Sheetfile") text = `File: ${text}`;
    if (!text) continue;
    const e = field.effects;
    const attrs: StrokeTextAttributes = { width: e.width, height: e.height, strokeWidth: effectiveTextPenWidth(e), angle: field.angle, hJustify: e.hJustify, vJustify: e.vJustify, italic: e.italic };
    const box = textBox(text, field.at, attrs, false);
    const a = rotatePoint([box.minX, box.minY], field.at, field.angle);
    const b = rotatePoint([box.maxX, box.maxY], field.at, field.angle);
    const layer = FIELD_STYLE[field.name] ?? "sheet_fields";
    strokeText(ctx, { layer, role: colorRole(e.color, layer as "sheet_name") }, text, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], {
      ...attrs,
      strokeWidth: effectiveTextPenWidth(e, ctx.style.defaultLineWidth),
      hJustify: "center",
      vJustify: "center",
    });
  }

  sheet.pins.forEach((pin, i) => {
    const key = schItemKey("sp", pin.uuid, i);
    const net = ctx.netOf(key);
    const spin = SPIN_BY_ANGLE[pin.angle] ?? "left";
    const e = pin.effects;
    const pen = effectiveTextPenWidth(e);
    const outline = hierLabelShape(SWAPPED_SHAPE[pin.shape] ?? pin.shape, spin, pin.at, e.height);
    // The shape keeps the sheet-label colour; the name turns bus-coloured on a bus.
    const shapeStyle = { layer: "sheet_label", role: colorRole(e.color, "sheet_label"), net };
    const nameStyle = { ...shapeStyle, role: ctx.isBus(key) ? "bus" : shapeStyle.role };
    ctx.builder.stroke(shapeStyle, Math.max(pen, ctx.style.minPenWidth), { kind: "polyline", points: outline });
    const dist = Math.round((ctx.style.textOffsetRatio * e.height) / SCH_IU) * SCH_IU + e.width;
    const offset = { left: [-dist, 0], up: [0, -dist], right: [dist, 0], bottom: [0, dist] }[spin] as Vec2;
    const drawn = strokeText(ctx, nameStyle, unescapeKicadString(pin.name), [pin.at[0] + offset[0], pin.at[1] + offset[1]], {
      width: e.width,
      height: e.height,
      strokeWidth: effectiveTextPenWidth(e, ctx.style.defaultLineWidth),
      angle: spin === "up" || spin === "bottom" ? 90 : 0,
      hJustify: spin === "right" || spin === "up" ? "left" : "right",
      vJustify: "center",
      italic: e.italic,
    });
    const bounds: Bounds = mergeBounds(pointsBounds(outline), drawn ?? pointsBounds(outline)!);
    addHit(ctx, "sheetPin", key, net, { kind: "box", bounds: inflateBounds(bounds, pen / 2) });
  });
}
