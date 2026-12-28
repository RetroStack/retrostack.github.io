/**
 * Decoration geometry registry.
 *
 * One entry per decoration type, holding everything the editor needs to know
 * about a shape that is not rendering: its bounding box, how to move it, and
 * how to create one from a drag gesture. The entries are plain functions with
 * no React in them, so they can be unit-tested directly and shared between the
 * state hook, the parser and the property panel.
 *
 * The registry is typed against `DecorationType`, so adding a decoration type
 * without an entry here is a compile error.
 */

import type {
  BezierControlPointPair,
  BezierDecoration,
  CircleDecoration,
  Decoration,
  DecorationBase,
  DecorationStyle,
  DecorationType,
  EllipseDecoration,
  ImageDecoration,
  LineDecoration,
  Point,
  RectangleDecoration,
  ResizeHandle,
  SerializedDecoration,
  TextDecoration,
} from "@/tools/logic/lib/types";

/** Axis-aligned bounding box in schematic coordinates. */
export interface DecorationBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The decoration interface that carries a given `type` discriminant. */
export type DecorationOfType<T extends DecorationType> = Extract<Decoration, { type: T }>;

/** Fields every decoration carries. The parser persists these once, outside the per-type entries. */
export type DecorationCommonFields = Pick<DecorationBase, "id" | "style" | "locked" | "zIndex" | "rotation" | "flipH" | "flipV">;

/** The fields that belong to one decoration type. */
export type DecorationTypeFields<D extends Decoration> = Omit<D, keyof DecorationCommonFields | "type">;

/** The per-type part of a serialized decoration. */
export type SerializedDecorationFields = Omit<SerializedDecoration, keyof DecorationCommonFields | "type">;

/**
 * Geometry entry for one decoration type. Method syntax is deliberate: it
 * keeps the per-type entries assignable to the union-typed lookup below.
 */
export interface DecorationGeometry<D extends Decoration> {
  type: D["type"];
  /** Human-readable name, used by the property panel and item list. */
  label: string;
  /** Single-character glyph used by the item list. */
  icon: string;
  /** Whether the shape encloses an area that can carry a fill colour/pattern. */
  fillable: boolean;
  /** Bounding box, as used for alignment and distribution. */
  bounds(decoration: D): DecorationBounds;
  /** The field updates that move the decoration by (dx, dy). */
  translate(decoration: D, dx: number, dy: number): Partial<D>;
  /**
   * A new decoration from a drag that started at `start` and ended at `end`.
   * `style` is copied, never referenced.
   */
  createFromDraw(start: Point, end: Point, style: DecorationStyle): Omit<D, "id">;
  /** The type-specific fields, copied for persistence. */
  serialize(decoration: D): SerializedDecorationFields;
  /** The type-specific fields read back from a file; null when a required one is missing. */
  deserialize(data: SerializedDecoration): DecorationTypeFields<D> | null;
  /**
   * The field updates for dragging `handle` by (dx, dy) from the decoration's
   * geometry at drag start. Null when the handle does not apply to the type.
   */
  resize(decoration: D, handle: ResizeHandle, dx: number, dy: number): Partial<D> | null;
}

type DecorationGeometryRegistry = {
  [T in DecorationType]: DecorationGeometry<DecorationOfType<T>>;
};

function shift(point: Point, dx: number, dy: number): Point {
  return { x: point.x + dx, y: point.y + dy };
}

function copyPoint(point: Point): Point {
  return { x: point.x, y: point.y };
}

/*
 * What a file's decoration may hold. A field was checked for being there and
 * not for what it is: a text whose "text" was an object opened, was handed to
 * React as a child, and the page's error boundary took the editor's place; a
 * width that was a string drew, and then joined with a drag's number.
 */
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isPoint = (value: unknown): value is Point => typeof value === "object" && value !== null && isNumber((value as Point).x) && isNumber((value as Point).y);
/** More points than this in one curve is not a drawing. */
const MAX_CURVE_POINTS = 10_000;
const isPointList = (value: unknown): value is Point[] => Array.isArray(value) && value.length <= MAX_CURVE_POINTS && value.every(isPoint);
const isControlPointList = (value: unknown): value is BezierControlPointPair[] =>
  Array.isArray(value) && value.length <= MAX_CURVE_POINTS && value.every((pair: unknown) => typeof pair === "object" && pair !== null && isPoint((pair as BezierControlPointPair).cp1) && isPoint((pair as BezierControlPointPair).cp2));

