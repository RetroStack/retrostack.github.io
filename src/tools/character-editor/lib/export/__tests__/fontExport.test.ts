/**
 * Writing a character set out as a console font (PSF2) or an X11 font (BDF).
 *
 * Both could be imported and neither written, so a font brought in and
 * touched up could not go back out in its own format. Each encoder is held
 * two ways: to the format, byte by byte or line by line on a set small enough
 * to read; and to this tool's own importer, which must give back the pixels
 * that went in.
 */
import type { Character } from "@/tools/character-editor/lib/types";
import { bdfToCharacters, getDefaultBdfImportOptions, parseBdfFont } from "@/tools/character-editor/lib/import/bdfImport";
import { getDefaultPsfImportOptions, parsePsfFont, psfToCharacters } from "@/tools/character-editor/lib/import/psfImport";
import { exportToBdf } from "../bdfExport";
import { exportToPsf2 } from "../psfExport";

/** A character from rows of # and . */
const glyph = (...rows: string[]): Character => ({ pixels: rows.map((row) => [...row].map((cell) => cell === "#")) });
const rowsOf = (character: Character) => character.pixels.map((row) => row.map((on) => (on ? "#" : ".")).join(""));

/** A set where every character differs from every other: its index, in binary, down its rows. */
function numbered(count: number, width: number, height: number): Character[] {
  return Array.from({ length: count }, (_, index) => ({
    pixels: Array.from({ length: height }, (_, row) => Array.from({ length: width }, (_, col) => ((index + 1) * (row + 3) + col * 5) % 3 === 0)),
  }));
}

describe("exportToPsf2", () => {
  const TWO = [glyph("#......#", "########"), glyph("........", "#.#.#.#.")];

  it("writes the PSF2 header, then each glyph a row to a byte, leftmost pixel in the high bit", () => {
    const file = exportToPsf2(TWO, { width: 8, height: 2 });
    const view = new DataView(file.buffer, file.byteOffset, file.byteLength);

    expect([...file.subarray(0, 4)]).toEqual([0x72, 0xb5, 0x4a, 0x86]);
    // version, header size, flags, glyphs, bytes a glyph, height, width
    expect([4, 8, 12, 16, 20, 24, 28].map((at) => view.getUint32(at, true))).toEqual([0, 32, 0, 2, 2, 2, 8]);
    expect([...file.subarray(32)]).toEqual([0x81, 0xff, 0x00, 0xaa]);
  });

  it("pads a row that is not a whole number of bytes on the right", () => {
    const file = exportToPsf2([glyph("#...#", ".###.")], { width: 5, height: 2 });

    expect(new DataView(file.buffer).getUint32(20, true)).toBe(2);
    expect([...file.subarray(32)]).toEqual([0b10001000, 0b01110000]);
  });

  it("takes two bytes a row for a glyph wider than eight pixels", () => {
    const file = exportToPsf2([glyph("#..........#")], { width: 12, height: 1 });

    expect(new DataView(file.buffer).getUint32(20, true)).toBe(2);
    expect([...file.subarray(32)]).toEqual([0b10000000, 0b00010000]);
  });

  it.each([
    [8, 8, 256],
    [8, 16, 96],
    [5, 7, 64],
    [12, 16, 40],
  ])("is read back by the importer as the %ix%i set of %i characters it was", (width, height, count) => {
    const characters = numbered(count, width, height);

    const font = parsePsfFont(exportToPsf2(characters, { width, height }).buffer as ArrayBuffer);
    const read = psfToCharacters(font, { ...getDefaultPsfImportOptions(font), endGlyph: count - 1 });

    expect(font.header).toMatchObject({ version: 2, width, height, glyphCount: count, hasUnicodeTable: false });
    expect(read.characters.map(rowsOf)).toEqual(characters.map(rowsOf));
  });

  it("has no Unicode table unless asked for one, and then says each glyph is the code of its place", () => {
    const characters = numbered(200, 8, 8);

    expect(parsePsfFont(exportToPsf2(characters, { width: 8, height: 8 }).buffer as ArrayBuffer).unicodeMap).toBeUndefined();
    const tabled = parsePsfFont(exportToPsf2(characters, { width: 8, height: 8 }, { unicodeTable: true }).buffer as ArrayBuffer);

    expect(tabled.header.hasUnicodeTable).toBe(true);
    expect(tabled.unicodeMap?.size).toBe(200);
    // One byte of UTF-8 below 128 and two above: both come back as the place they were written for.
    expect([0, 65, 127, 128, 199].map((code) => tabled.unicodeMap?.get(code))).toEqual([0, 65, 127, 128, 199]);
    // And placing by that table gives the set in its own order.
    const read = psfToCharacters(tabled, { ...getDefaultPsfImportOptions(tabled), endGlyph: 199, mapping: "unicode" });
    expect(read.characters.map(rowsOf)).toEqual(characters.map(rowsOf));
  });

  it("treats a character with rows missing as blank there, and writes no file for no characters", () => {
    const file = exportToPsf2([{ pixels: [[true]] }], { width: 8, height: 2 });

    expect([...file.subarray(32)]).toEqual([0x80, 0x00]);
    expect(() => exportToPsf2([], { width: 8, height: 8 })).toThrow("There are no characters to write.");
  });
});

