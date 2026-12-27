import { inflateBounds, mergeBounds, pointsBounds, rotatePoint, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import { expandTextVariables, unescapeKicadString } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { schItemKey } from "@/tools/schematics/lib/kicad/schematic/itemKeys";
import type { LabelShape, SchematicFile, SchField, SchLabel } from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import { addHit, strokeText, type SchPaintContext } from "@/tools/schematics/lib/render/schematic/schPaintContext";
import { colorRole, SCH_IU } from "@/tools/schematics/lib/render/schematic/schematicStyle";
import { effectiveTextPenWidth, textBox, type StrokeTextAttributes } from "@/tools/schematics/lib/render/text/strokeText";

const MIL = 0.0254;

type Spin = "left" | "up" | "right" | "bottom";

/** `SCH_LABEL_BASE::GetSpinStyle`: which side of the anchor the text is on. */
function spinOf(label: { angle: number; effects: { hJustify: string } }): Spin {
  const vertical = label.angle === 90 || label.angle === 270;
  const right = label.effects.hJustify === "right";
  return vertical ? (right ? "bottom" : "up") : right ? "left" : "right";
}

const SPIN_ROTATION: Record<Spin, number> = { left: 0, up: -90, right: 180, bottom: 90 };

const BIDIRECTIONAL = [
  [0, 0, -1, -1, -2, 0, -1, 1, 0, 0],
  [0, 0, -1, -1, 0, -2, 1, -1, 0, 0],
  [0, 0, 1, -1, 2, 0, 1, 1, 0, 0],
  [0, 0, -1, 1, 0, 2, 1, 1, 0, 0],
];

/** Corner lists × (text height / 2), columns LEFT, UP, RIGHT, BOTTOM (sch_label.cpp templates). */
const HIER_TEMPLATES: Record<string, number[][]> = {
  input: [
    [0, 0, -1, -1, -2, -1, -2, 1, -1, 1, 0, 0],
    [0, 0, 1, -1, 1, -2, -1, -2, -1, -1, 0, 0],
    [0, 0, 1, 1, 2, 1, 2, -1, 1, -1, 0, 0],
    [0, 0, 1, 1, 1, 2, -1, 2, -1, 1, 0, 0],
  ],
  output: [
    [-2, 0, -1, 1, 0, 1, 0, -1, -1, -1, -2, 0],
    [0, -2, 1, -1, 1, 0, -1, 0, -1, -1, 0, -2],
    [2, 0, 1, -1, 0, -1, 0, 1, 1, 1, 2, 0],
    [0, 2, 1, 1, 1, 0, -1, 0, -1, 1, 0, 2],
  ],
  bidirectional: BIDIRECTIONAL,
  tri_state: BIDIRECTIONAL,
  passive: [
    [0, -1, -2, -1, -2, 1, 0, 1, 0, -1],
    [1, 0, 1, -2, -1, -2, -1, 0, 1, 0],
    [0, -1, 2, -1, 2, 1, 0, 1, 0, -1],
    [1, 0, 1, 2, -1, 2, -1, 0, 1, 0],
  ],
};
const SPIN_COLUMN: Record<Spin, number> = { left: 0, up: 1, right: 2, bottom: 3 };

/** Outline of a hierarchical label or sheet pin (`SCH_HIERLABEL::CreateGraphicShape`). */
export function hierLabelShape(shape: LabelShape | undefined, spin: Spin, at: Vec2, textHeight: number): Vec2[] {
  const template = (HIER_TEMPLATES[shape ?? "input"] ?? HIER_TEMPLATES.input!)[SPIN_COLUMN[spin]]!;
  const half = Math.trunc(textHeight / 2 / SCH_IU) * SCH_IU;
  const points: Vec2[] = [];
  for (let i = 0; i < template.length; i += 2) points.push([at[0] + half * template[i]!, at[1] + half * template[i + 1]!]);
  return points;
}

function textAttrs(label: SchLabel, pen: number): StrokeTextAttributes {
  const e = label.effects;
  const vertical = label.angle === 90 || label.angle === 270;
  return { width: e.width, height: e.height, strokeWidth: pen, angle: vertical ? 90 : 0, hJustify: e.hJustify, vJustify: e.vJustify, italic: e.italic };
}

function globalLabelShape(ctx: SchPaintContext, label: SchLabel, text: string, spin: Spin, pen: number): Vec2[] {
  const h = label.effects.height;
  const margin = ctx.style.labelSizeRatio * h;
  const halfSize = h / 2 + margin;
  const box = textBox(text, label.at, textAttrs(label, pen));
  const x = box.maxX - box.minX + 2 * margin + pen + 3 * SCH_IU;
  const y = halfSize + pen + 3 * SCH_IU;
  const points: Vec2[] = [[0, 0], [0, -y], [-x, -y], [-x, 0], [-x, y], [0, y]];
  let xOffset = 0;
  if (label.shape === "input" || label.shape === "bidirectional" || label.shape === "tri_state") {
    xOffset = -halfSize;
    points[0]![0] += halfSize;
  }
  if (label.shape === "output" || label.shape === "bidirectional" || label.shape === "tri_state") points[3]![0] -= halfSize;
  const placed = points.map(([px, py]): Vec2 => {
    const [rx, ry] = rotatePoint([px + xOffset, py], [0, 0], SPIN_ROTATION[spin]);
    return [rx + label.at[0], ry + label.at[1]];
  });
  return [...placed, placed[0]!];
}

/** Text anchor relative to the label position (`GetSchematicTextOffset` per label class). */
function textOffset(ctx: SchPaintContext, label: SchLabel, spin: Spin, pen: number): Vec2 {
  const h = label.effects.height;
  const textGap = Math.round((ctx.style.textOffsetRatio * h) / SCH_IU) * SCH_IU;
  if (label.kind === "hierarchical") {
    const dist = textGap + label.effects.width;
    return { left: [-dist, 0], up: [0, -dist], right: [dist, 0], bottom: [0, dist] }[spin] as Vec2;
  }
  if (label.kind === "global") {
    let horiz = Math.round((ctx.style.labelSizeRatio * h) / SCH_IU) * SCH_IU;
    if (label.shape === "input" || label.shape === "bidirectional" || label.shape === "tri_state") horiz += (h * 3) / 4;
    const vert = Math.trunc((h * 0.0715) / SCH_IU) * SCH_IU;
    return { left: [-horiz, vert], up: [vert, -horiz], right: [horiz, vert], bottom: [vert, horiz] }[spin] as Vec2;
  }
  const dist = textGap + pen;
  return spin === "up" || spin === "bottom" ? [-dist, 0] : [0, -dist];
}

/** Netclass flag outline (`SCH_DIRECTIVE_LABEL::CreateGraphicShape`); dot and round end in a circle. */
function directiveShape(label: SchLabel, spin: Spin): { points: Vec2[]; circle?: { center: Vec2; radius: number; filled: boolean } } {
  const length = label.length ?? 100 * MIL;
  const size = 20 * MIL;
  const place = (p: Vec2): Vec2 => {
    const [x, y] = rotatePoint(p, [0, 0], SPIN_ROTATION[spin]);
    return [x + label.at[0], y + label.at[1]];
  };
  if (label.shape === "dot" || label.shape === "round" || label.shape === undefined) {
    const s = label.shape === "dot" ? Math.round((size * 0.7) / SCH_IU) * SCH_IU : size;
    const [p0, p1, p2] = [place([0, 0]), place([0, length - s]), place([0, length])];
    return { points: [p0, p1], circle: { center: p2, radius: Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), filled: label.shape === "dot" } };
  }
  if (label.shape === "diamond") {
    return { points: ([[0, 0], [0, length - size], [-2 * size, length], [0, length + size], [2 * size, length], [0, length - size], [0, 0]] as Vec2[]).map(place) };
  }
  const s = Math.round((size * 0.8) / SCH_IU) * SCH_IU;
  return {
    points: ([[0, 0], [0, length - s], [-2 * s, length - s], [-2 * s, length + s], [2 * s, length + s], [2 * s, length - s], [0, length - s], [0, 0]] as Vec2[]).map(place),
  };
}

