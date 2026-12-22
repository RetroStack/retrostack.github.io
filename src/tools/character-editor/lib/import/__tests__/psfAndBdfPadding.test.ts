/**
 * The PSF importer's untested half, and the padding defect it shares with BDF.
 *
 * `psfImport.test.ts` covers the PSF1 unicode table and nothing else. This
 * covers the rest of the module - version detection, both header formats,
 * glyph extraction and the conversion to characters - and pins the padding
 * defect that `plans/character-rom-editor.md` §7 describes, on both importers,
 * along with the concrete consequence rather than just the field value.
 */
import {
  detectPsfVersion,
  getDefaultPsfImportOptions,
  getPsfFontInfo,
  isValidPsfFile,
  parsePsfFont,
  psfToCharacters,
} from "../psfImport";
import { bdfToCharacters, getDefaultBdfImportOptions, parseBdfFont } from "../bdfImport";
import { characterToBytes } from "@/core/lib/rom/codec";
import { getDefaultTextImportOptions } from "../textImport";
import { fontConfig } from "../importFiles";

/** A PSF1 font: magic, mode, height, then `glyphCount` glyphs of `height` rows. */
function psf1(rows: number[][], { mode = 0x00, height = 8 } = {}): ArrayBuffer {
  const glyphCount = mode & 0x01 ? 512 : 256;
  const glyphs = new Array(glyphCount * height).fill(0);
  rows.forEach((glyph, index) => {
    glyph.forEach((row, y) => {
      glyphs[index * height + y] = row;
    });
  });
  return new Uint8Array([0x36, 0x04, mode, height, ...glyphs]).buffer;
}

/** A PSF2 font with an explicit width, which is what PSF1 cannot express. */
function psf2({ width = 5, height = 8, glyphCount = 2, flags = 0 } = {}): ArrayBuffer {
  const headerSize = 32;
  const bytesPerGlyph = Math.ceil(width / 8) * height;
  const buffer = new ArrayBuffer(headerSize + glyphCount * bytesPerGlyph);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  bytes.set([0x72, 0xb5, 0x4a, 0x86]);
  view.setUint32(4, 0, true);
  view.setUint32(8, headerSize, true);
  view.setUint32(12, flags, true);
  view.setUint32(16, glyphCount, true);
  view.setUint32(20, bytesPerGlyph, true);
  view.setUint32(24, height, true);
  view.setUint32(28, width, true);
  // One glyph with its top row fully set, so the pixels are identifiable.
  bytes[headerSize] = 0xff;
  return buffer;
}

/** A BDF whose glyphs are `width` pixels wide. */
function bdf(width: number): string {
  return `STARTFONT 2.1
FONT -test-fixed-medium-r-normal--8-80-75-75-c-80-iso10646-1
SIZE 8 75 75
FONTBOUNDINGBOX ${width} 8 0 0
CHARS 1
STARTCHAR A
ENCODING 65
DWIDTH ${width} 0
BBX ${width} 8 0 0
BITMAP
${Array(8).fill("F8").join("\n")}
ENDCHAR
ENDFONT
`;
}

describe("detecting the PSF version", () => {
  it("recognises PSF1 by its two magic bytes", () => {
    expect(detectPsfVersion(psf1([]))).toBe(1);
  });

  it("recognises PSF2 by its four magic bytes", () => {
    expect(detectPsfVersion(psf2())).toBe(2);
  });

  it("returns null for something that is not a PSF font", () => {
    expect(detectPsfVersion(new Uint8Array([0, 1, 2, 3, 4]).buffer)).toBeNull();
  });

  it("returns null for a file too short to carry a magic number", () => {
    expect(detectPsfVersion(new Uint8Array([0x36, 0x04]).buffer)).toBeNull();
  });

  it("refuses to parse a file it cannot identify", () => {
    expect(() => parsePsfFont(new Uint8Array([0, 1, 2, 3]).buffer)).toThrow(
      "Not a valid PSF font file",
    );
  });
});

describe("the PSF1 header", () => {
  it("is always eight pixels wide, which the format cannot vary", () => {
    expect(parsePsfFont(psf1([])).header.width).toBe(8);
  });

  it("takes its height from the char size byte", () => {
    expect(parsePsfFont(psf1([], { height: 16 })).header.height).toBe(16);
  });

  it("holds 256 glyphs by default", () => {
    expect(parsePsfFont(psf1([])).header.glyphCount).toBe(256);
  });

  it("holds 512 when the mode bit says so", () => {
    expect(parsePsfFont(psf1([], { mode: 0x01 })).header.glyphCount).toBe(512);
  });

  it("reports whether a unicode table follows", () => {
    expect(parsePsfFont(psf1([])).header.hasUnicodeTable).toBe(false);
    expect(parsePsfFont(psf1([], { mode: 0x02 })).header.hasUnicodeTable).toBe(true);
  });

  it("extracts the glyph bytes", () => {
    const font = parsePsfFont(psf1([[0xff, 0x81]]));
    expect([...font.glyphs[0].slice(0, 2)]).toEqual([0xff, 0x81]);
  });

  it("stops extracting when the data runs out rather than reading past the end", () => {
    // A truncated file is the realistic failure - a partial download, a
    // half-written export - and it must not produce garbage glyphs.
    const full = new Uint8Array(psf1([]));
    const font = parsePsfFont(full.slice(0, 4 + 8 * 10).buffer);
    expect(font.glyphs).toHaveLength(10);
  });
});

