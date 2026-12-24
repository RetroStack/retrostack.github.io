/**
 * Sizes a file declares in its own header.
 *
 * Each importer trusted them. A file of a few dozen bytes could declare four
 * billion glyphs, a glyph a hundred thousand pixels wide or a sheet a billion
 * columns across, and the importer set about building it: a loop that never
 * ends, or an allocation the tab does not survive.
 */
import { parseBdfFont } from "@/tools/character-editor/lib/import/bdfImport";
import { readBdfFile, readPsfFile, MAX_FONT_FILE_SIZE } from "@/tools/character-editor/lib/import/importFiles";
import { getDefaultImageImportOptions, gridFitsImage, loadImageData } from "@/tools/character-editor/lib/import/imageImport";
import { parsePsfFont } from "@/tools/character-editor/lib/import/psfImport";
import { readGridMetadata } from "@/tools/character-editor/lib/export/pngMetadata";

/** A PSF2 file: the 32-byte header with the given fields, then `body`. */
function psf2(fields: { headerSize?: number; glyphs: number; bytesPerGlyph: number; height: number; width: number }, body: Uint8Array = new Uint8Array(0)) {
  const bytes = new Uint8Array(32 + body.length);
  const view = new DataView(bytes.buffer);
  bytes.set([0x72, 0xb5, 0x4a, 0x86]);
  view.setUint32(4, 0, true);
  view.setUint32(8, fields.headerSize ?? 32, true);
  view.setUint32(12, 0, true);
  view.setUint32(16, fields.glyphs, true);
  view.setUint32(20, fields.bytesPerGlyph, true);
  view.setUint32(24, fields.height, true);
  view.setUint32(28, fields.width, true);
  bytes.set(body, 32);
  return bytes.buffer;
}

// What these guard against takes minutes; the bounded work takes milliseconds, and a
// little over a second on a machine with everything else running. Five keeps the two apart.
const promptly = (run: () => void) => {
  const started = Date.now();
  run();
  expect(Date.now() - started).toBeLessThan(5000);
};

describe("a PSF file's header", () => {
  it("is refused when it declares glyphs of no bytes: four billion of them took the tab with them", () => {
    promptly(() => expect(() => parsePsfFont(psf2({ glyphs: 0xffffffff, bytesPerGlyph: 0, height: 8, width: 8 }))).toThrow(/glyph/i));
  });

  it("is refused when it declares more glyphs than any font has", () => {
    promptly(() => expect(() => parsePsfFont(psf2({ glyphs: 65_537, bytesPerGlyph: 8, height: 8, width: 8 }, new Uint8Array(64)))).toThrow(/65,537 glyphs/));
  });

  it("is refused when a glyph is larger than 256 pixels either way, or has no size", () => {
    for (const [width, height] of [[257, 8], [8, 257], [0, 8], [8, 0], [100_000, 100_000]] as const) {
      expect(() => parsePsfFont(psf2({ glyphs: 1, bytesPerGlyph: 8, height, width }, new Uint8Array(8)))).toThrow(/between 1 and 256/);
    }
  });

  it("is refused when a glyph has fewer bytes than its width and height need", () => {
    // 16 wide and 8 tall is 16 bytes; reading 8 would take the next glyph's rows for this one's.
    expect(() => parsePsfFont(psf2({ glyphs: 1, bytesPerGlyph: 8, height: 8, width: 16 }, new Uint8Array(8)))).toThrow(/16 bytes/);
  });

  it("is refused when its header runs past the end of the file, or stops short of its own fields", () => {
    expect(() => parsePsfFont(psf2({ headerSize: 4096, glyphs: 1, bytesPerGlyph: 8, height: 8, width: 8 }, new Uint8Array(8)))).toThrow(/header/i);
    expect(() => parsePsfFont(psf2({ headerSize: 8, glyphs: 1, bytesPerGlyph: 8, height: 8, width: 8 }, new Uint8Array(8)))).toThrow(/header/i);
    expect(() => parsePsfFont(new Uint8Array([0x72, 0xb5, 0x4a, 0x86, 0, 0]).buffer)).toThrow(/header/i);
  });

  it("still reads an ordinary font, and one cut short keeps the glyphs it has", () => {
    const glyphs = new Uint8Array(3 * 8).fill(0xff);
    expect(parsePsfFont(psf2({ glyphs: 3, bytesPerGlyph: 8, height: 8, width: 8 }, glyphs)).glyphs).toHaveLength(3);
    expect(parsePsfFont(psf2({ glyphs: 256, bytesPerGlyph: 8, height: 8, width: 8 }, glyphs)).glyphs).toHaveLength(3);
  });

  it("is refused in a PSF1 file whose glyphs have no height", () => {
    expect(() => parsePsfFont(new Uint8Array([0x36, 0x04, 0x00, 0x00]).buffer)).toThrow(/between 1 and 256/);
  });
});