/**
 * Label fields (e.g. netclass names) are drawn centred on their text box, like symbol fields.
 * `refs` is what a global label's intersheet references read, and `shown` overrules the file's
 * own flag: KiCad shows a global label's first field by the project's setting.
 *
 * The reference goes in as a text variable does: as it is written, and only as far as a text
 * may grow. It holds a project's prefix and suffix, and the field naming it is a file's.
 */
function paintLabelField(ctx: SchPaintContext, field: SchField, refs?: () => string, shown?: boolean): Bounds | undefined {
  if (shown === undefined ? field.effects.hidden : !shown) return undefined;
  const written = unescapeKicadString(field.showName ? `${field.name}: ${field.value}` : field.value);
  const text = ctx.expandText(refs ? expandTextVariables(written, (name) => (name === "INTERSHEET_REFS" ? refs() : undefined)) : written);
  if (!text || text.includes("${")) return undefined;
  const e = field.effects;
  const attrs: StrokeTextAttributes = { width: e.width, height: e.height, strokeWidth: effectiveTextPenWidth(e), angle: field.angle, hJustify: e.hJustify, vJustify: e.vJustify, italic: e.italic };
  const box = textBox(text, field.at, attrs, false);
  const a = rotatePoint([box.minX, box.minY], field.at, field.angle);
  const b = rotatePoint([box.maxX, box.maxY], field.at, field.angle);
  const centre: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const pen = effectiveTextPenWidth(e, ctx.style.defaultLineWidth);
  return strokeText(ctx, { layer: "fields", role: colorRole(e.color, "fields") }, text, centre, { ...attrs, strokeWidth: pen, hJustify: "center", vJustify: "center" });
}