function boxAround(xs: number[], ys: number[]): DecorationBounds {
  // A loop, not a spread into Math.min: a spread puts every number on the stack.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const x of xs) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
  }
  for (const y of ys) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function dragExtent(start: Point, end: Point) {
  return {
    minX: Math.min(start.x, end.x),
    minY: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

/** The eight box handles: corners and edges, named by compass direction. */
const BOX_HANDLES = new Set<ResizeHandle>(["nw", "n", "ne", "e", "se", "s", "sw", "w"]);

/** Resize a position/width/height box by one of its eight handles, keeping `minSize`. */
function resizeBox(
  box: { position: Point; width: number; height: number },
  handle: ResizeHandle,
  dx: number,
  dy: number,
  minSize: number
): { position: Point; width: number; height: number } | null {
  if (!BOX_HANDLES.has(handle)) return null;
  let { x, y } = box.position;
  let { width, height } = box;
  // The west and north handles move the corner the box is placed by, and
  // may move it no further than leaves the minimum: the box was moved by the
  // whole drag and its size held afterwards, so the far edge slid along.
  if (handle.includes("w")) {
    const moved = Math.min(dx, Math.max(width - minSize, 0));
    x += moved;
    width -= moved;
  }
  if (handle.includes("e")) width += dx;
  if (handle.includes("n")) {
    const moved = Math.min(dy, Math.max(height - minSize, 0));
    y += moved;
    height -= moved;
  }
  if (handle.includes("s")) height += dy;
  return { position: { x, y }, width: Math.max(width, minSize), height: Math.max(height, minSize) };
}

/** Index from a `point-N` / `cp1-N` / `cp2-N` handle. */
function handleIndex(handle: string, prefix: string): number {
  return parseInt(handle.slice(prefix.length), 10);
}

/** Every point a bezier passes through or is pulled by, multi-segment form first. */
function bezierPoints(decoration: BezierDecoration): Point[] {
  if (decoration.points && decoration.controlPoints) {
    return [...decoration.points, ...decoration.controlPoints.flatMap((pair) => [pair.cp1, pair.cp2])];
  }
  return [decoration.start, decoration.end, decoration.controlPoint1, decoration.controlPoint2];
}

const line: DecorationGeometry<LineDecoration> = {
  type: "line",
  label: "Line",
  icon: "╱",
  fillable: false,
  bounds: (d) => boxAround([d.start.x, d.end.x], [d.start.y, d.end.y]),
  translate: (d, dx, dy) => ({ start: shift(d.start, dx, dy), end: shift(d.end, dx, dy) }),
  createFromDraw: (start, end, style) => ({ type: "line", style: { ...style }, start, end }),
  serialize: (d) => ({ start: copyPoint(d.start), end: copyPoint(d.end) }),
  deserialize: (data) => (isPoint(data.start) && isPoint(data.end) ? { start: copyPoint(data.start), end: copyPoint(data.end) } : null),
  resize: (d, handle, dx, dy) => {
    if (handle === "start") return { start: shift(d.start, dx, dy) };
    if (handle === "end") return { end: shift(d.end, dx, dy) };
    return null;
  },
};

const rectangle: DecorationGeometry<RectangleDecoration> = {
  type: "rectangle",
  label: "Rectangle",
  icon: "▢",
  fillable: true,
  bounds: (d) => ({ x: d.position.x, y: d.position.y, width: d.width, height: d.height }),
  translate: (d, dx, dy) => ({ position: shift(d.position, dx, dy) }),
  createFromDraw: (start, end, style) => {
    const { minX, minY, width, height } = dragExtent(start, end);
    return { type: "rectangle", style: { ...style }, position: { x: minX, y: minY }, width, height };
  },
  serialize: (d) => ({ position: copyPoint(d.position), width: d.width, height: d.height, cornerRadius: d.cornerRadius }),
  deserialize: (data) =>
    !isPoint(data.position) || !isNumber(data.width) || !isNumber(data.height)
      ? null
      : { position: copyPoint(data.position), width: data.width, height: data.height, cornerRadius: data.cornerRadius },
  resize: (d, handle, dx, dy) => resizeBox(d, handle, dx, dy, 10),
};

const circle: DecorationGeometry<CircleDecoration> = {
  type: "circle",
  label: "Circle",
  icon: "○",
  fillable: true,
  bounds: (d) => ({ x: d.center.x - d.radius, y: d.center.y - d.radius, width: d.radius * 2, height: d.radius * 2 }),
  translate: (d, dx, dy) => ({ center: shift(d.center, dx, dy) }),
  /*
   * Drawn from the centre outwards: the drag starts at the centre and the edge
   * follows the cursor.
   *
   * It used to halve the drag distance while still centring on the start, so
   * the shape stopped exactly half way to the pointer and every circle came out
   * a quarter of the area it was drawn at. Either model is defensible — this one
   * keeps the centre where the drag began, which is what `center: start` was
   * always saying.
   */
  createFromDraw: (start, end, style) => {
    const { width, height } = dragExtent(start, end);
    const radius = Math.sqrt(width * width + height * height);
    return { type: "circle", style: { ...style }, center: start, radius: Math.max(radius, 10) };
  },
  serialize: (d) => ({ center: copyPoint(d.center), radius: d.radius, startAngle: d.startAngle, endAngle: d.endAngle }),
  deserialize: (data) =>
    !isPoint(data.center) || !isNumber(data.radius)
      ? null
      : { center: copyPoint(data.center), radius: data.radius, startAngle: data.startAngle, endAngle: data.endAngle },
  resize: (d, handle, dx) => (handle === "radius" ? { radius: Math.max(10, d.radius + dx) } : null),
};

const ellipse: DecorationGeometry<EllipseDecoration> = {
  type: "ellipse",
  label: "Ellipse",
  icon: "◯",
  fillable: true,
  bounds: (d) => ({ x: d.center.x - d.radiusX, y: d.center.y - d.radiusY, width: d.radiusX * 2, height: d.radiusY * 2 }),
  translate: (d, dx, dy) => ({ center: shift(d.center, dx, dy) }),
  /** Centre at the drag's start, radii reaching the cursor. As for the circle. */
  createFromDraw: (start, end, style) => {
    const { width, height } = dragExtent(start, end);
    return {
      type: "ellipse",
      style: { ...style },
      center: start,
      radiusX: Math.max(width, 10),
      radiusY: Math.max(height, 10),
    };
  },
  serialize: (d) => ({ center: copyPoint(d.center), radiusX: d.radiusX, radiusY: d.radiusY, startAngle: d.startAngle, endAngle: d.endAngle }),
  deserialize: (data) =>
    !isPoint(data.center) || !isNumber(data.radiusX) || !isNumber(data.radiusY)
      ? null
      : { center: copyPoint(data.center), radiusX: data.radiusX, radiusY: data.radiusY, startAngle: data.startAngle, endAngle: data.endAngle },
  resize: (d, handle, dx, dy) => {
    if (handle === "radiusX") return { radiusX: Math.max(10, d.radiusX + dx) };
    if (handle === "radiusY") return { radiusY: Math.max(10, d.radiusY + dy) };
    return null;
  },
};

/** A text's line height, in font sizes: each line is drawn this far below the one before. */
export const TEXT_LINE_HEIGHT = 1.2;

/** The most lines of a text that are drawn as lines. A text comes from a file as it is, and each line drawn is an element. */
export const MAX_TEXT_LINES = 100;

/**
 * A text's lines, as the canvas draws them: what stands between its line
 * breaks. Past the last line drawn, the rest follows on it with spaces for
 * its breaks, which is how the whole of a text was drawn.
 */
export function textLines(text: string): string[] {
  const lines = text.split(/\r\n|\r|\n/);
  if (lines.length <= MAX_TEXT_LINES) return lines;
  return [...lines.slice(0, MAX_TEXT_LINES - 1), lines.slice(MAX_TEXT_LINES - 1).join(" ")];
}

/** How far a text's last line is below its first. */
export function textDepth(text: string, fontSize: number): number {
  return (textLines(text).length - 1) * fontSize * TEXT_LINE_HEIGHT;
}

const text: DecorationGeometry<TextDecoration> = {
  type: "text",
  label: "Text",
  icon: "T",
  fillable: false,
  // Text is not measured; this is the estimate the alignment tools have always
  // used, of its longest line and of all its lines. It was of one line as long
  // as the whole text, line breaks counted in.
  bounds: (d) => ({
    x: d.position.x,
    y: d.position.y - d.fontSize,
    width: Math.max(...textLines(d.text).map((line) => line.length)) * d.fontSize * 0.6,
    height: d.fontSize + textDepth(d.text, d.fontSize),
  }),
  translate: (d, dx, dy) => ({ position: shift(d.position, dx, dy) }),
  createFromDraw: (start, _end, style) => ({
    type: "text",
    style: { ...style },
    position: start,
    text: "Text",
    fontSize: 14,
    fontFamily: "sans-serif",
  }),
  serialize: (d) => ({
    position: copyPoint(d.position),
    text: d.text,
    fontSize: d.fontSize,
    fontFamily: d.fontFamily,
    fontWeight: d.fontWeight,
    fontStyle: d.fontStyle,
    textDecoration: d.textDecoration,
    textAnchor: d.textAnchor,
    textColor: d.textColor,
    backgroundColor: d.backgroundColor,
    borderColor: d.borderColor,
    borderWidth: d.borderWidth,
    borderStyle: d.borderStyle,
    padding: d.padding,
  }),
  // A string, empty or not: an empty one is a legal text decoration, and
  // treating it as missing made a cleared text vanish on reload.
  deserialize: (data) =>
    !isPoint(data.position) || typeof data.text !== "string" || !isNumber(data.fontSize) || typeof data.fontFamily !== "string" || !data.fontFamily
      ? null
      : {
          position: copyPoint(data.position),
          text: data.text,
          fontSize: data.fontSize,
          fontFamily: data.fontFamily,
          fontWeight: data.fontWeight,
          fontStyle: data.fontStyle,
          textDecoration: data.textDecoration,
          textAnchor: data.textAnchor,
          textColor: data.textColor,
          backgroundColor: data.backgroundColor,
          borderColor: data.borderColor,
          borderWidth: data.borderWidth,
          borderStyle: data.borderStyle,
          padding: data.padding,
        },
  // Text is sized by its font, not by handles; it only moves.
  resize: () => null,
};

const bezier: DecorationGeometry<BezierDecoration> = {
  type: "bezier",
  label: "Bezier Curve",
  icon: "∿",
  fillable: false,
  bounds: (d) => {
    const points = bezierPoints(d);
    return boxAround(points.map((p) => p.x), points.map((p) => p.y));
  },
  translate: (d, dx, dy) => ({
    start: shift(d.start, dx, dy),
    end: shift(d.end, dx, dy),
    controlPoint1: shift(d.controlPoint1, dx, dy),
    controlPoint2: shift(d.controlPoint2, dx, dy),
    ...(d.points ? { points: d.points.map((p) => shift(p, dx, dy)) } : {}),
    ...(d.controlPoints
      ? { controlPoints: d.controlPoints.map((pair) => ({ cp1: shift(pair.cp1, dx, dy), cp2: shift(pair.cp2, dx, dy) })) }
      : {}),
  }),
  createFromDraw: (start, end, style) => {
    const { width, height } = dragExtent(start, end);
    const cpOffset = Math.max(width, height) * 0.3;
    return {
      type: "bezier",
      style: { ...style },
      start,
      end,
      controlPoint1: { x: start.x + (end.x - start.x) * 0.25, y: start.y - cpOffset },
      controlPoint2: { x: start.x + (end.x - start.x) * 0.75, y: end.y - cpOffset },
    };
  },
  // Multi-segment geometry plus the two-point form, so older builds can still
  // read the file and a four-point curve does not reload as a two-point one.
  serialize: (d) => ({
    points: d.points?.map(copyPoint),
    controlPoints: d.controlPoints?.map((pair) => ({ cp1: copyPoint(pair.cp1), cp2: copyPoint(pair.cp2) })),
    start: copyPoint(d.start),
    end: copyPoint(d.end),
    controlPoint1: copyPoint(d.controlPoint1),
    controlPoint2: copyPoint(d.controlPoint2),
  }),
  deserialize: (data) =>
    !isPoint(data.start) ||
    !isPoint(data.end) ||
    !isPoint(data.controlPoint1) ||
    !isPoint(data.controlPoint2) ||
    (data.points !== undefined && !isPointList(data.points)) ||
    (data.controlPoints !== undefined && !isControlPointList(data.controlPoints))
      ? null
      : {
          start: copyPoint(data.start),
          end: copyPoint(data.end),
          controlPoint1: copyPoint(data.controlPoint1),
          controlPoint2: copyPoint(data.controlPoint2),
          points: data.points?.map(copyPoint),
          controlPoints: data.controlPoints?.map((pair) => ({ cp1: copyPoint(pair.cp1), cp2: copyPoint(pair.cp2) })),
        },
  resize: (d, handle, dx, dy) => {
    // Work on the multi-segment form; a two-point curve is one segment.
    const hasSegments = d.points && d.points.length >= 2 && d.controlPoints;
    const points: Point[] = hasSegments ? d.points!.map(copyPoint) : [copyPoint(d.start), copyPoint(d.end)];
    const controlPoints: BezierControlPointPair[] = hasSegments
      ? d.controlPoints!.map((pair) => ({ cp1: copyPoint(pair.cp1), cp2: copyPoint(pair.cp2) }))
      : [{ cp1: copyPoint(d.controlPoint1), cp2: copyPoint(d.controlPoint2) }];

    const movePoint = (index: number) => {
      if (index >= 0 && index < points.length) points[index] = shift(points[index], dx, dy);
    };
    const moveControl = (index: number, which: "cp1" | "cp2") => {
      if (index >= 0 && index < controlPoints.length) controlPoints[index][which] = shift(controlPoints[index][which], dx, dy);
    };

    if (handle === "start") movePoint(0);
    else if (handle === "end") movePoint(points.length - 1);
    else if (handle === "cp1") moveControl(0, "cp1");
    else if (handle === "cp2") moveControl(0, "cp2");
    else if (handle.startsWith("point-")) movePoint(handleIndex(handle, "point-"));
    else if (handle.startsWith("cp1-")) moveControl(handleIndex(handle, "cp1-"), "cp1");
    else if (handle.startsWith("cp2-")) moveControl(handleIndex(handle, "cp2-"), "cp2");
    else return null;

    return {
      points,
      controlPoints,
      // The two-point fields mirror the first and last anchors for older readers.
      start: points[0],
      end: points[points.length - 1],
      controlPoint1: controlPoints[0].cp1,
      controlPoint2: controlPoints[0].cp2,
    };
  },
};

const image: DecorationGeometry<ImageDecoration> = {
  type: "image",
  label: "Image",
  icon: "▣",
  fillable: false,
  bounds: (d) => ({ x: d.position.x, y: d.position.y, width: d.width, height: d.height }),
  translate: (d, dx, dy) => ({ position: shift(d.position, dx, dy) }),
  // A placeholder frame; the image itself is uploaded through the property panel.
  createFromDraw: (start, end, style) => {
    const { minX, minY, width, height } = dragExtent(start, end);
    return {
      type: "image",
      style: { ...style },
      position: { x: minX, y: minY },
      width: Math.max(width, 50),
      height: Math.max(height, 50),
      imageData: "",
      preserveAspectRatio: true,
    };
  },
  serialize: (d) => ({
    position: copyPoint(d.position),
    width: d.width,
    height: d.height,
    imageData: d.imageData,
    filename: d.filename,
    preserveAspectRatio: d.preserveAspectRatio,
    borderRadius: d.borderRadius,
  }),
  deserialize: (data) =>
    // The href must be an inline data URI: the in-app upload path only ever
    // produces those (FileReader.readAsDataURL), while a remote URL in a
    // shared file would beacon the viewer's IP to a third party on open and
    // taint the canvas during PNG/PDF export.
    //
    // Or nothing at all: a frame as the image tool draws it, before a picture
    // is chosen. That was refused with the rest, and undo, redo, Save and
    // Open all read a sheet back through here, so the frame vanished at the
    // next undo and was missing from the file.
    !isPoint(data.position) ||
    !isNumber(data.width) ||
    !isNumber(data.height) ||
    !isStoredPicture(data.imageData) ||
    (data.filename !== undefined && typeof data.filename !== "string")
      ? null
      : {
          position: copyPoint(data.position),
          width: data.width,
          height: data.height,
          imageData: data.imageData,
          filename: data.filename,
          preserveAspectRatio: data.preserveAspectRatio,
          borderRadius: data.borderRadius,
        },
  resize: (d, handle, dx, dy) => resizeBox(d, handle, dx, dy, 20),
};

/**
 * Whether an image decoration's picture is one a sheet may hold: an inline
 * data URI, or nothing yet. A remote URL is neither (see the image entry of
 * DECORATION_GEOMETRY).
 */
export function isStoredPicture(imageData: unknown): imageData is string {
  return typeof imageData === "string" && (imageData === "" || imageData.startsWith("data:image/"));
}

export const DECORATION_GEOMETRY: DecorationGeometryRegistry = {
  line,
  rectangle,
  circle,
  ellipse,
  text,
  bezier,
  image,
};

/** The geometry entry for a decoration, narrowed to its type. */
export function getDecorationGeometry<D extends Decoration>(decoration: D): DecorationGeometry<D> {
  // The registry is indexed by the same discriminant D carries; the cast only
  // restates that relationship for the compiler.
  return DECORATION_GEOMETRY[decoration.type] as unknown as DecorationGeometry<D>;
}

export function getDecorationBounds(decoration: Decoration): DecorationBounds {
  return getDecorationGeometry(decoration).bounds(decoration);
}

export function translateDecoration<D extends Decoration>(decoration: D, dx: number, dy: number): Partial<D> {
  return getDecorationGeometry(decoration).translate(decoration, dx, dy);
}

export function resizeDecoration<D extends Decoration>(decoration: D, handle: ResizeHandle, dx: number, dy: number): Partial<D> | null {
  return getDecorationGeometry(decoration).resize(decoration, handle, dx, dy);
}

/**
 * The share of a full turn an arc covers, in percent: the way round from its
 * start to its end. An end before the start is an arc through 0, which the
 * angle fields allow: (end - start) / 360 gave -67% for 300 round to 60.
 */
export function arcSpanPercent(startAngle: number, endAngle: number): number {
  const span = (((endAngle - startAngle) % 360) + 360) % 360;
  return Math.round(((span === 0 ? 360 : span) / 360) * 100);
}

/**
 * The end angle of an arc that starts at `startAngle` and covers `percent` of
 * a turn. Past 360 where it runs that far: the sheet tells the long way
 * round from the short by end - start, so the end is not brought back.
 */
export function arcEndFor(startAngle: number, percent: number): number {
  return startAngle + (percent / 100) * 360;
}

/**
 * The point a shape is turned and flipped about, as its component draws it:
 * the middle of a box or a line, the centre of a circle or an ellipse, the
 * mean of a curve's anchor points. A text is measured on the screen and has
 * none here; it has no resize handles either.
 */
export function drawnCenter(decoration: Decoration): Point | null {
  switch (decoration.type) {
    case "line":
      return { x: (decoration.start.x + decoration.end.x) / 2, y: (decoration.start.y + decoration.end.y) / 2 };
    case "rectangle":
    case "image":
      return { x: decoration.position.x + decoration.width / 2, y: decoration.position.y + decoration.height / 2 };
    case "circle":
    case "ellipse":
      return decoration.center;
    case "bezier": {
      const anchors = decoration.points && decoration.points.length >= 2 ? decoration.points : [decoration.start, decoration.end];
      return { x: anchors.reduce((sum, p) => sum + p.x, 0) / anchors.length, y: anchors.reduce((sum, p) => sum + p.y, 0) / anchors.length };
    }
    default:
      return null;
  }
}

/** Cosine and sine of a rotation in degrees, exact at the quarter turns. */
function turnOf(degrees: number): { cos: number; sin: number } {
  const quarters = (((degrees % 360) + 360) % 360) / 90;
  if (Number.isInteger(quarters)) return [{ cos: 1, sin: 0 }, { cos: 0, sin: 1 }, { cos: -1, sin: 0 }, { cos: 0, sin: -1 }][quarters];
  const angle = (degrees * Math.PI) / 180;
  return { cos: Math.cos(angle), sin: Math.sin(angle) };
}

/**
 * `resizeDecoration` for a drag measured on the sheet, on a shape that may be
 * drawn turned or flipped.
 *
 * The handles are drawn with the shape, so a rectangle turned 90 degrees has
 * its "e" handle at the bottom. The drag was applied to the shape's own box
 * as it came off the sheet: dragging that handle down changed nothing, and on
 * a flipped rectangle the handle on the visual left moved the right edge.
 *
 * Two steps. The drag is taken into the shape's own frame, the flip off and
 * then the turn. And the shape is moved so that what the handle does not hold
 * stays where it is on the sheet: a shape turns about its centre, the centre
 * moves when the shape is resized, and without the move the far side swings.
 * If the centre moves by c in the shape's frame, on the sheet it has to move
 * by c as drawn, turned and flipped; the difference is the move.
 */
export function resizeDrawnDecoration<D extends Decoration>(decoration: D, handle: ResizeHandle, dx: number, dy: number): Partial<D> | null {
  const center = drawnCenter(decoration);
  if (!center || (!decoration.rotation && !decoration.flipH && !decoration.flipV)) return resizeDecoration(decoration, handle, dx, dy);

  const { cos, sin } = turnOf(decoration.rotation ?? 0);
  const flipX = decoration.flipH ? -1 : 1;
  const flipY = decoration.flipV ? -1 : 1;
  const updates = resizeDecoration(decoration, handle, flipX * dx * cos + flipY * dy * sin, -flipX * dx * sin + flipY * dy * cos);
  if (!updates) return null;

  const resized = { ...decoration, ...updates };
  const moved = drawnCenter(resized)!;
  const shift = { x: moved.x - center.x, y: moved.y - center.y };
  const onSheet = { x: flipX * (shift.x * cos - shift.y * sin), y: flipY * (shift.x * sin + shift.y * cos) };
  if (onSheet.x === shift.x && onSheet.y === shift.y) return updates;
  return { ...updates, ...translateDecoration(resized, onSheet.x - shift.x, onSheet.y - shift.y) };
}

export function createDecorationFromDraw<T extends DecorationType>(
  type: T,
  start: Point,
  end: Point,
  style: DecorationStyle
): Omit<DecorationOfType<T>, "id"> {
  return DECORATION_GEOMETRY[type].createFromDraw(start, end, style) as Omit<DecorationOfType<T>, "id">;
}

/**
 * Where a point of the sheet lies in a shape's own coordinates: the flip and
 * the rotation the shape is drawn with, about its centre, undone.
 *
 * A shape is drawn turned and then flipped, so the flip is taken off first.
 * `rotation` is in degrees, clockwise on the screen, as SVG's rotate() has it.
 */
export function sheetToShapePoint(point: Point, center: Point, drawn: { rotation?: number; flipH?: boolean; flipV?: boolean }): Point {
  const dx = (drawn.flipH ? -1 : 1) * (point.x - center.x);
  const dy = (drawn.flipV ? -1 : 1) * (point.y - center.y);
  const angle = (-(drawn.rotation ?? 0) * Math.PI) / 180;
  return {
    x: center.x + dx * Math.cos(angle) - dy * Math.sin(angle),
    y: center.y + dx * Math.sin(angle) + dy * Math.cos(angle),
  };
}
