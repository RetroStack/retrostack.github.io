import {
  fileBaseName,
  fontConfig,
  fontFileProblem,
  imageConfig,
  binaryFileProblem,
  imageFileProblem,
  MAX_BINARY_FILE_SIZE,
  MAX_FONT_FILE_SIZE,
  MAX_IMAGE_FILE_SIZE,
  readBdfFile,
  readPsfFile,
  skipLeadingBytes,
  suggestedSkipBytes,
} from "@/tools/character-editor/lib/import/importFiles";
import { importedSet } from "@/tools/character-editor/lib/library/newSets";
import { gzipSync } from "fflate";

const bdf = (fontLine: string) => `STARTFONT 2.1
${fontLine}
SIZE 16 75 75
FONTBOUNDINGBOX 6 9 0 -2
CHARS 2
STARTCHAR A
ENCODING 65
BBX 6 9 0 -2
BITMAP
${Array(9).fill("FC").join("\n")}
ENDCHAR
STARTCHAR tilde
ENCODING 300
BBX 6 9 0 -2
BITMAP
${Array(9).fill("00").join("\n")}
ENDCHAR
ENDFONT
`;

/** A PSF1 font of 256 glyphs, `height` rows each. */
const psf1 = (height: number) => new Uint8Array([0x36, 0x04, 0x00, height, ...new Array(256 * height).fill(0)]);

/** A file of `size` bytes without allocating them. */
const sized = (name: string, size: number, type = "") => Object.defineProperty(new File([""], name, { type }), "size", { value: size });

describe("readBdfFile", () => {
  it("starts from the font's cell, its code range up to 255, and the family of its XLFD name", async () => {
    const read = await readBdfFile(new File([bdf("FONT -misc-fixed-medium-r-normal--9-90-75-75-c-60-iso10646-1")], "fixed.bdf"));
    expect(read.options).toEqual({ charWidth: 6, charHeight: 9, startCode: 65, endCode: 255 });
    expect(read.name).toBe("Fixed");
    expect(read.font.glyphs.size).toBe(2);
  });

  it("names a font without an XLFD name after its file", async () => {
    expect((await readBdfFile(new File([bdf("")], "Terminus.BDF"))).name).toBe("Terminus");
  });

  it("refuses a file that is not a BDF font, as the page does", async () => {
    await expect(readBdfFile(new File(["x"], "font.ttf"))).rejects.toThrow("Please select a valid BDF font file (.bdf)");
  });
});

describe("readPsfFile", () => {
  it("starts from the font's cell size and its first 256 glyphs, named after the file", async () => {
    const read = await readPsfFile(new File([psf1(14)], "Lat2-Terminus14.psfu"));
    expect(read.options).toEqual({ targetWidth: 8, targetHeight: 14, endGlyph: 255 });
    expect(read.name).toBe("Lat2-Terminus14");
  });

  it("refuses a file that is not a PSF font", async () => {
    await expect(readPsfFile(new File(["x"], "font.bdf"))).rejects.toThrow("Please select a valid PSF font file (.psf, .psfu or .psf.gz)");
  });
});

/*
 * Linux keeps its console fonts gzipped, as Lat15-Terminus16.psf.gz and
 * default8x16.psfu.gz. The importer took the name and then gave the packed
 * bytes to the parser: "Not a valid PSF font file".
 */
describe("readPsfFile, of a gzipped font", () => {
  /** A PSF1 font whose glyph 65 has its top row set, so that the glyphs read are seen to be the font's. */
  const marked = () => {
    const bytes = psf1(16);
    bytes[4 + 65 * 16] = 0xff;
    return bytes;
  };

  it("unpacks it and reads the font inside, named without either extension", async () => {
    const plain = await readPsfFile(new File([marked()], "Lat15-Terminus16.psf"));

    const read = await readPsfFile(new File([gzipSync(marked())], "Lat15-Terminus16.psf.gz"));

    expect(read.name).toBe("Lat15-Terminus16");
    expect(read.options).toEqual({ targetWidth: 8, targetHeight: 16, endGlyph: 255 });
    expect(read.font.glyphs).toEqual(plain.font.glyphs);
    expect(read.font.glyphs[65]![0]).toBe(0xff);
  });

  it("takes .psfu.gz as well, which is how the fonts with a Unicode table are shipped", async () => {
    const read = await readPsfFile(new File([gzipSync(marked())], "default8x16.psfu.gz"));

    expect(read.name).toBe("default8x16");
    expect(read.font.glyphs).toHaveLength(256);
  });

  it("goes by the bytes and not the name: a font that is not packed is read as it is", async () => {
    const read = await readPsfFile(new File([marked()], "unpacked.psf.gz"));

    expect(read.font.glyphs).toHaveLength(256);
  });

  it("refuses one that unpacks to more than a font file may be, and unpacks no further than that", async () => {
    // Twelve megabytes of zeros pack to twelve kilobytes.
    const bomb = gzipSync(new Uint8Array(12 * 1024 * 1024));
    expect(bomb.length).toBeLessThan(MAX_FONT_FILE_SIZE / 100);

    await expect(readPsfFile(new File([bomb], "huge.psf.gz"))).rejects.toThrow("File too large. Maximum size is 5 MB.");
  });

  it("says that a packed font is damaged, where it cannot be unpacked", async () => {
    const packed = gzipSync(marked());
    const cut = packed.slice(0, packed.length - 20);

    await expect(readPsfFile(new File([cut], "cut.psf.gz"))).rejects.toThrow("This gzipped PSF font is damaged and could not be unpacked.");
  });
});

