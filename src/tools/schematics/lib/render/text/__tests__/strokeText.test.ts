/** @jest-environment node */
import type { Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { strokeGlyph } from "@/tools/schematics/lib/render/text/strokeGlyphs";
import {
  clampTextPenSize,
  effectiveTextPenWidth,
  layoutStrokeText,
  linebreakText,
  textBox,
  type StrokeTextAttributes,
} from "@/tools/schematics/lib/render/text/strokeText";

// Expected extents are the stroke centre lines kicad-cli 9.0 wrote to its SVG export of the
// TRS-80 Model I E1 schematic. Free text is drawn at its file position plus SCH_TEXT's (0, -0.25) offset.
const NOTE: StrokeTextAttributes = { width: 1, height: 1, strokeWidth: 0.1524, angle: 0, hJustify: "left", vJustify: "bottom" };
const note = (x: number, y: number): Vec2 => [x, y - 0.25];

function expectBounds(actual: Bounds, expected: [number, number, number, number]) {
  const got = [actual.minX, actual.minY, actual.maxX, actual.maxY];
  got.forEach((value, i) => expect(Math.abs(value - expected[i]!)).toBeLessThan(0.001));
}

describe("layoutStrokeText against KiCad's SVG export", () => {
  it("anchors right/bottom text with KiCad's pen-width offsets", () => {
    const { bounds } = layoutStrokeText("0001", note(144.78, 83.185), { ...NOTE, hJustify: "right" });
    expectBounds(bounds, [141.0606, 81.8046, 144.4893, 82.8046]);
  });

  it("rotates vertical text counter-clockwise about its anchor", () => {
    const { bounds } = layoutStrokeText("0.5W", note(43.18, 64.135), { ...NOTE, angle: 90 });
    expectBounds(bounds, [42.0496, 60.4038, 43.0496, 63.5943]);
  });

  it("draws an overbar 1.23 heights above the baseline, trimmed by a tenth of the width", () => {
    const { strokes, bounds } = layoutStrokeText("~{MODESEL}", note(140.97, 133.35), NOTE);
    const bar = strokes.at(-1)!;
    expect(bar[0]![0]).toBeCloseTo(141.1702, 3);
    expect(bar[1]![0]).toBeCloseTo(147.7322, 3);
    expect(bar[0]![1]).toBeCloseTo(131.692, 3);
    expect(bar[1]![1]).toBeCloseTo(131.692, 3);
    expectBounds(bounds, [141.1702, 131.692, 147.7369, 132.9696]);
  });

  it("stacks bottom-anchored lines upwards by KiCad's interline", () => {
    const { bounds } = layoutStrokeText("Full-wave\nRectifier", note(106.68, 42.545), NOTE);
    expectBounds(bounds, [107.0182, 39.5547, 114.2087, 42.1646]);
  });

  it("ignores a trailing newline like wxStringSplit", () => {
    const text = "0 = 32 characters/line\n1 = 64 characters/line\n";
    const { bounds } = layoutStrokeText(text, note(182.245, 158.75), { ...NOTE, width: 0.8, height: 0.8 });
    expectBounds(bounds, [182.4975, 156.268, 196.6687, 158.5845]);
  });

  it("offsets thick bold text by its own pen width", () => {
    const effects = { width: 5, height: 5, thickness: 1, bold: true };
    const pen = effectiveTextPenWidth(effects, 0.1524);
    expect(pen).toBe(1);
    const { bounds } = layoutStrokeText("TRS-80 Model I", note(17.78, 22.225), { ...NOTE, ...effects, strokeWidth: pen });
    expectBounds(bounds, [18.9139, 16.311, 78.1995, 21.311]);
  });
});

describe("textBox", () => {
  // Symbol fields are drawn centred on their text box (SCH_FIELD::GetBoundingBox).
  const drawField = (text: string, at: Vec2, hJustify: "left" | "right", size: number) => {
    const attrs: StrokeTextAttributes = { width: size, height: size, strokeWidth: 0, angle: 0, hJustify, vJustify: "center" };
    const box = textBox(text, at, { ...attrs, strokeWidth: effectiveTextPenWidth(attrs) });
    const centre: Vec2 = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
    return layoutStrokeText(text, centre, { ...attrs, hJustify: "center", strokeWidth: 0.1524 }).bounds;
  };

  it("places left- and right-justified fields where KiCad draws them", () => {
    expectBounds(drawField("Z80CPU", [120.65, 52.705], "left", 1.27), [120.9426, 52.0145, 127.9577, 53.2845]);
    expectBounds(drawField("74LS367", [80.645, 57.15], "right", 1), [74.1764, 56.557, 80.4146, 57.6046]);
  });

  const ATTRS: StrokeTextAttributes = { width: 1, height: 1, strokeWidth: 0.125, angle: 0, hJustify: "left", vJustify: "top" };
  const size = (b: Bounds) => [b.maxX - b.minX, b.maxY - b.minY];

  it("grows by one interline per extra line and takes the widest line", () => {
    const [oneW, oneH] = size(textBox("AB", [0, 0], ATTRS));
    const [twoW, twoH] = size(textBox("AB\nABCD", [0, 0], ATTRS));
    expect(twoH - oneH).toBeCloseTo(1.68 * 0.9583, 9);
    expect(twoW).toBeCloseTo(size(textBox("ABCD", [0, 0], ATTRS))[0]!, 9);
    expect(twoW).toBeGreaterThan(oneW);
  });

  it("measures a newline-containing single-line text as one line", () => {
    const [, height] = size(textBox("AB\nCD", [0, 0], ATTRS, false));
    expect(height).toBeCloseTo(size(textBox("AB", [0, 0], ATTRS))[1]!, 9);
  });

  it("adds a sixth of the line height for an overbar", () => {
    const plain = size(textBox("AB", [0, 0], ATTRS))[1]!;
    expect(size(textBox("~{AB}", [0, 0], ATTRS))[1]! - plain).toBeCloseTo((1 + 3 * 0.125) / 6, 9);
  });

  it("extends mirrored left-justified text to the left of its anchor", () => {
    const box = textBox("AB", [10, 0], { ...ATTRS, mirror: true });
    expect(box.maxX).toBeCloseTo(10, 9);
    expect(textBox("AB", [10, 0], ATTRS).minX).toBeCloseTo(10, 9);
  });
});

describe("layoutStrokeText markup and spacing", () => {
  // Left/top with a zero pen puts the baseline exactly one height below the anchor.
  const BASE: StrokeTextAttributes = { width: 1, height: 1, strokeWidth: 0, angle: 0, hJustify: "left", vJustify: "top" };
  const glyphAt = (ch: string, dx: number, baseline: number, scale: number) =>
    strokeGlyph(ch.codePointAt(0)!).strokes.map((s) => s.map(([x, y]) => [dx + x * scale, baseline + y * scale]));
  const round = (strokes: number[][][]) => strokes.map((s) => s.map((p) => p.map((v) => Number(v.toFixed(9)))));

  it("draws subscripts at 80 % size, 0.15 of that size lower", () => {
    const a = strokeGlyph(0x41);
    const { strokes } = layoutStrokeText("A_{2}", [0, 0], BASE);
    expect(round(strokes.slice(a.strokes.length))).toEqual(round(glyphAt("2", a.width, 1 + 0.8 * 0.15, 0.8)));
  });

  it("draws superscripts at 80 % size, 0.35 of that size higher", () => {
    const a = strokeGlyph(0x41);
    const { strokes } = layoutStrokeText("A^{2}", [0, 0], BASE);
    expect(round(strokes.slice(a.strokes.length))).toEqual(round(glyphAt("2", a.width, 1 - 0.8 * 0.35, 0.8)));
  });

  it("slants italic glyphs by 1/8 about the baseline", () => {
    const plain = layoutStrokeText("H", [0, 0], BASE).strokes;
    const italic = layoutStrokeText("H", [0, 0], { ...BASE, italic: true }).strokes;
    expect(round(italic)).toEqual(round(plain.map((s) => s.map(([x, y]) => [x! - (y! - 1) / 8, y!]))));
  });

  it("advances a tab to the next fourth column of the run", () => {
    const tabbed = layoutStrokeText("A\tB", [0, 0], BASE).strokes;
    const b = glyphAt("B", 3 + strokeGlyph(0x20).width, 1, 1);
    expect(round(tabbed.slice(strokeGlyph(0x41).strokes.length))).toEqual(round(b));
  });

  it("mirrors about the anchor after justification", () => {
    const plain = layoutStrokeText("AB", [5, 0], BASE).strokes;
    const mirrored = layoutStrokeText("AB", [5, 0], { ...BASE, mirror: true }).strokes;
    expect(round(mirrored)).toEqual(round(plain.map((s) => s.map(([x, y]) => [10 - x!, y!]))));
  });

  it("draws nothing for empty text or empty markup groups", () => {
    expect(layoutStrokeText("", [0, 0], BASE).strokes).toEqual([]);
    expect(layoutStrokeText("~{}", [0, 0], BASE).strokes).toEqual([]);
  });
});

describe("text pen widths", () => {
  it("prefers explicit thickness, then bold, then the default pen, then width/8", () => {
    expect(effectiveTextPenWidth({ width: 2, height: 2, thickness: 0.3, bold: true }, 0.1524)).toBe(0.3);
    expect(effectiveTextPenWidth({ width: 2, height: 2, bold: true }, 0.1524)).toBeCloseTo(0.4, 12);
    expect(effectiveTextPenWidth({ width: 1.27, height: 1.27 }, 0.1524)).toBe(0.1524);
    expect(effectiveTextPenWidth({ width: 1.27, height: 1.27 })).toBeCloseTo(0.15875, 12);
  });

  it("clamps pens to a quarter of the smaller text dimension (18 % when strict)", () => {
    expect(effectiveTextPenWidth({ width: 1, height: 0.4 }, 0.1524)).toBeCloseTo(0.1, 12);
    expect(clampTextPenSize(0.5, 1)).toBe(0.25);
    expect(clampTextPenSize(0.5, 1, true)).toBe(0.18);
    expect(clampTextPenSize(0.1, 1, true)).toBe(0.1);
  });
});

describe("linebreakText", () => {
  const attrs: StrokeTextAttributes = { width: 1, height: 1, strokeWidth: 0.15, angle: 0, hJustify: "left", vJustify: "top" };
  const width = (text: string) => layoutStrokeText(text, [0, 0], attrs).bounds.maxX;

  it("keeps text that fits, and the line breaks already there", () => {
    expect(linebreakText("Character Generator", 30, attrs)).toBe("Character Generator");
    expect(linebreakText("PAL\nNTSC", 30, attrs)).toBe("PAL\nNTSC");
  });

  it("breaks at the space before the first word that would pass the column, less the pen width", () => {
    const column = width("Character") + 1;
    expect(linebreakText("Character Generator", column, attrs)).toBe("Character\nGenerator");
    expect(linebreakText("a b c d", width("a b") + 0.5, attrs)).toBe("a b\nc d");
  });

  it("gives a word wider than the column a line of its own, and never breaks inside markup", () => {
    expect(linebreakText("A Overlongword B", 3, attrs)).toBe("A\nOverlongword\nB");
    expect(linebreakText("~{CS 1} ~{CS 2}", 6, attrs)).toBe("~{CS 1}\n~{CS 2}");
  });
});
