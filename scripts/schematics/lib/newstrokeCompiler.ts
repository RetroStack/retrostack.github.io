/**
 * TypeScript port of the composition rules in KiCad's tools/newstroke/fontconv.py,
 * compiling the CC0 Newstroke glyph libraries (.kicad_sym) plus the character list
 * into the encoded glyph strings KiCad's stroke font consumes.
 */
import { parseSexpr, SNode } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

const FONT_BASE = 9;
const FONT_SCALE = 50;
const FONT_C_BIAS = "R".charCodeAt(0);
const FONT_NEWSTROKE = " R";

/** Python's round(): half to even. */
export function pyRound(value: number): number {
  const floor = Math.floor(value);
  const diff = value - floor;
  if (diff > 0.5) return floor + 1;
  if (diff < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

export function mmToMilScaled(mm: number): number {
  return Math.floor(pyRound(mm / 0.0254 - 0.1) / FONT_SCALE);
}

const encode = (a: number, b: number) => String.fromCharCode(a + FONT_C_BIAS) + String.fromCharCode(b + FONT_C_BIAS);

/** fontconv's duplicate-point clean-up, applied once per codepoint. */
export function removeDuplicatePoints(data: string): string {
  const merged = data.replace(/(\S\S) R\1/g, "$1");
  return merged.replace(/^((?:..)*)(\S\S)\2/, "$1$2");
}

interface Point {
  x: number;
  y: number;
}

interface Transform {
  sx: number;
  sy: number;
  oy: number;
}

interface Glyph {
  name: string;
  l: number;
  r: number;
  anchors: Map<string, Point>;
  strokes: Point[][];
}

const DEFAULT_TRANSFORM: Transform = { sx: 1, sy: 1, oy: 0 };
const CAP_HEIGHT = -21;
const X_HEIGHT = -14;
const SYM_HEIGHT = -16;
const SUP_OFFSET = -13;
const SUB_OFFSET = 6;

const TRANSFORMS: Record<string, Transform> = {
  "!": { sx: -1, sy: 1, oy: 0 },
  "-": { sx: 1, sy: -1, oy: X_HEIGHT },
  "=": { sx: 1, sy: -1, oy: CAP_HEIGHT },
  "~": { sx: 1, sy: -1, oy: SYM_HEIGHT },
  "+": { sx: -1, sy: -1, oy: X_HEIGHT },
  "%": { sx: -1, sy: -1, oy: CAP_HEIGHT },
  "*": { sx: -1, sy: -1, oy: SYM_HEIGHT },
  "^": { sx: 1, sy: 1, oy: SUP_OFFSET },
  "`": { sx: -1, sy: 1, oy: SUP_OFFSET },
  ".": { sx: 1, sy: 1, oy: SUB_OFFSET },
  ",": { sx: -1, sy: 1, oy: SUB_OFFSET },
};

const fromMm = (x: number, y: number): Point => ({ x: mmToMilScaled(x), y: mmToMilScaled(-y) });
const transformPoint = (p: Point, t: Transform, ofs: Point): Point => ({ x: p.x * t.sx + ofs.x, y: p.y * t.sy + t.oy + ofs.y });

function glyphData(glyph: Glyph, t: Transform, ofs: Point): string {
  return glyph.strokes
    .map((stroke) =>
      stroke
        .map((p) => {
          const q = transformPoint(p, t, ofs);
          return encode(q.x, q.y + FONT_BASE);
        })
        .join(""),
    )
    .join(FONT_NEWSTROKE);
}

function parseGlyph(node: SNode): Glyph {
  const name = (node.str(0) ?? "").replace(/__.*$/, "");
  const anchors = new Map<string, Point>([["-", { x: 0, y: 0 }]]);
  const strokes: Point[][] = [];
  for (const unit of node.children("symbol")) {
    for (const item of unit.children()) {
      if (item.head === "polyline") {
        const pts = item.child("pts")?.children("xy") ?? [];
        strokes.push(pts.map((xy) => fromMm(xy.num(0) ?? 0, xy.num(1) ?? 0)));
      } else if (item.head === "pin") {
        const at = item.child("at");
        const point = fromMm(at?.num(0) ?? 0, at?.num(1) ?? 0);
        let pinName = item.child("name")?.str(0) ?? "~";
        if (pinName === "~") pinName = point.x <= 0 ? "P" : "S";
        anchors.set(pinName, point);
      }
    }
  }
  const p = anchors.get("P") ?? { x: 0, y: 0 };
  const s = anchors.get("S") ?? { x: 0, y: 0 };
  if (p.x > s.x) throw new Error(`P/S anchors are right-to-left in glyph ${name}`);
  return { name, l: p.x, r: s.x, anchors, strokes };
}

export function parseGlyphLibrary(text: string): Map<string, Glyph> {
  const glyphs = new Map<string, Glyph>();
  for (const node of parseSexpr(text).children("symbol")) {
    const glyph = parseGlyph(node);
    glyphs.set(glyph.name, glyph);
  }
  return glyphs;
}

interface Metrics {
  l: number;
  r: number;
}

function transformMetrics(glyph: Glyph, t: Transform, ofs: Point): Metrics {
  const a = glyph.l * t.sx + ofs.x;
  const b = glyph.r * t.sx + ofs.x;
  return { l: Math.min(a, b), r: Math.max(a, b) };
}

function unionMetrics(a: Metrics, b: Metrics): Metrics {
  if (a.l === a.r) return b;
  if (b.l === b.r) return a;
  return { l: Math.min(a.l, a.r, b.l, b.r), r: Math.max(a.l, a.r, b.l, b.r) };
}

interface SubGlyph {
  glyph: Glyph;
  transform: Transform;
  offset: Point;
}

class Composition {
  metrics: Metrics = { l: 0, r: 0 };
  parts: SubGlyph[] = [];

  append(part: SubGlyph, inMetrics = true) {
    if (inMetrics) this.metrics = unionMetrics(this.metrics, transformMetrics(part.glyph, part.transform, part.offset));
    this.parts.push(part);
  }

  data(): string {
    const glyphs = this.parts.map((p) => glyphData(p.glyph, p.transform, p.offset)).join(FONT_NEWSTROKE);
    return encode(this.metrics.l, this.metrics.r) + removeDuplicatePoints(glyphs);
  }
}

export interface CompiledFont {
  /** Encoded glyph per codepoint, starting at U+0020. */
  glyphs: string[];
  missing: string[];
}

/**
 * Compiles the character list against the glyph libraries, as fontconv.py does,
 * for codepoints in [startCodepoint, endCodepoint).
 */
export function compileNewstroke(glyphs: Map<string, Glyph>, charlist: string, startCodepoint = 0x20, endCodepoint = 0x2c00): CompiledFont {
  const byName = (name: string) => glyphs.get(name);
  const del = byName("DEL");
  const empty = byName("0");
  if (!del || !empty) throw new Error("Glyph libraries lack the DEL or 0 glyph");
  const missing = new Set<string>();
  const codepoints: Composition[] = [];
  let skip: Point = { x: 0, y: 0 };
  let skipIsInitial = true;

  const lookup = (token: string): [Glyph, Transform] => {
    const transform = TRANSFORMS[token[0] ?? ""];
    const name = transform ? token.slice(1) : token;
    const glyph = byName(name);
    if (!glyph) missing.add(name);
    return [glyph ?? del, transform ?? DEFAULT_TRANSFORM];
  };
  const newComposition = () => {
    codepoints.push(new Composition());
    skip = { x: 0, y: 0 };
    skipIsInitial = true;
  };
  const addToSkip = (dx: number) => {
    skip = { x: skip.x + dx, y: skip.y };
    skipIsInitial = false;
  };

  const parseEntry = (tokens: string[], subMetrics: boolean) => {
    const composition = codepoints[codepoints.length - 1]!;
    const baseName = tokens.pop()!;
    const [base, baseTransform] = lookup(baseName);
    if (!skipIsInitial) addToSkip(-base.l);
    composition.append({ glyph: base, transform: baseTransform, offset: skip });
    while (tokens.length > 0) {
      const [sub, subTransform] = lookup(tokens.pop()!);
      let offset = skip;
      if (tokens.length > 0) {
        const parts = tokens.pop()!.split("=");
        if (parts.length === 2) {
          const from = base.anchors.get(parts[0]!);
          const to = sub.anchors.get(parts[1]!);
          if (!from || !to) throw new Error(`Unknown anchor in ${parts.join("=")}`);
          const aFrom = transformPoint(from, baseTransform, { x: 0, y: 0 });
          const aTo = transformPoint(to, subTransform, { x: 0, y: 0 });
          offset = { x: offset.x + aFrom.x - aTo.x, y: offset.y + aFrom.y - aTo.y };
        }
      }
      composition.append({ glyph: sub, transform: subTransform, offset }, subMetrics);
    }
    addToSkip(base.r);
  };

  // Python iterates lines with their newline and strips from '#'; without '#',
  // `line[:line.find('#')]` drops the last character.
  const lines = charlist.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  for (const raw of lines) {
    if (codepoints.length >= endCodepoint) break;
    const hash = raw.indexOf("#");
    const line = hash >= 0 ? raw.slice(0, hash) : raw.slice(0, -1);
    const tokens = line.split(/\s+/).filter(Boolean).reverse();
    if (tokens.length === 0) continue;
    const cmd = tokens.pop()!;
    if (["+", "+w", "+p", "+(", "+|", "+)"].includes(cmd)) {
      if (cmd !== "+|" && cmd !== "+)") newComposition();
      try {
        parseEntry(tokens, cmd === "+w" || cmd === "+p");
      } catch (error) {
        throw new Error(`${(error as Error).message} (charlist line: ${raw.trim()})`);
      }
    } else if (cmd.startsWith("//")) {
      continue;
    } else if (cmd === "skipcodes") {
      const count = Number(tokens.pop());
      const glyph = codepoints.length - 1 < 0x9000 ? del : empty;
      for (let i = 0; i < count; i++) {
        newComposition();
        codepoints[codepoints.length - 1]!.append({ glyph, transform: DEFAULT_TRANSFORM, offset: { x: 0, y: 0 } });
      }
    } else if (cmd === "startchar") {
      const count = Number(tokens.pop());
      for (let i = 0; i < count; i++) codepoints.push(new Composition());
    } else if (cmd === "font") {
      continue;
    } else {
      throw new Error(`Invalid charlist command '${cmd}'`);
    }
  }
  return { glyphs: codepoints.slice(startCodepoint, endCodepoint).map((c) => c.data()), missing: [...missing].sort() };
}
