import font from "@/tools/schematics/lib/render/text/newstrokeGlyphs.json";

const STROKE_FONT_SCALE = 1 / 21;
const FONT_OFFSET = -8;
const BIAS = "R".charCodeAt(0);

/** A decoded glyph in units of the font size; y is down, baseline near +1/21. */
export interface StrokeGlyph {
  /** Advance width. */
  width: number;
  strokes: [number, number][][];
}

interface GlyphTable {
  firstCodepoint: number;
  fallback: string;
  glyphs: (string | null)[];
}

const table = font as GlyphTable;
const cache = new Map<number, StrokeGlyph>();

/** Decodes KiCad's encoded glyph string (`STROKE_FONT::loadNewStrokeFont`). */
export function decodeGlyph(data: string): StrokeGlyph {
  const startX = (data.charCodeAt(0) - BIAS) * STROKE_FONT_SCALE;
  const endX = (data.charCodeAt(1) - BIAS) * STROKE_FONT_SCALE;
  const strokes: [number, number][][] = [];
  let current: [number, number][] = [];
  for (let i = 2; i + 1 < data.length; i += 2) {
    if (data[i] === " " && data[i + 1] === "R") {
      if (current.length > 0) strokes.push(current);
      current = [];
      continue;
    }
    current.push([
      (data.charCodeAt(i) - BIAS) * STROKE_FONT_SCALE - startX,
      (data.charCodeAt(i + 1) - BIAS + FONT_OFFSET) * STROKE_FONT_SCALE,
    ]);
  }
  if (current.length > 0) strokes.push(current);
  return { width: endX - startX, strokes };
}

function encodedFor(codepoint: number): string {
  const index = codepoint - table.firstCodepoint;
  if (codepoint < table.firstCodepoint || index >= table.glyphs.length) {
    return codepoint === 0x3f ? table.fallback : encodedFor(0x3f);
  }
  return table.glyphs[index] ?? table.fallback;
}

/** Glyph for a codepoint; unmapped codepoints get KiCad's fallback box, out-of-range ones '?'. */
export function strokeGlyph(codepoint: number): StrokeGlyph {
  let glyph = cache.get(codepoint);
  if (!glyph) {
    glyph = decodeGlyph(encodedFor(codepoint));
    cache.set(codepoint, glyph);
  }
  return glyph;
}
