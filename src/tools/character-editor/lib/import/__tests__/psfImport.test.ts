import { getDefaultPsfImportOptions, parsePsfFont, psfToCharacters } from "../psfImport";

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

/*
 * A console font's glyphs are in whatever order its maker chose, and its
 * Unicode table says which code each is for. The table was read, the page said
 * "Unicode table: Yes", and the import went by glyph order all the same: a
 * font not laid out in ASCII order landed its letters at the wrong codes.
 */
describe("placing glyphs by the font's Unicode table", () => {
  /** A PSF2 font of 8x8 glyphs, each a block of its own height, with a table of one code per glyph. */
  function psf2(codes: number[]): ArrayBuffer {
    const header = new Uint8Array(32);
    const view = new DataView(header.buffer);
    view.setUint32(0, 0x864ab572, true); // magic
    view.setUint32(8, 32, true); // header size
    view.setUint32(12, 1, true); // flags: has a unicode table
    view.setUint32(16, codes.length, true);
    view.setUint32(20, 8, true); // bytes per glyph
    view.setUint32(24, 8, true); // height
    view.setUint32(28, 8, true); // width
    // Glyph n has its first n + 1 rows lit, so each can be told from the others.
    const glyphs = codes.flatMap((_, glyph) => Array.from({ length: 8 }, (_, row) => (row <= glyph ? 0xff : 0x00)));
    const table = codes.flatMap((code) => [...new TextEncoder().encode(String.fromCodePoint(code)), 0xff]);
    return new Uint8Array([...header, ...glyphs, ...table]).buffer;
  }
  const litRows = (character: { pixels: boolean[][] }) => character.pixels.filter((row) => row.every(Boolean)).length;
  /** Glyph 0 is "B", glyph 1 is "A", glyph 2 is an e with an acute accent. */
  const font = () => parsePsfFont(psf2([0x42, 0x41, 0xe9]));
  const range = (startGlyph: number, endGlyph: number) => ({ ...getDefaultPsfImportOptions(font()), startGlyph, endGlyph });

  it("puts each glyph at its code, whatever its place in the font", () => {
    const { characters, importedCount, missingCount } = psfToCharacters(font(), { ...range(0x41, 0x42), mapping: "unicode" });

    // "A" is the font's second glyph and "B" its first.
    expect(characters.map(litRows)).toEqual([2, 1]);
    expect([importedCount, missingCount]).toEqual([2, 0]);
  });

  it("leaves a code the table does not have blank, and says how many there were", () => {
    const { characters, importedCount, missingCount } = psfToCharacters(font(), { ...range(0x40, 0x43), mapping: "unicode" });

    expect(characters.map(litRows)).toEqual([0, 2, 1, 0]);
    expect([importedCount, missingCount]).toEqual([2, 2]);
  });

  it("reaches a code past the font's glyph count", () => {
    const { characters } = psfToCharacters(font(), { ...range(0xe9, 0xe9), mapping: "unicode" });

    expect(characters.map(litRows)).toEqual([3]);
  });

  it("goes by the glyphs' order unless asked, as it always has", () => {
    const byOrder = psfToCharacters(font(), range(0, 2));

    expect(byOrder.characters.map(litRows)).toEqual([1, 2, 3]);
    expect(byOrder.missingCount).toBe(0);
    expect(psfToCharacters(font(), { ...range(0, 2), mapping: "glyph-index" }).characters.map(litRows)).toEqual([1, 2, 3]);
  });

  it("leaves every code blank for a font that has no table", () => {
    const plain = font();
    delete plain.unicodeMap;

    const { characters, missingCount } = psfToCharacters(plain, { ...range(0x41, 0x42), mapping: "unicode" });

    expect(characters.map(litRows)).toEqual([0, 0]);
    expect(missingCount).toBe(2);
  });
});