describe("a BDF file's sizes", () => {
  const bdf = (box: string, bbx: string) =>
    ["STARTFONT 2.1", "FONT test", "SIZE 8 75 75", `FONTBOUNDINGBOX ${box}`, "CHARS 1", "STARTCHAR A", "ENCODING 65", "DWIDTH 8 0", `BBX ${bbx}`, "BITMAP", "FF", "ENDCHAR", "ENDFONT"].join("\n");

  it("are refused when a glyph's box is a hundred thousand pixels: every row of it was allocated", () => {
    promptly(() => expect(() => parseBdfFont(bdf("8 8 0 0", "100000 100000 0 0"))).toThrow(/100000x100000/));
  });

  it("are refused when the font's own box is out of range", () => {
    expect(() => parseBdfFont(bdf("100000 8 0 0", "8 1 0 0"))).toThrow(/between 1 and 256/);
    expect(() => parseBdfFont(bdf("8 -4 0 0", "8 1 0 0"))).toThrow(/between 1 and 256/);
  });

  it("still read an ordinary font, and a glyph with an empty box, as a space has", () => {
    expect(parseBdfFont(bdf("8 8 0 0", "8 1 0 0")).glyphs.get(65)?.bitmap).toHaveLength(1);
    expect(parseBdfFont(bdf("8 8 0 0", "0 0 0 0")).glyphs.has(65)).toBe(true);
  });
});

describe("what a BDF file's glyphs add up to", () => {
  // Each glyph may be 256 pixels either way, and a glyph takes forty bytes
  // of text to declare: a 5 MB file can declare a hundred thousand of them,
  // and every row of every box was allocated whether the file drew it or not.
  const header = ["STARTFONT 2.1", "FONT test", "SIZE 8 75 75", "FONTBOUNDINGBOX 8 8 0 0"];
  const glyph = (code: number, box: string) => [`STARTCHAR U${code}`, `ENCODING ${code}`, `BBX ${box}`, "BITMAP", "ENDCHAR"];

  it("is refused past 16 million pixels in all", () => {
    // 300 boxes of 256x256 is 19.7 million pixels, in a file of 15 KB. Not
    // timed: the boxes under the limit are built before the one that passes
    // it is refused, and building 16 million pixels takes what it takes.
    const lines = [...header, "CHARS 300"];
    for (let code = 0; code < 300; code++) lines.push(...glyph(code, "256 256 0 0"));
    lines.push("ENDFONT");

    expect(() => parseBdfFont(lines.join("\n"))).toThrow(/pixels in all/);
  });

  it("is refused past 65,536 glyphs", () => {
    const lines = [...header, "CHARS 65537"];
    for (let code = 0; code < 65_537; code++) lines.push(...glyph(code, "1 1 0 0"));
    lines.push("ENDFONT");

    expect(() => parseBdfFont(lines.join("\n"))).toThrow(/65,536 glyphs at most/);
  });

  it("still reads a font of many ordinary glyphs", () => {
    const lines = [...header, "CHARS 1000"];
    for (let code = 0; code < 1000; code++) lines.push(...glyph(code, "8 16 0 0"));
    lines.push("ENDFONT");

    expect(parseBdfFont(lines.join("\n")).glyphs.size).toBe(1000);
  });
});

