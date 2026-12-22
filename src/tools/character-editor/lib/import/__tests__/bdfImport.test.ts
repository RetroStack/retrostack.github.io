import { parseBdfFont, bdfToCharacters, getDefaultBdfImportOptions } from "../bdfImport";

/** An 8x16 font with a 4-row descent: the baseline sits 4 rows above the bottom. */
const FONT = `STARTFONT 2.1
FONT -test-fixed-medium-r-normal--16-160-75-75-c-80-iso10646-1
SIZE 16 75 75
FONTBOUNDINGBOX 8 16 0 -4
CHARS 2
STARTCHAR A
ENCODING 65
SWIDTH 500 0
DWIDTH 8 0
BBX 8 11 0 0
BITMAP
${Array(11).fill("FF").join("\n")}
ENDCHAR
STARTCHAR g
ENCODING 103
SWIDTH 500 0
DWIDTH 8 0
BBX 8 9 0 -3
BITMAP
${Array(9).fill("FF").join("\n")}
ENDCHAR
ENDFONT
`;

function filledRows(pixels: boolean[][]): number[] {
  return pixels.map((row, index) => (row.every(Boolean) ? index : -1)).filter((index) => index >= 0);
}

describe("bdfImport", () => {
  it("parses the font bounding box and the glyph boxes", () => {
    const font = parseBdfFont(FONT);

    expect(font.boundingBox).toEqual({ width: 8, height: 16, xOffset: 0, yOffset: -4 });
    expect(font.glyphs.get(65)).toMatchObject({ name: "A", width: 8, height: 11, xOffset: 0, yOffset: 0 });
    expect(font.glyphs.get(103)).toMatchObject({ name: "g", width: 8, height: 9, xOffset: 0, yOffset: -3 });
  });

  describe("preserveOffset", () => {
    const font = parseBdfFont(FONT);
    const { characters } = bdfToCharacters(font, {
      ...getDefaultBdfImportOptions(font),
      startCode: 65,
      endCode: 103,
      centerGlyphs: false,
      preserveOffset: true,
    });
    const a = characters[0];
    const g = characters[103 - 65];

    it("places a glyph that sits on the baseline above the font's descent", () => {
      // Baseline at row 12 (16 - 4): an 11-row glyph occupies rows 1..11.
      expect(filledRows(a.pixels)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    });

    it("keeps a descender below the baseline instead of clipping it", () => {
      // 9 rows, 3 of them below the baseline: rows 6..14.
      expect(filledRows(g.pixels)).toEqual([6, 7, 8, 9, 10, 11, 12, 13, 14]);
    });
  });

  /*
   * A font's bounding box may start left of the origin: FONTBOUNDINGBOX 8 8 -1 -2
   * says its cells reach one column left of it. The y axis placed a glyph by
   * the font's box and the x axis by the glyph's own offset alone, so a glyph
   * at x offset -1 began at column -1 and lost its first column.
   */
  describe("preserveOffset, in a font whose box starts left of the origin", () => {
    const font = parseBdfFont(`STARTFONT 2.1
FONT -test-fixed-medium-r-normal--8-80-75-75-c-80-iso10646-1
SIZE 8 75 75
FONTBOUNDINGBOX 8 8 -1 -2
CHARS 2
STARTCHAR edge
ENCODING 65
SWIDTH 500 0
DWIDTH 8 0
BBX 2 2 -1 0
BITMAP
C0
C0
ENDCHAR
STARTCHAR inset
ENCODING 66
SWIDTH 500 0
DWIDTH 8 0
BBX 2 2 1 0
BITMAP
C0
C0
ENDCHAR
ENDFONT
`);
    const { characters } = bdfToCharacters(font, { ...getDefaultBdfImportOptions(font), startCode: 65, endCode: 66, centerGlyphs: false, preserveOffset: true });
    const litColumns = (pixels: boolean[][]) => [...new Set(pixels.flatMap((row) => row.flatMap((on, col) => (on ? [col] : []))))].sort();

    it("puts a glyph at the box's left edge in the cell's first column, whole", () => {
      expect(litColumns(characters[0]!.pixels)).toEqual([0, 1]);
    });

    it("puts a glyph two columns right of that edge two columns in", () => {
      expect(litColumns(characters[1]!.pixels)).toEqual([2, 3]);
    });
  });
});
