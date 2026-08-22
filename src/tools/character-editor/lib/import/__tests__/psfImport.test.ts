import { parsePsfFont } from "../psfImport";

/** Build a PSF1 font with a unicode table from per-glyph UTF-16 sequences. */
function psf1WithTable(glyphTable: number[][], glyphCount = 256, height = 8): ArrayBuffer {
  const header = [0x36, 0x04, 0x02, height];
  const glyphBytes = new Array(glyphCount * height).fill(0);
  const table: number[] = [];
  for (let glyph = 0; glyph < glyphCount; glyph++) {
    const entries = glyphTable[glyph] ?? [];
    for (const codepoint of [...entries, 0xffff]) {
      table.push(codepoint & 0xff, (codepoint >> 8) & 0xff);
    }
  }
  return new Uint8Array([...header, ...glyphBytes, ...table]).buffer;
}

describe("parsePsfFont PSF1 unicode table", () => {
  it("maps plain code points to their glyphs", () => {
    const font = parsePsfFont(psf1WithTable([[0x41], [0x42, 0x0392]]));

    expect(font.header.version).toBe(1);
    expect(font.unicodeMap?.get(0x41)).toBe(0);
    expect(font.unicodeMap?.get(0x42)).toBe(1);
    expect(font.unicodeMap?.get(0x0392)).toBe(1);
  });

  it("maps only the standalone code points of a glyph that also lists combining sequences", () => {
    // Glyph 0: "A", then the sequence <A, COMBINING ACUTE ACCENT> after the 0xFFFE marker.
    const font = parsePsfFont(psf1WithTable([[0x41, 0xfffe, 0x41, 0x0301], [0x42]]));

    expect(font.unicodeMap?.get(0x41)).toBe(0);
    expect(font.unicodeMap?.has(0x0301)).toBe(false);
    expect(font.unicodeMap?.get(0x42)).toBe(1);
  });

  it("stays in step with the glyph index across several sequences", () => {
    const font = parsePsfFont(
      psf1WithTable([[0x41, 0xfffe, 0x41, 0x0301, 0xfffe, 0x41, 0x0308], [0x42], [0x43, 0xfffe, 0x43, 0x0327]]),
    );

    expect(font.unicodeMap?.get(0x41)).toBe(0);
    expect(font.unicodeMap?.get(0x42)).toBe(1);
    expect(font.unicodeMap?.get(0x43)).toBe(2);
    expect(font.unicodeMap?.has(0x0308)).toBe(false);
    expect(font.unicodeMap?.has(0x0327)).toBe(false);
  });
});