describe("the work a BDF file can ask for", () => {
  const header = ["STARTFONT 2.1", "FONT test", "SIZE 8 75 75", "FONTBOUNDINGBOX 8 8 0 0"];

  it("does not grow with the square of the file: a glyph that never ends is read once", () => {
    // Each glyph's lines were searched to the end of the file for the line
    // that ends it. Sixty thousand glyphs with no such line is 1.8 billion
    // line reads, in a file of under a megabyte.
    const lines = [...header];
    for (let code = 0; code < 60_000; code++) lines.push(`STARTCHAR U${code}`);

    promptly(() => parseBdfFont(lines.join("\n")));
  });

  it("does not take the lines after a short bitmap for more of it", () => {
    // A glyph whose bitmap has fewer rows than its box says. The rows it
    // lacked were read from whatever came next - the next glyph's own lines,
    // some of whose letters are hex digits.
    const font = parseBdfFont(
      [
        ...header,
        "STARTCHAR A",
        "ENCODING 65",
        "BBX 8 4 0 0",
        "BITMAP",
        "FF",
        "ENDCHAR",
        "STARTCHAR B",
        "ENCODING 66",
        "BBX 8 1 0 0",
        "BITMAP",
        "81",
        "ENDCHAR",
        "ENDFONT",
      ].join("\n"),
    );

    const blank = new Array(8).fill(false);
    expect(font.glyphs.get(65)?.bitmap).toEqual([new Array(8).fill(true), blank, blank, blank]);
    expect(font.glyphs.get(66)?.bitmap).toEqual([[true, false, false, false, false, false, false, true]]);
  });

  it("reads the glyph after one it leaves out, such as one with no encoding", () => {
    const font = parseBdfFont(
      [...header, "STARTCHAR none", "ENCODING -1", "BBX 8 1 0 0", "BITMAP", "FF", "ENDCHAR", "STARTCHAR B", "ENCODING 66", "BBX 8 1 0 0", "BITMAP", "81", "ENDCHAR", "ENDFONT"].join("\n"),
    );

    expect([...font.glyphs.keys()]).toEqual([66]);
  });

  it("reads a row only as far as the glyph is wide", () => {
    const font = parseBdfFont([...header, "STARTCHAR A", "ENCODING 65", "BBX 4 1 0 0", "BITMAP", `A${"F".repeat(50_000)}`, "ENDCHAR", "ENDFONT"].join("\n"));

    expect(font.glyphs.get(65)?.bitmap).toEqual([[true, false, true, false]]);
  });
});

describe("a font file's size", () => {
  const big = (name: string) => {
    const file = new File([new Uint8Array(8)], name);
    Object.defineProperty(file, "size", { value: MAX_FONT_FILE_SIZE + 1 });
    return file;
  };

  it("is checked before a PSF or BDF file is read into memory", async () => {
    await expect(readPsfFile(big("huge.psf"))).rejects.toThrow("File too large. Maximum size is 5 MB.");
    await expect(readBdfFile(big("huge.bdf"))).rejects.toThrow("File too large. Maximum size is 5 MB.");
  });
});

describe("the grid a PNG sheet says it was exported with", () => {
  /** A PNG holding nothing but its signature and one tEXt chunk with the given metadata. */
  function pngWith(metadata: Record<string, unknown>): Uint8Array {
    const text = new TextEncoder().encode(`RetroStackCharGrid\0${JSON.stringify(metadata)}`);
    const bytes = new Uint8Array(8 + 12 + text.length);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    new DataView(bytes.buffer).setUint32(8, text.length);
    bytes.set([0x74, 0x45, 0x58, 0x74], 12);
    bytes.set(text, 16);
    return bytes;
  }
  const grid = { charWidth: 8, charHeight: 8, columns: 16, scale: 2, gridThickness: 1, lightOnDark: true, characterCount: 256 };

  it("is read when it is a grid this tool could have exported", () => {
    expect(readGridMetadata(pngWith(grid))).toEqual(grid);
  });

  it.each([
    ["a billion columns", { columns: 1e9 }],
    ["more characters than a set can have", { characterCount: 65_537 }],
    ["a scale no export uses", { scale: 65 }],
    ["a character wider than 256 pixels", { charWidth: 257 }],
    ["a character taller than 256 pixels", { charHeight: 257 }],
    ["a count that is not a whole number", { characterCount: 16.5 }],
    ["columns that are not a whole number", { columns: 2.5 }],
    ["a grid line thicker than any export draws", { gridThickness: 65 }],
  ])("is ignored when it claims %s, so the pickers are set by hand", (_what, change) => {
    expect(readGridMetadata(pngWith({ ...grid, ...change }))).toBeNull();
  });
});