describe("exportToBdf", () => {
  it("writes a BDF 2.1 font: its box, its two properties, and a full-cell bitmap for every character", () => {
    const text = exportToBdf([glyph("#......#", "########"), glyph("........", "#.#.#.#.")], { width: 8, height: 2 }, { fontName: "Tiny" });

    expect(text.split("\n")).toEqual([
      "STARTFONT 2.1",
      "FONT Tiny",
      "SIZE 2 75 75",
      "FONTBOUNDINGBOX 8 2 0 0",
      "STARTPROPERTIES 2",
      "FONT_ASCENT 2",
      "FONT_DESCENT 0",
      "ENDPROPERTIES",
      "CHARS 2",
      "STARTCHAR char0",
      "ENCODING 0",
      "SWIDTH 3840 0",
      "DWIDTH 8 0",
      "BBX 8 2 0 0",
      "BITMAP",
      "81",
      "FF",
      "ENDCHAR",
      "STARTCHAR char1",
      "ENCODING 1",
      "SWIDTH 3840 0",
      "DWIDTH 8 0",
      "BBX 8 2 0 0",
      "BITMAP",
      "00",
      "AA",
      "ENDCHAR",
      "ENDFONT",
      "",
    ]);
  });

  it("pads a row to whole bytes on the right, as the format asks", () => {
    const narrow = exportToBdf([glyph("#...#")], { width: 5, height: 1 }, { fontName: "N" });
    const wide = exportToBdf([glyph("#..........#")], { width: 12, height: 1 }, { fontName: "W" });

    expect(narrow.split("\n")[15]).toBe("88");
    expect(wide.split("\n")[15]).toBe("8010");
  });

  // A FONT line is one line of one name: a name with a line break in it would start a line of its own.
  it("keeps the font's name to one printable line, and gives one where there is none", () => {
    const named = (fontName: string) => exportToBdf([glyph("#")], { width: 1, height: 1 }, { fontName }).split("\n")[1];

    expect(named("  My  Font\nSTARTCHAR x\t")).toBe("FONT My Font STARTCHAR x");
    expect(named("Tête à tête")).toBe("FONT Tête à tête");
    expect(named("   ")).toBe("FONT Untitled");
  });

  it.each([
    [8, 8, 256],
    [8, 16, 96],
    [5, 7, 64],
    [12, 16, 40],
  ])("is read back by the importer as the %ix%i set of %i characters it was", (width, height, count) => {
    const characters = numbered(count, width, height);

    const font = parseBdfFont(exportToBdf(characters, { width, height }, { fontName: "Round Trip" }));
    const read = bdfToCharacters(font, { ...getDefaultBdfImportOptions(font), endCode: count - 1 });

    expect(font.name).toBe("Round Trip");
    expect(font.boundingBox).toEqual({ width, height, xOffset: 0, yOffset: 0 });
    expect([read.importedCount, read.missingCount]).toEqual([count, 0]);
    expect(read.characters.map(rowsOf)).toEqual(characters.map(rowsOf));
    // By the boxes' own offsets too: every box is the whole cell, so nothing moves.
    const kept = bdfToCharacters(font, { ...getDefaultBdfImportOptions(font), endCode: count - 1, preserveOffset: true });
    expect(kept.characters.map(rowsOf)).toEqual(characters.map(rowsOf));
  });

  it("writes no file for no characters", () => {
    expect(() => exportToBdf([], { width: 8, height: 8 }, { fontName: "None" })).toThrow("There are no characters to write.");
  });
});
