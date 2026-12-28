import { isCopperLayer } from "@/tools/schematics/lib/kicad/board/boardLayers";
import type { BoardShape, BoardText, Dimension } from "@/tools/schematics/lib/kicad/board/boardTypes";
import { bezierPoints, circlePoints, pointsBounds, rotatePoint, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import { expandTextVariables, type VariableResolver } from "@/tools/schematics/lib/kicad/common/kicadText";
import type { StrokeType, Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { tessellateArc } from "@/tools/schematics/lib/kicad/common/parseCommon";
import { batchNet, strokeBoardPath, strokeBoardText, textStyle, type BoardPaintContext } from "@/tools/schematics/lib/render/board/boardPaintContext";
import type { LineStyle } from "@/tools/schematics/lib/render/core/dashes";
import { effectiveTextPenWidth, textBox, type StrokeTextAttributes } from "@/tools/schematics/lib/render/text/strokeText";

export type PointTransform = (p: Vec2) => Vec2;

const identity: PointTransform = (p) => p;
const ARC_ERROR = 0.005;
const ARROW_ANGLE = 27.5;

const lineStyleOf = (type: StrokeType): LineStyle => (type === "default" ? "solid" : type);

/** Rectangle and polygon edges restart the dash pattern at every corner, as in KiCad. */
function strokeEdges(ctx: BoardPaintContext, style: { layer: string; role: string; net: number }, width: number, points: Vec2[], lineStyle: LineStyle): void {
  if (lineStyle === "solid") {
    strokeBoardPath(ctx, style, width, points, "solid", true);
    return;
  }
  points.forEach((p, i) => strokeBoardPath(ctx, style, width, [p, points[(i + 1) % points.length]!], lineStyle));
}

/** `PCB_PAINTER::draw(PCB_SHAPE)`: round-capped strokes, optional fills and KiCad dashes. */
export function paintBoardShape(ctx: BoardPaintContext, shape: BoardShape, transform: PointTransform = identity): void {
  const style = { layer: shape.layer, role: shape.layer, net: shape.net !== undefined && isCopperLayer(shape.layer) ? batchNet(shape.net) : -1 };
  const lineStyle = lineStyleOf(shape.strokeType);
  const width = shape.width;
  switch (shape.kind) {
    case "line":
      strokeBoardPath(ctx, style, width, [transform(shape.start), transform(shape.end)], lineStyle);
      break;
    case "arc":
      strokeBoardPath(ctx, style, width, tessellateArc(transform(shape.start), transform(shape.mid), transform(shape.end), ARC_ERROR), lineStyle);
      break;
    case "curve":
      strokeBoardPath(ctx, style, width, bezierPoints(shape.points.map(transform)), lineStyle);
      break;
    case "circle": {
      const center = transform(shape.center);
      if (shape.fill) {
        ctx.builder.fill(style, { kind: "circle", center, radius: shape.radius + (lineStyle === "solid" ? width / 2 : 0) });
        if (lineStyle !== "solid" && width > 0) strokeBoardPath(ctx, style, width, circlePoints(center, shape.radius), lineStyle);
      } else if (lineStyle === "solid") {
        ctx.builder.stroke(style, width, { kind: "circle", center, radius: shape.radius });
      } else {
        strokeBoardPath(ctx, style, width, circlePoints(center, shape.radius), lineStyle);
      }
      break;
    }
    case "rect":
    case "poly": {
      const local: Vec2[] = shape.kind === "rect" ? [shape.start, [shape.end[0], shape.start[1]], shape.end, [shape.start[0], shape.end[1]]] : shape.points;
      const points = local.map(transform);
      if (shape.fill) ctx.builder.fill(style, { kind: "polygon", rings: [points] });
      if (width > 0) strokeEdges(ctx, style, width, points, lineStyle);
    }
  }
}

/** `BOARD_ITEM::IsSideSpecific`: copper and F./B. technical layers read correctly only from their side. */
function isSideSpecific(layer: string): boolean {
  return isCopperLayer(layer) || layer.startsWith("F.") || layer.startsWith("B.");
}

/** `PCB_TEXT::GetDrawRotation`: footprint texts that keep upright stay within (-90°, 90°]. */
export function textDrawAngle(text: BoardText): number {
  let angle = text.angle;
  if (text.keepUpright) {
    while (angle > 90) angle -= 180;
    while (angle <= -90) angle += 180;
    return angle;
  }
  return ((angle % 360) + 360) % 360;
}

/**
 * How far a knockout text's box reaches past the text: the thicker of half
 * the pen and a ninth of the text's height (`GetKnockoutTextMargin`, from
 * recollection of KiCad's source and held against no drawing of its).
 */
const knockoutMargin = (height: number, pen: number) => Math.max(pen / 2, height / 9);

/** The corners of `bounds` grown by `margin`, turned by `angle` about `origin`. */
function turnedBox(bounds: Bounds, margin: number, origin: Vec2, angle: number): Vec2[] {
  const [x0, y0, x1, y1] = [bounds.minX - margin, bounds.minY - margin, bounds.maxX + margin, bounds.maxY + margin];
  const corners: Vec2[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return corners.map((corner) => rotatePoint(corner, origin, angle));
}

/**
 * `PCB_PAINTER::draw(PCB_TEXT)` for board and footprint texts at an absolute position.
 * On the back view, texts on layers that are not side specific are re-mirrored and
 * shifted by their width so they stay readable in place.
 *
 * Knockout text is a box about the text, filled on the text's layer, with the
 * letters drawn on it in the board's background colour. KiCad cuts the
 * letters out of the box, so what lies under them shows; here the board's
 * colour does, which the import notes say. The flag was read and never
 * looked at: the text was plain letters.
 */
export function paintBoardText(ctx: BoardPaintContext, text: BoardText, position: Vec2, resolve: VariableResolver): void {
  if (text.hidden) return;
  const shown = expandTextVariables(text.text, resolve);
  if (!shown) return;
  const style = { layer: text.layer, role: text.layer, net: -1 };
  const ink = text.knockout ? { ...style, role: "background" } : style;
  const e = text.effects;
  const margin = knockoutMargin(e.height, effectiveTextPenWidth(e));
  const angle = textDrawAngle(text);
  if (text.renderCache) {
    // The glyphs are where they are drawn, turned already: their box is measured with them stood upright again.
    const upright = text.knockout ? pointsBounds(text.renderCache.flat().map((p) => rotatePoint(p, position, -angle))) : undefined;
    if (upright) ctx.builder.fill(style, { kind: "polygon", rings: [turnedBox(upright, margin, position, angle)] });
    ctx.builder.fill(textStyle(ink, e.height), { kind: "polygon", rings: text.renderCache });
    return;
  }
  const attrs: StrokeTextAttributes = {
    width: e.width,
    height: e.height,
    strokeWidth: effectiveTextPenWidth(e),
    angle,
    hJustify: e.hJustify,
    vJustify: e.vJustify,
    italic: e.italic,
    mirror: e.mirror,
    lineSpacing: e.lineSpacing,
  };
  let at = position;
  let drawn = attrs;
  if (ctx.side === "back" && !isSideSpecific(text.layer)) {
    const box = textBox(shown, position, attrs);
    const width = e.hJustify === "center" ? 0 : (e.hJustify === "right" ? -1 : 1) * (box.maxX - box.minX);
    const [dx, dy] = rotatePoint([width, 0], [0, 0], attrs.angle);
    const sign = attrs.mirror ? -1 : 1;
    at = [position[0] + sign * dx, position[1] + sign * dy];
    drawn = { ...attrs, mirror: !attrs.mirror };
  }
  if (text.knockout) ctx.builder.fill(style, { kind: "polygon", rings: [turnedBox(textBox(shown, at, drawn), margin, at, drawn.angle)] });
  strokeBoardText(ctx, ink, shown, at, drawn);
}

function unit([x, y]: Vec2): Vec2 {
  const length = Math.hypot(x, y);
  return length === 0 ? [0, 0] : [x / length, y / length];
}

const along = (p: Vec2, dir: Vec2, distance: number): Vec2 => [p[0] + dir[0] * distance, p[1] + dir[1] * distance];

/** Arrow head at `tip` pointing away from `direction` degrees (`PCB_DIMENSION_BASE::drawAnArrow`). */
function arrow(tip: Vec2, directionDegrees: number, length: number): [Vec2, Vec2][] {
  return [directionDegrees - ARROW_ANGLE, directionDegrees + ARROW_ANGLE].map((a) => {
    const rad = (a * Math.PI) / 180;
    return [tip, [tip[0] + length * Math.cos(rad), tip[1] + length * Math.sin(rad)]];
  });
}

/**
 * Lines of aligned and orthogonal dimensions with outward arrows (`updateGeometry`);
 * other dimension types are drawn as a line through their points.
 */
export function dimensionLines(dim: Dimension): [Vec2, Vec2][] {
  const [start, end] = dim.points as [Vec2, Vec2];
  if (dim.kind !== "aligned" && dim.kind !== "orthogonal") return dim.points.slice(1).map((p, i) => [dim.points[i]!, p]);
  const height = dim.height ?? 0;
  const offset = dim.extensionOffset ?? 0;
  const overshoot = dim.extensionHeight ?? 0;
  let normal: Vec2;
  let crossEnd: Vec2;
  if (dim.kind === "orthogonal") {
    normal = dim.orientation === "vertical" ? [Math.sign(height), 0] : [0, Math.sign(height)];
    crossEnd = dim.orientation === "vertical" ? [start[0] + height, end[1]] : [end[0], start[1] + height];
  } else {
    const d = unit([end[0] - start[0], end[1] - start[1]]);
    normal = height > 0 ? [-d[1], d[0]] : [d[1], -d[0]];
    crossEnd = along(end, normal, Math.abs(height));
  }
  const crossStart = along(start, normal, Math.abs(height));
  const lines: [Vec2, Vec2][] = [[along(start, normal, offset), along(start, normal, Math.abs(height) + overshoot)]];
  const toEnd: Vec2 = [end[0] - crossEnd[0], end[1] - crossEnd[1]];
  const back = unit(toEnd);
  if (back[0] !== 0 || back[1] !== 0) {
    const from = along(crossEnd, back, -overshoot);
    lines.push([from, along(from, back, Math.hypot(...toEnd) - offset + overshoot)]);
  }
  lines.push([crossStart, crossEnd]);
  const angle = (Math.atan2(crossEnd[1] - crossStart[1], crossEnd[0] - crossStart[0]) * 180) / Math.PI;
  const arrowLength = dim.arrowLength ?? 1.27;
  return [...lines, ...arrow(crossStart, angle, arrowLength), ...arrow(crossEnd, angle + 180, arrowLength)];
}

export function paintDimension(ctx: BoardPaintContext, dim: Dimension, resolve: VariableResolver): void {
  const style = { layer: dim.layer, role: dim.layer, net: -1 };
  for (const line of dimensionLines(dim)) ctx.builder.stroke(style, dim.width, { kind: "polyline", points: line });
  if (dim.text) paintBoardText(ctx, dim.text, dim.text.at, resolve);
}