describe("an image's decoded size", () => {
  // The file may be 10 MB at most, but a PNG of one colour packs tens of
  // thousands of pixels into every byte. The importer copied all of them out
  // of a canvas before anything looked at how many there were.
  const realImage = globalThis.Image;
  const realCreate = URL.createObjectURL;
  const realRevoke = URL.revokeObjectURL;
  let drawn: number;

  /** An image element that "decodes" to the given size as soon as it is given a source. */
  function imagesDecodeTo(width: number, height: number) {
    class DecodedImage {
      width = width;
      height = height;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    globalThis.Image = DecodedImage as unknown as typeof Image;
  }

  beforeEach(() => {
    drawn = 0;
    URL.createObjectURL = () => "blob:test";
    URL.revokeObjectURL = () => {};
    jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => ({
      fillStyle: "",
      fillRect: () => {},
      drawImage: () => {
        drawn += 1;
      },
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(4) }),
    })) as unknown as HTMLCanvasElement["getContext"]);
  });
  afterEach(() => {
    globalThis.Image = realImage;
    URL.createObjectURL = realCreate;
    URL.revokeObjectURL = realRevoke;
    jest.restoreAllMocks();
  });

  it("is refused past 16 million pixels, before a canvas of that size is made", async () => {
    imagesDecodeTo(20_000, 20_000);

    await expect(loadImageData(new File([new Uint8Array(8)], "huge.png", { type: "image/png" }))).rejects.toThrow(
      "The image is 20,000x20,000 pixels. The largest that can be imported is 16,777,216 pixels in all.",
    );
    expect(drawn).toBe(0);
  });

  it("is read when it is a sheet of ordinary size", async () => {
    imagesDecodeTo(1024, 512);

    await expect(loadImageData(new File([new Uint8Array(8)], "sheet.png", { type: "image/png" }))).resolves.toMatchObject({ width: 1024, height: 512 });
    expect(drawn).toBe(1);
  });
});

describe("a PNG sheet whose grid does not fit the image it came in", () => {
  // Each number in the chunk can be in range and the grid still be absurd:
  // 65,536 characters of 256x256 is four billion pixels, read out of an
  // image that has room for a handful. A sheet this tool exported is exactly
  // as large as its grid says.
  const options = (change: Partial<{ forceColumns: number; forceRows: number; charWidth: number; charHeight: number }> = {}) => ({
    ...getDefaultImageImportOptions(),
    charWidth: 8,
    charHeight: 8,
    pixelWidth: 2,
    pixelHeight: 2,
    offsetX: 1,
    offsetY: 1,
    gapX: 1,
    gapY: 1,
    forceColumns: 16,
    forceRows: 16,
    ...change,
  });
  // 16 columns of (8*2 + 1) pixels, and the line before the first: 273 each way.
  const image = { width: 273, height: 273 };

  it("is used when the image is as large as the grid", () => {
    expect(gridFitsImage(options(), image)).toBe(true);
  });

  it("is not used when the grid has more columns or rows than the image has room for", () => {
    expect(gridFitsImage(options({ forceColumns: 1024 }), image)).toBe(false);
    expect(gridFitsImage(options({ forceRows: 4096 }), image)).toBe(false);
    expect(gridFitsImage(options({ charWidth: 256, charHeight: 256 }), image)).toBe(false);
  });
});