/*
 * A .64c or a .prg starts with the two bytes of the address it loads at.
 * Read as part of the ROM they push every character two rows down and into
 * the next one, and the importer had no way to leave them out.
 */
describe("the bytes at a ROM file's start that are not the ROM", () => {
  it("are two for a .64c or a .prg, which start with their load address, and none for any other file", () => {
    expect(suggestedSkipBytes("chargen.64c")).toBe(2);
    expect(suggestedSkipBytes("FONT.PRG")).toBe(2);
    expect(suggestedSkipBytes("901225-01.u5")).toBe(0);
    expect(suggestedSkipBytes("font.bin")).toBe(0);
    expect(suggestedSkipBytes("64c")).toBe(0);
  });

  it("are left out of what is parsed", () => {
    const file = new Uint8Array([0x00, 0x38, 1, 2, 3, 4]).buffer;

    expect([...new Uint8Array(skipLeadingBytes(file, 2))]).toEqual([1, 2, 3, 4]);
    expect(skipLeadingBytes(file, 0)).toBe(file);
  });

  it("leave nothing when there are more of them than the file has", () => {
    expect(skipLeadingBytes(new Uint8Array(3).buffer, 10).byteLength).toBe(0);
  });
});

describe("file checks", () => {
  it("accepts a font file up to 5 MB, and says why it refuses one", () => {
    expect(fontFileProblem(sized("a.ttf", MAX_FONT_FILE_SIZE))).toBeNull();
    expect(fontFileProblem(sized("a.ttf", MAX_FONT_FILE_SIZE + 1))).toBe("File too large. Maximum size is 5 MB.");
    expect(fontFileProblem(sized("a.txt", 10))).toMatch(/^Invalid file type/);
  });

  it("accepts an image up to 10 MB, and says why it refuses one", () => {
    expect(imageFileProblem(sized("a.png", MAX_IMAGE_FILE_SIZE, "image/png"))).toBeNull();
    expect(imageFileProblem(sized("a.png", MAX_IMAGE_FILE_SIZE + 1, "image/png"))).toBe("File too large. Maximum size is 10 MB.");
    expect(imageFileProblem(sized("a.txt", 10, "text/plain"))).toMatch(/^Invalid file type/);
  });

  it("accepts a ROM dump of any name up to 1 MB, and says why it refuses a larger one", () => {
    expect(MAX_BINARY_FILE_SIZE).toBe(1024 * 1024);
    expect(binaryFileProblem(sized("901225-01.u5", MAX_BINARY_FILE_SIZE))).toBeNull();
    expect(binaryFileProblem(sized("notes.txt", 16))).toBeNull();
    expect(binaryFileProblem(sized("font.rom", MAX_BINARY_FILE_SIZE + 1))).toBe("File too large. Maximum size is 1 MB.");
  });
});

describe("configs", () => {
  it("pads font cells on the right and image cells on the left, as the built-in sets are", () => {
    expect(fontConfig({ charWidth: 6, charHeight: 8 })).toEqual({ width: 6, height: 8, padding: "right", bitDirection: "msb" });
    expect(imageConfig({ charWidth: 6, charHeight: 8 })).toEqual({ width: 6, height: 8, padding: "left", bitDirection: "msb" });
  });
});

describe("fileBaseName", () => {
  it("drops the last extension only", () => {
    expect(fileBaseName("font.v2.bin")).toBe("font.v2");
    expect(fileBaseName("README")).toBe("README");
  });
});

describe("importedSet", () => {
  it("records the importer as the origin, trims the details and credits the user without a source", () => {
    const details = { name: " Font ", description: " d ", source: " ", manufacturer: " Acme ", system: "", chip: "", locale: "", tags: ["t"] };
    const characters = [{ pixels: [[true]] }];
    const set = importedSet(details, "binary", characters, fontConfig({ charWidth: 1, charHeight: 1 }));
    expect(set.metadata).toMatchObject({ name: "Font", description: "d", source: "yourself", manufacturer: "Acme", tags: ["t"], origin: "binary", isBuiltIn: false });
    expect(set.characters).toBe(characters);
  });
});
