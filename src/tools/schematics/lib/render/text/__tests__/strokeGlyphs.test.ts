/** @jest-environment node */
import { decodeGlyph, strokeGlyph } from "@/tools/schematics/lib/render/text/strokeGlyphs";

const sub = (glyph: { strokes: [number, number][][] }) => glyph.strokes.map((s) => s.map(([x, y]) => [Math.round(x * 21), Math.round(y * 21)]));

describe("decodeGlyph", () => {
  it("decodes KiCad's 'H' into three strokes with a 22/21 advance", () => {
    const glyph = decodeGlyph("G]L[LF RLPXP RX[XF");
    expect(glyph.width).toBeCloseTo(22 / 21, 12);
    expect(sub(glyph)).toEqual([
      [
        [5, 1],
        [5, -20],
      ],
      [
        [5, -10],
        [17, -10],
      ],
      [
        [17, 1],
        [17, -20],
      ],
    ]);
  });

  it("returns no strokes for the space glyph but keeps its width", () => {
    const space = strokeGlyph(0x20);
    expect(space.strokes).toEqual([]);
    expect(space.width).toBeCloseTo(16 / 21, 12);
  });
});

describe("strokeGlyph", () => {
  it("serves the compiled table for Latin letters and symbols used on schematics", () => {
    expect(sub(strokeGlyph("H".codePointAt(0)!))).toEqual(sub(decodeGlyph("G]L[LF RLPXP RX[XF")));
    for (const ch of ["Ω", "µ", "±", "°", "→", "√"]) {
      expect(strokeGlyph(ch.codePointAt(0)!).strokes.length).toBeGreaterThan(0);
    }
  });

  it("uses KiCad's fallback for unmapped codepoints and '?' beyond the table", () => {
    const fallback = strokeGlyph(0x7f);
    expect(strokeGlyph(0x0378)).toEqual(fallback);
    expect(strokeGlyph(0x4e00)).toEqual(strokeGlyph(0x3f));
    expect(strokeGlyph(0x10)).toEqual(strokeGlyph(0x3f));
  });
});
