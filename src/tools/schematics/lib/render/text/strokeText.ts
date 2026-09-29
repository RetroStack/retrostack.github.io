import { mergeBounds, pointsBounds, rotatePoint, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { HJustify, Vec2, VJustify } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { parseMarkup, type MarkupNode } from "@/tools/schematics/lib/kicad/common/textMarkup";
import { strokeGlyph } from "@/tools/schematics/lib/render/text/strokeGlyphs";

const ITALIC_TILT = 1 / 8;
const INTER_CHAR = 0.2;
const TAB_WIDTH = 4;
const SUPER_SUB_SIZE = 0.8;
const SUPER_HEIGHT_OFFSET = 0.35;
const SUB_HEIGHT_OFFSET = 0.15;
/** `METRICS::m_InterlinePitch` times the stroke font's legacy spacing factor. */
const INTERLINE = 1.68 * 0.9583;
const OVERBAR_HEIGHT = 1.23;

export interface StrokeTextAttributes {
  /** Glyph width (KiCad size.x). */
  width: number;
  /** Glyph height (KiCad size.y). */
  height: number;
  strokeWidth: number;
  /** Degrees, counter-clockwise on screen. */
  angle: number;
  hJustify: HJustify;
  vJustify: VJustify;
  italic?: boolean;
  mirror?: boolean;
  lineSpacing?: number;
  /** Overbar position as a multiple of the glyph height (schematic `overbar_offset_ratio`). */
  overbarHeight?: number;
}

export interface StrokeTextLayout {
  /** Polylines in world coordinates, to be drawn with `strokeWidth` and round caps. */
  strokes: Vec2[][];
  /** Bounds of the stroke centre lines. */
  bounds: Bounds;
}

interface Style {
  sub: boolean;
  sup: boolean;
}

interface Accumulator {
  strokes?: Vec2[][];
  box?: Bounds;
}

const PLAIN: Style = { sub: false, sup: false };

/** Splits like `wxStringSplit`: a trailing newline does not start another line. */
function splitLines(text: string): string[] {
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** One markup-free run (`STROKE_FONT::GetTextAsGlyphs`); returns the cursor x after it. */
function layoutRun(text: string, start: Vec2, attrs: StrokeTextAttributes, style: Style, acc: Accumulator): number {
  let glyphWidth = attrs.width;
  let glyphHeight = attrs.height;
  let y = start[1];
  if (style.sub || style.sup) {
    glyphWidth *= SUPER_SUB_SIZE;
    glyphHeight *= SUPER_SUB_SIZE;
    y += style.sub ? glyphHeight * SUB_HEIGHT_OFFSET : -glyphHeight * SUPER_HEIGHT_OFFSET;
  }
  const tilt = attrs.italic ? ITALIC_TILT : 0;
  const spaceWidth = strokeGlyph(0x20).width;
  let x = start[0];
  let column = 0;
  for (const ch of text) {
    if (ch === "\t") {
      column = (Math.floor(column / TAB_WIDTH) + 1) * TAB_WIDTH - 1;
      let next = start[0] + attrs.width * (column + spaceWidth);
      while (next <= x) {
        column += TAB_WIDTH;
        next += attrs.width * TAB_WIDTH;
      }
      x = next;
    } else if (ch === " ") {
      x += glyphWidth * spaceWidth;
    } else {
      const glyph = strokeGlyph(ch.codePointAt(0)!);
      if (acc.strokes) {
        for (const stroke of glyph.strokes) {
          acc.strokes.push(stroke.map(([px, py]): Vec2 => [x + px * glyphWidth - py * glyphHeight * tilt, y + py * glyphHeight]));
        }
      }
      x += glyph.width * glyphWidth;
    }
    column++;
  }
  const endX = x - glyphWidth * INTER_CHAR;
  const endY = y + glyphHeight;
  acc.box = mergeBounds(acc.box, {
    minX: Math.min(start[0], endX),
    minY: Math.min(start[1], endY),
    maxX: Math.max(start[0], endX),
    maxY: Math.max(start[1], endY),
  });
  return x;
}

/** Walks the markup tree like KiCad's `drawMarkup`; returns the cursor x after the nodes. */
function layoutMarkup(nodes: MarkupNode[], start: Vec2, attrs: StrokeTextAttributes, style: Style, acc: Accumulator): number {
  let x = start[0];
  for (const node of nodes) {
    if (node.kind === "text") {
      x = layoutRun(node.text, [x, start[1]], attrs, style, acc);
      continue;
    }
    const from = x;
    const inner = { sub: style.sub || node.kind === "subscript", sup: style.sup || node.kind === "superscript" };
    x = layoutMarkup(node.children, [x, start[1]], attrs, inner, acc);
    if (node.kind === "overbar" && acc.strokes) {
      const trim = attrs.width * 0.1;
      const barY = start[1] - attrs.height * (attrs.overbarHeight ?? OVERBAR_HEIGHT);
      acc.strokes.push([
        [from + trim, barY],
        [x - trim, barY],
      ]);
    }
  }
  return x;
}

/**
 * Lays out text like KiCad's `FONT::Draw` with the stroke font: lines placed by
 * justification around `position`, then mirrored and rotated about it.
 */
export function layoutStrokeText(text: string, position: Vec2, attrs: StrokeTextAttributes): StrokeTextLayout {
  const lines = splitLines(text);
  const pitch = attrs.height * INTERLINE * (attrs.lineSpacing ?? 1);
  const height = attrs.height * 1.17 + (lines.length - 1) * pitch;
  // KiCad's fudge factors that keep stroke text where KiCad 6 put it.
  const offsetX = attrs.strokeWidth / 1.52;
  let offsetY = attrs.height - attrs.strokeWidth * 0.052;
  if (attrs.vJustify === "center") offsetY -= height / 2;
  else if (attrs.vJustify === "bottom") offsetY -= height;

  const strokes: Vec2[][] = [];
  lines.forEach((line, i) => {
    const local: Vec2[][] = [];
    const advance = layoutMarkup(parseMarkup(line), [0, 0], attrs, PLAIN, { strokes: local });
    const dx = attrs.hJustify === "center" ? -advance / 2 : attrs.hJustify === "right" ? -(advance + offsetX) : offsetX;
    const dy = offsetY + i * pitch;
    for (const stroke of local) {
      strokes.push(
        stroke.map(([px, py]) => {
          const x = position[0] + dx + px;
          return rotatePoint([attrs.mirror ? position[0] - (x - position[0]) : x, position[1] + dy + py], position, attrs.angle);
        }),
      );
    }
  });
  const bounds = pointsBounds(strokes.flat()) ?? { minX: position[0], minY: position[1], maxX: position[0], maxY: position[1] };
  return { strokes, bounds };
}

/**
 * `FONT::StringBoundaryLimits` for one line: markup extent inflated by 1.5 × pen
 * width on every side.
 */
export function stringBoundaryLimits(line: string, attrs: StrokeTextAttributes): Vec2 {
  const acc: Accumulator = {};
  layoutMarkup(parseMarkup(line), [0, 0], attrs, PLAIN, acc);
  const inflate = 1.5 * attrs.strokeWidth;
  const box = acc.box ?? { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  return [box.maxX - box.minX + 2 * inflate, box.maxY - box.minY + 2 * inflate];
}

/** Words of one line as `wordbreakMarkup` finds them: markup groups whole, plain text split after each space. */
function wordRuns(line: string): string[] {
  const runs: string[] = [];
  let run = "";
  for (let i = 0; i < line.length; i++) {
    if ("~_^".includes(line[i]!) && line[i + 1] === "{") {
      if (run) runs.push(run);
      let depth = 0;
      let end = i + 1;
      for (; end < line.length; end++) {
        if (line[end] === "{") depth++;
        else if (line[end] === "}" && --depth === 0) break;
      }
      runs.push(line.slice(i, end + 1));
      run = "";
      i = end;
      continue;
    }
    run += line[i];
    if (line[i] === " ") {
      runs.push(run);
      run = "";
    }
  }
  if (run) runs.push(run);
  return runs;
}

/**
 * `FONT::LinebreakText`, as text boxes wrap: breaks lines at spaces so words fit
 * `columnWidth` less the pen width. Markup never breaks, and a word wider than the
 * column keeps a line to itself.
 */
export function linebreakText(text: string, columnWidth: number, attrs: StrokeTextAttributes): string {
  const advance = (run: string) => layoutMarkup(parseMarkup(run), [0, 0], attrs, PLAIN, {});
  const spaceWidth = advance(" ");
  return splitLines(text)
    .map((line) => {
      const words: { text: string; width: number }[] = [];
      for (const run of wordRuns(line)) {
        const width = advance(run.trimEnd());
        const last = words[words.length - 1];
        if (last && !last.text.endsWith(" ")) {
          last.text += run;
          last.width += width;
        } else {
          words.push({ text: run, width });
        }
      }
      let out = "";
      let lineWidth = 0;
      let pending = "";
      let bury = false;
      for (const word of words) {
        if (pending.length > 0 && lineWidth + pending.length * spaceWidth + word.width > columnWidth - attrs.strokeWidth) {
          out += "\n";
          lineWidth = 0;
          pending = "";
          bury = true;
        }
        if (word.text === " ") {
          pending += " ";
          continue;
        }
        if (bury) bury = false;
        else {
          out += pending;
          lineWidth += pending.length * spaceWidth;
        }
        const trailing = word.text.endsWith(" ");
        out += trailing ? word.text.slice(0, -1) : word.text;
        pending = trailing ? " " : "";
        lineWidth += word.width;
      }
      return out;
    })
    .join("\n");
}

/**
 * `EDA_TEXT::GetTextBox` for all lines: the unrotated box KiCad anchors and
 * hit-tests text with. `attrs.strokeWidth` must be `effectiveTextPenWidth(text)`
 * without a default pen, as KiCad computes it there.
 */
export function textBox(text: string, position: Vec2, attrs: StrokeTextAttributes, multiline = true): Bounds {
  const lines = multiline ? splitLines(text) : [text];
  const first = lines[0] ?? text;
  const extents = stringBoundaryLimits(first, attrs);
  const fudge = extents[1] * 0.17;
  let width = extents[0];
  let height = extents[1] + fudge;
  for (const line of lines.slice(1)) width = Math.max(width, stringBoundaryLimits(line, attrs)[0]);
  height += (lines.length > 1 ? lines.length - 1 : 0) * attrs.height * INTERLINE;
  if (first.includes("~{")) height += extents[1] / 6;

  const italicOffset = attrs.italic ? attrs.height * ITALIC_TILT : 0;
  let x = position[0];
  let y = position[1];
  if (attrs.hJustify === "center") x -= (width - italicOffset) / 2;
  else if (attrs.hJustify === (attrs.mirror ? "left" : "right")) x -= width - italicOffset;
  if (attrs.vJustify === "top") y -= fudge;
  else if (attrs.vJustify === "center") y -= height / 2;
  else y += fudge - height;
  return { minX: x, minY: y, maxX: x + width, maxY: y + height };
}

/** `ClampTextPenSize`: at most 25 % (18 % when strict) of the smaller text dimension. */
export function clampTextPenSize(pen: number, size: number, strict = false): number {
  return Math.min(pen, size * (strict ? 0.18 : 0.25));
}

/**
 * `EDA_TEXT::GetEffectiveTextPenWidth`: the explicit thickness, else bold (width/5),
 * else the default pen, else width/8; clamped to the text size.
 */
export function effectiveTextPenWidth(
  text: { width: number; height: number; thickness?: number; bold?: boolean },
  defaultPen = 0,
): number {
  let pen = text.thickness ?? 0;
  if (pen <= 0) {
    if (text.bold) pen = text.width / 5;
    else pen = defaultPen > 0 ? defaultPen : text.width / 8;
  }
  return clampTextPenSize(pen, Math.min(Math.abs(text.width), Math.abs(text.height)));
}