describe("the PSF2 header", () => {
  it("carries its own width and height", () => {
    expect(parsePsfFont(psf2({ width: 5, height: 8 })).header).toMatchObject({
      version: 2,
      width: 5,
      height: 8,
    });
  });

  it("reads the glyph count from the header", () => {
    expect(parsePsfFont(psf2({ glyphCount: 3 })).header.glyphCount).toBe(3);
  });

  it("reports its unicode table flag", () => {
    expect(parsePsfFont(psf2({ flags: 1 })).header.hasUnicodeTable).toBe(true);
  });
});

describe("describing a font to the user", () => {
  it("summarises version, dimensions and glyph count", () => {
    expect(getPsfFontInfo(parsePsfFont(psf2({ width: 5, height: 8, glyphCount: 2 })))).toEqual({
      version: 2,
      dimensions: "5x8",
      glyphCount: 2,
      hasUnicode: false,
    });
  });

  it("defaults the import range to the whole font", () => {
    const font = parsePsfFont(psf2({ glyphCount: 4, width: 5, height: 8 }));
    expect(getDefaultPsfImportOptions(font)).toMatchObject({
      targetWidth: 5,
      targetHeight: 8,
      startGlyph: 0,
      endGlyph: 3,
    });
  });

  it("falls back to 8x16 with no font to measure", () => {
    expect(getDefaultPsfImportOptions()).toMatchObject({ targetWidth: 8, targetHeight: 16 });
  });

  it.each([
    ["console.psf", true],
    ["console.psfu", true],
    ["console.bin", false],
  ])("%s is a PSF file: %s", (name, expected) => {
    expect(isValidPsfFile(new File([], name))).toBe(expected);
  });
});

describe("converting PSF glyphs to characters", () => {
  it("returns one character per glyph in the range", () => {
    const font = parsePsfFont(psf1([]));
    const options = { ...getDefaultPsfImportOptions(font), startGlyph: 0, endGlyph: 3 };

    expect(psfToCharacters(font, options).characters).toHaveLength(4);
  });

  it("turns set bits into pixels", () => {
    const font = parsePsfFont(psf1([[0xff]]));
    const options = { ...getDefaultPsfImportOptions(font), startGlyph: 0, endGlyph: 0 };

    expect(psfToCharacters(font, options).characters[0].pixels[0]).toEqual(
      new Array(8).fill(true),
    );
  });

  it("pads a range that runs past the font with blanks rather than returning a short set", () => {
    const font = parsePsfFont(psf1([]));
    const options = { ...getDefaultPsfImportOptions(font), startGlyph: 254, endGlyph: 999 };

    const { characters, importedCount } = psfToCharacters(font, options);

    // The user gets exactly the range they asked for, and `importedCount` is
    // what tells them how much of it came from the font.
    expect(characters).toHaveLength(746);
    expect(importedCount).toBe(2);
  });
});

describe("how a set made from a PSF or a BDF font is stored", () => {
  /**
   * Both formats keep a glyph's row from the top bit down and pad it on the
   * right, and that is how a new set and every other importer of fonts lay a
   * set out. These two said `left`. It showed nowhere while an export chose
   * its own layout; it is what an export starts from now.
   */
  it("every other import path defaults to right padding", () => {
    expect(getDefaultTextImportOptions().padding).toBe("right");
    expect(fontConfig({ charWidth: 5, charHeight: 8 })).toMatchObject({ padding: "right", bitDirection: "msb" });
  });

  it("is padded on the right from a PSF font", () => {
    const font = parsePsfFont(psf2({ width: 5, height: 8, glyphCount: 1 }));
    const options = { ...getDefaultPsfImportOptions(font), startGlyph: 0, endGlyph: 0 };

    expect(psfToCharacters(font, options).config).toMatchObject({ padding: "right", bitDirection: "msb" });
  });

  it("is padded on the right from a BDF font", () => {
    const font = parseBdfFont(bdf(5));
    const options = { ...getDefaultBdfImportOptions(font), startCode: 65, endCode: 65 };

    expect(bdfToCharacters(font, options).config).toMatchObject({ padding: "right", bitDirection: "msb" });
  });

  it("writes a PSF glyph narrower than a byte back as the font has it", () => {
    // The font's one glyph has its top row set: 0xff in the file, of which a
    // width of five takes the top five bits.
    const font = parsePsfFont(psf2({ width: 5, height: 8, glyphCount: 1 }));
    const options = { ...getDefaultPsfImportOptions(font), startGlyph: 0, endGlyph: 0 };
    const { characters, config } = psfToCharacters(font, options);

    expect(characters[0]!.pixels[0]).toEqual([true, true, true, true, true]);
    expect([...characterToBytes(characters[0]!, config)]).toEqual([0b11111000, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("writes a BDF glyph narrower than a byte with its pixels at the top of the byte", () => {
    const font = parseBdfFont(bdf(5));
    const options = { ...getDefaultBdfImportOptions(font), startCode: 65, endCode: 65 };
    const { characters, config } = bdfToCharacters(font, options);

    // Five lit pixels in an eight-bit row: the top five bits, where left
    // padding had them in the low five (0b00011111).
    expect(characterToBytes(characters[0]!, config)[0]).toBe(0b11111000);
  });

  it("makes no difference when the glyph fills the byte exactly", () => {
    // Which is why it was easy to miss: every 8-wide font came out the same
    // either way, and 8 wide is the common case.
    const font = parseBdfFont(bdf(8));
    const options = { ...getDefaultBdfImportOptions(font), startCode: 65, endCode: 65 };
    const { characters, config } = bdfToCharacters(font, options);

    expect(characterToBytes(characters[0]!, config)[0]).toBe(characterToBytes(characters[0]!, { ...config, padding: "left" })[0]);
  });
});