const LABEL_LAYER = { local: "label_local", global: "label_global", hierarchical: "label_hier", directive: "netclass_refs" } as const;
const LABEL_COLOR = { local: "label_local", global: "label_global", hierarchical: "label_hier", directive: "netclass_flag" } as const;

/** Local, global, hierarchical and directive labels with their fields. */
export function paintLabels(ctx: SchPaintContext, sheet: SchematicFile): void {
  sheet.labels.forEach((label, i) => {
    const key = schItemKey("l", label.uuid, i);
    const net = ctx.netOf(key);
    const spin = spinOf(label);
    const layer = LABEL_LAYER[label.kind];
    // Label geometry uses the text's own pen; the text itself is drawn with the default pen.
    const pen = effectiveTextPenWidth(label.effects);
    const outline = { layer, role: colorRole(label.effects.color, LABEL_COLOR[label.kind]), net };
    const textStyle = { layer, role: ctx.isBus(key) ? "bus" : outline.role, net };
    let bounds: Bounds | undefined;
    /** The text the label shows, by which its intersheet references are found. */
    let shown = "";

    if (label.kind === "directive") {
      const linePen = Math.max(effectiveTextPenWidth(label.effects, ctx.style.defaultLineWidth), ctx.style.minPenWidth);
      const shape = directiveShape(label, spin);
      ctx.builder.stroke(outline, linePen, { kind: "polyline", points: shape.points });
      if (shape.circle) {
        const circle = { kind: "circle" as const, center: shape.circle.center, radius: shape.circle.radius };
        if (shape.circle.filled) ctx.builder.fill(outline, circle);
        ctx.builder.stroke(outline, linePen, circle);
        bounds = inflateBounds({ minX: circle.center[0], minY: circle.center[1], maxX: circle.center[0], maxY: circle.center[1] }, circle.radius);
      }
      bounds = mergeBounds(bounds, pointsBounds(shape.points)!);
    } else {
      const text = ctx.expandText(unescapeKicadString(label.text));
      shown = text;
      if (label.kind === "global" || label.kind === "hierarchical") {
        const points = label.kind === "global" ? globalLabelShape(ctx, label, text, spin, pen) : hierLabelShape(label.shape, spin, label.at, label.effects.height);
        ctx.builder.stroke(outline, Math.max(pen, ctx.style.minPenWidth), { kind: "polyline", points });
        bounds = pointsBounds(points);
      }
      const [dx, dy] = textOffset(ctx, label, spin, pen);
      const drawPen = effectiveTextPenWidth(label.effects, ctx.style.defaultLineWidth);
      const drawn = strokeText(ctx, textStyle, text, [label.at[0] + dx, label.at[1] + dy], textAttrs(label, drawPen));
      if (drawn) bounds = mergeBounds(bounds, drawn);
    }

    const refs = label.kind === "global" ? ctx.intersheetRefs : undefined;
    if (refs) {
      let text: string | undefined;
      const read = () => (text ??= refs.text(shown));
      // The first field is the references' own (`SCHEMATIC::RecomputeIntersheetRefs`).
      label.fields.forEach((field, index) => paintLabelField(ctx, field, read, index === 0 ? refs.show : undefined));
    } else {
      for (const field of label.fields) paintLabelField(ctx, field);
    }
    const box = mergeBounds(bounds, { minX: label.at[0], minY: label.at[1], maxX: label.at[0], maxY: label.at[1] });
    addHit(ctx, "label", key, net, { kind: "box", bounds: inflateBounds(box, pen / 2) });
  });
}
