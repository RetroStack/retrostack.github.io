/** @jest-environment node */
import { buildRomExport, defaultLayoutOptionsFor, exportFilename, romExportProblem, sourceCodeText, toRomEntries, byteLayoutMismatch, byteLayoutOf } from "@/tools/character-editor/lib/export/buildRomExport";
import { getDefaultLayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import { getDefaultAssemblyOptions, getDefaultCHeaderOptions, getDefaultPngOptions, getDefaultReferenceSheetOptions } from "@/tools/character-editor/lib/export/types";
import type { BinaryFormatOptions, FormatOptions, SourceCodeFormatOptions, WizardRomEntry } from "@/tools/character-editor/lib/export/wizardTypes";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { unzipSync } from "fflate";
import { bdfToCharacters, getDefaultBdfImportOptions, parseBdfFont } from "@/tools/character-editor/lib/import/bdfImport";
import { getDefaultPsfImportOptions, parsePsfFont, psfToCharacters } from "@/tools/character-editor/lib/import/psfImport";

const sets = new Map<string, CharacterSet>([
  ["a", createMockCharacterSet({ metadata: { name: "Alpha" }, characterCount: 4 })],
  ["b", createMockCharacterSet({ metadata: { name: "Beta" }, characterCount: 2 })],
]);
const rom = (id: string, colorIndex: number): WizardRomEntry => ({ id, name: sets.get(id)!.metadata.name, characterCount: sets.get(id)!.characters.length, size: sets.get(id)!.characters.length * 8, colorIndex, type: "character-set" });
const BINARY: BinaryFormatOptions = { format: "binary", padding: "right", bitDirection: "msb", byteOrder: "big", layoutOptions: getDefaultLayoutOptions("pack") };
const SOURCE: SourceCodeFormatOptions = {
  format: "source-code",
  language: "assembly",
  padding: "right",
  bitDirection: "msb",
  byteOrder: "big",
  cHeaderOptions: getDefaultCHeaderOptions("alpha"),
  assemblyOptions: getDefaultAssemblyOptions("alpha"),
  multiRomOutput: "combined",
};

describe("toRomEntries", () => {
  it("keeps the wizard's order, each ROM with its characters and its own colour", () => {
    const entries = toRomEntries([rom("b", 0), rom("a", 1)], sets);
    expect(entries.map((entry) => [entry.name, entry.characters.length])).toEqual([
      ["Beta", 2],
      ["Alpha", 4],
    ]);
    expect(new Set(entries.map((entry) => entry.color)).size).toBe(2);
  });
});

describe("buildRomExport", () => {
  it("packs the ROMs' bytes in order, naming the file .bin", async () => {
    const { blob, filename } = await buildRomExport([rom("a", 0), rom("b", 1)], sets, BINARY, "both");
    expect(filename).toBe("both.bin");
    expect(new Uint8Array(await blob.arrayBuffer())).toHaveLength((4 + 2) * 8);
  });

  it("downloads a truncated image at its truncated size", async () => {
    // A mirrored image cut to its target is a view over the whole ROM's bytes.
    // A blob made from that view's buffer holds all of them: the page said 16
    // bytes and the file on disk had 32.
    const layoutOptions = { mode: "mirrored", targetSize: 16, truncateToTarget: true } as const;
    const { blob } = await buildRomExport([rom("a", 0)], sets, { ...BINARY, layoutOptions }, "alpha");
    expect(blob.size).toBe(16);
  });

  /*
   * Split has a "Download as separate files (ZIP)" switch, and nothing read
   * it: on or off, the file was the sections one after another.
   */
  it("zips a split ROM's sections, one file each, when asked for separate files", async () => {
    const split = { mode: "split", wordSize: 16, byteOrder: "high-first", outputSeparateFiles: true } as const;
    const whole = new Uint8Array(await (await buildRomExport([rom("a", 0)], sets, BINARY, "alpha")).blob.arrayBuffer());

    const { blob, filename } = await buildRomExport([rom("a", 0)], sets, { ...BINARY, layoutOptions: split }, "alpha.bin");

    expect(filename).toBe("alpha.zip");
    const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(entries)).toEqual(["alpha-high.bin", "alpha-low.bin"]);
    expect([...entries["alpha-high.bin"]!]).toEqual([...whole].filter((_, index) => index % 2 === 0));
    expect([...entries["alpha-low.bin"]!]).toEqual([...whole].filter((_, index) => index % 2 === 1));
  });

  it("names a 32-bit split's four files by their byte, and keeps one .bin without the switch", async () => {
    const split = { mode: "split", wordSize: 32, byteOrder: "low-first", outputSeparateFiles: true } as const;

    const zipped = await buildRomExport([rom("a", 0)], sets, { ...BINARY, layoutOptions: split }, "alpha");
    const one = await buildRomExport([rom("a", 0)], sets, { ...BINARY, layoutOptions: { ...split, outputSeparateFiles: false } }, "alpha.zip");

    expect(Object.keys(unzipSync(new Uint8Array(await zipped.blob.arrayBuffer())))).toEqual(["alpha-byte0.bin", "alpha-byte1.bin", "alpha-byte2.bin", "alpha-byte3.bin"]);
    expect([one.filename, one.blob.size]).toEqual(["alpha.bin", 32]);
    expect(exportFilename("alpha.bin", { ...BINARY, layoutOptions: split }, 1)).toBe("alpha.zip");
  });

  it("gives source code as the text Copy copies, swapping the extension for the language", async () => {
    const { blob, filename } = await buildRomExport([rom("a", 0)], sets, SOURCE, "alpha.h");
    expect(filename).toBe("alpha.asm");
    expect(await blob.text()).toBe(sourceCodeText([sets.get("a")!], SOURCE));
  });

  it("zips one file per ROM when asked for separate files", async () => {
    const { blob, filename } = await buildRomExport([rom("a", 0), rom("b", 1)], sets, { ...SOURCE, multiRomOutput: "separate-zip" }, "both.asm");
    expect(filename).toBe("both.zip");
    expect(new Uint8Array(await blob.arrayBuffer()).slice(0, 2)).toEqual(new Uint8Array([0x50, 0x4b]));
  });

  /*
   * A console font or an X11 font could be imported and not saved: the wizard
   * had no format for either.
   */
  describe("as a font", () => {
    const PSF: FormatOptions = { format: "psf", unicodeTable: false };
    const BDF: FormatOptions = { format: "bdf", fontName: "" };
    const rowsOf = (characters: { pixels: boolean[][] }[]) => characters.map((character) => character.pixels.map((row) => row.map((on) => (on ? "#" : ".")).join("")));
    const asPsf = async (blob: Blob) => parsePsfFont(await blob.arrayBuffer());

    it("writes one set as a PSF2 font the importer reads back as that set", async () => {
      const { blob, filename } = await buildRomExport([rom("a", 0)], sets, PSF, "alpha");
      const font = await asPsf(blob);

      expect(filename).toBe("alpha.psf");
      expect(font.header).toMatchObject({ version: 2, width: 8, height: 8, glyphCount: 4, hasUnicodeTable: false });
      expect(rowsOf(psfToCharacters(font, { ...getDefaultPsfImportOptions(font), endGlyph: 3 }).characters)).toEqual(rowsOf(sets.get("a")!.characters));
    });

    it("writes the Unicode table when the options ask for it", async () => {
      const { blob } = await buildRomExport([rom("a", 0)], sets, { format: "psf", unicodeTable: true }, "alpha");

      expect((await asPsf(blob)).unicodeMap?.get(3)).toBe(3);
    });

    it("writes one set as a BDF font named after the set, or as the options name it", async () => {
      const own = await buildRomExport([rom("a", 0)], sets, BDF, "alpha");
      const named = await buildRomExport([rom("a", 0)], sets, { format: "bdf", fontName: "Mine" }, "alpha.bdf");

      expect(own.filename).toBe("alpha.bdf");
      const font = parseBdfFont(await own.blob.text());
      expect(font.name).toBe("Alpha");
      expect(rowsOf(bdfToCharacters(font, { ...getDefaultBdfImportOptions(font), endCode: 3 }).characters)).toEqual(rowsOf(sets.get("a")!.characters));
      expect(parseBdfFont(await named.blob.text()).name).toBe("Mine");
    });

    // A font file holds one font. Several ROMs are a zip of one font each, each named after its own set.
    it("zips a font to a ROM for several, each under its set's name", async () => {
      const psf = await buildRomExport([rom("a", 0), rom("b", 1)], sets, PSF, "both");
      const bdf = await buildRomExport([rom("a", 0), rom("b", 1)], sets, { format: "bdf", fontName: "Mine" }, "both.bdf");

      expect([psf.filename, bdf.filename]).toEqual(["both.zip", "both.zip"]);
      const fonts = unzipSync(new Uint8Array(await psf.blob.arrayBuffer()));
      // Named as every zip's entries are: the set's name as a file name.
      expect(Object.keys(fonts)).toEqual(["alpha.psf", "beta.psf"]);
      expect(parsePsfFont(fonts["beta.psf"]!.slice().buffer).header.glyphCount).toBe(2);
      const texts = unzipSync(new Uint8Array(await bdf.blob.arrayBuffer()));
      expect(Object.keys(texts)).toEqual(["alpha.bdf", "beta.bdf"]);
      // One name cannot be two fonts': each is its own set's.
      expect(Object.values(texts).map((text) => parseBdfFont(new TextDecoder().decode(text)).name)).toEqual(["Alpha", "Beta"]);
    });
  });

  it("refuses when none of the ROMs has loaded", async () => {
    await expect(buildRomExport([rom("a", 0)], new Map(), BINARY, "x")).rejects.toThrow("No character sets loaded");
  });
});

/*
 * The options step shows why a layout cannot be built, and Download built it
 * all the same: two 4 KB sets in 2 KB slots threw a RangeError from the byte
 * copy, or one overwrote the other. The reason is now the refusal.
 */
/*
 * The wizard's entries were typed as a character set or a raw binary, the
 * formats said which of them need character sets, and every entry was a
 * character set: nothing could put a raw binary there, and nothing would have
 * known what to write for one.
 */
describe("a raw binary among the ROMs", () => {
  const KERNAL = new Uint8Array([0xa9, 0x00, 0x8d, 0x20, 0xd0, 0x60]);
  const raw = (colorIndex: number): WizardRomEntry => ({ id: "bin-1", name: "kernal", characterCount: 0, size: KERNAL.length, colorIndex, type: "raw-binary", bytes: KERNAL });
  const bytesOf = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())];

  it("is written as its own bytes, whatever byte layout the character rows are given", async () => {
    // Bit order and padding say how a row of pixels becomes bytes. These bytes are not rows of pixels.
    const options: BinaryFormatOptions = { ...BINARY, padding: "left", bitDirection: "lsb", byteOrder: "little" };

    const { blob, filename } = await buildRomExport([raw(0)], new Map(), options, "kernal");

    expect(filename).toBe("kernal.bin");
    expect(await bytesOf(blob)).toEqual([...KERNAL]);
  });

  it("is laid out beside character sets, in the wizard's order", async () => {
    const alpha = await bytesOf((await buildRomExport([rom("a", 0)], sets, BINARY, "alpha")).blob);

    const { blob } = await buildRomExport([raw(0), rom("a", 1)], sets, BINARY, "image");

    expect(await bytesOf(blob)).toEqual([...KERNAL, ...alpha]);
  });

  it("takes its place in a slot, padded to the slot's size as a character ROM is", async () => {
    const layoutOptions = { ...defaultLayoutOptionsFor("slot", toRomEntries([raw(0)], new Map())), slotSize: 8 };

    const { blob } = await buildRomExport([raw(0)], new Map(), { ...BINARY, layoutOptions } as BinaryFormatOptions, "kernal");

    const built = await bytesOf(blob);
    expect(built).toHaveLength(8);
    expect(built.slice(0, 6)).toEqual([...KERNAL]);
  });

  it("is refused by a format that is made from character sets, naming it and the way out", async () => {
    const png: FormatOptions = { format: "png", pngOptions: getDefaultPngOptions(), multiRomOutput: "combined" };
    const refusal = '"kernal" is a raw binary, and the PNG Image format is made from character sets: choose Binary ROM, or take it out of the export';

    expect(romExportProblem([rom("a", 0), raw(1)], sets, png)).toBe(refusal);
    await expect(buildRomExport([rom("a", 0), raw(1)], sets, png, "both")).rejects.toThrow(refusal);
    // Source code and JSON are written from a set's characters too.
    expect(romExportProblem([raw(0)], new Map(), SOURCE)).toMatch(/^"kernal" is a raw binary, and the Source Code format is made from character sets:/);
    expect(romExportProblem([rom("a", 0)], sets, png)).toBeNull();
  });

  it("keeps its bytes when the entries are made for a layout", () => {
    const [entry] = toRomEntries([raw(0)], new Map());

    expect(entry).toMatchObject({ name: "kernal", size: 6, characters: [] });
    expect(entry.bytes).toBe(KERNAL);
  });
});

describe("a layout that cannot be built", () => {
  const big = new Map<string, CharacterSet>([
    ["x", createMockCharacterSet({ metadata: { name: "Big One" }, characterCount: 512 })],
    ["y", createMockCharacterSet({ metadata: { name: "Big Two" }, characterCount: 512 })],
  ]);
  const of = (id: string, colorIndex: number): WizardRomEntry => ({ id, name: big.get(id)!.metadata.name, characterCount: 512, size: 512 * 8, colorIndex, type: "character-set" });
  const both = [of("x", 0), of("y", 1)];
  const withLayout = (layoutOptions: BinaryFormatOptions["layoutOptions"]): BinaryFormatOptions => ({ ...BINARY, layoutOptions });

  it("is refused, with the reason the options step shows, when a ROM is larger than its slot", async () => {
    const slots = withLayout({ ...getDefaultLayoutOptions("slot"), slotSize: 2048 } as BinaryFormatOptions["layoutOptions"]);

    expect(romExportProblem(both, big, slots)).toBe('ROM "Big One" (4 KB) exceeds slot size (2 KB)');
    await expect(buildRomExport(both, big, slots, "both")).rejects.toThrow('ROM "Big One" (4 KB) exceeds slot size (2 KB)');
  });

  it("is refused when the layout does not take that many ROMs", async () => {
    await expect(buildRomExport([of("x", 0)], big, withLayout(getDefaultLayoutOptions("interleaved")), "one")).rejects.toThrow("Interleaved mode requires at least 2 ROMs");
    await expect(buildRomExport(both, big, withLayout(getDefaultLayoutOptions("mirrored", 4096)), "both")).rejects.toThrow("Mirrored mode supports at most 1 ROM");
  });

  it("is no concern of a layout that fits, or of a format that has none", async () => {
    const slots = withLayout({ ...getDefaultLayoutOptions("slot"), slotSize: 4096 } as BinaryFormatOptions["layoutOptions"]);

    expect(romExportProblem(both, big, slots)).toBeNull();
    expect(new Uint8Array(await (await buildRomExport(both, big, slots, "both")).blob.arrayBuffer())).toHaveLength(8192);
    expect(romExportProblem(both, big, SOURCE)).toBeNull();
  });
});

describe("the layout a mode starts with", () => {
  const entries = (sizes: number[]) => sizes.map((size, index) => ({ id: String(index), characterSetId: String(index), name: `ROM ${index}`, size, characters: [], config: sets.get("a")!.config, color: "#fff" }));

  it("gives slots the smallest size the largest ROM fits, where 2 KB would have cut it off", () => {
    expect(defaultLayoutOptionsFor("slot", entries([4096, 1024]))).toMatchObject({ mode: "slot", slotSize: 4096 });
    expect(defaultLayoutOptionsFor("slot", entries([3000, 5000]))).toMatchObject({ mode: "slot", slotSize: 8192 });
    expect(defaultLayoutOptionsFor("slot", entries([256]))).toMatchObject({ mode: "slot", slotSize: 256 });
  });

  it("leaves the other modes at their defaults", () => {
    expect(defaultLayoutOptionsFor("pack", entries([4096, 1024]))).toEqual(getDefaultLayoutOptions("pack"));
    expect(defaultLayoutOptionsFor("mirrored", entries([4096]))).toEqual(getDefaultLayoutOptions("mirrored", 4096));
  });
});

/*
 * The name a download is saved under depends on more than the format: a
 * reference sheet is a PNG unless a PDF is asked for, and several ROMs kept
 * apart are a zip. The wizard's last step worked the name out by itself, from
 * the format alone, and showed ".pdf" for a file that was saved as ".png".
 */
describe("exportFilename", () => {
  const sheet = (outputFormat: "png" | "pdf"): FormatOptions => ({
    format: "reference-sheet",
    referenceSheetOptions: { ...getDefaultReferenceSheetOptions("Sheet"), outputFormat },
  });
  const png = (multiRomOutput: "combined" | "separate-zip"): FormatOptions => ({ format: "png", pngOptions: getDefaultPngOptions(), multiRomOutput });
  const source = (language: "c-header" | "assembly", multiRomOutput: "combined" | "separate-zip"): FormatOptions => ({ ...SOURCE, language, multiRomOutput });
  const json: FormatOptions = { format: "json", prettyPrint: false, includePixelData: true, includeMetadata: true, includeConfig: true };
  const psf: FormatOptions = { format: "psf", unicodeTable: false };
  const bdf: FormatOptions = { format: "bdf", fontName: "" };

  it.each([
    ["a reference sheet, which is a PNG by default", "alpha.pdf", sheet("png"), 1, "alpha.png"],
    ["a reference sheet asked for as a PDF", "alpha", sheet("pdf"), 1, "alpha.pdf"],
    ["reference sheets of several ROMs as PNGs, which are zipped", "alpha-beta.pdf", sheet("png"), 2, "alpha-beta.zip"],
    ["reference sheets of several ROMs as one PDF", "alpha-beta", sheet("pdf"), 2, "alpha-beta.pdf"],
    ["one PNG of several ROMs", "alpha-beta", png("combined"), 2, "alpha-beta.png"],
    ["a PNG to a ROM, zipped", "alpha-beta.png", png("separate-zip"), 2, "alpha-beta.zip"],
    ["a single ROM, for which there is nothing to zip", "alpha.png", png("separate-zip"), 1, "alpha.png"],
    ["an assembly file", "alpha.h", source("assembly", "combined"), 1, "alpha.asm"],
    ["a source file to a ROM, zipped", "alpha-beta.h", source("c-header", "separate-zip"), 2, "alpha-beta.zip"],
    ["one PDF of several ROMs under a name suggested for the zip of PNG sheets", "alpha-beta.zip", sheet("pdf"), 2, "alpha-beta.pdf"],
    ["one PNG of several ROMs under a name that was a zip's", "alpha-beta.zip", png("combined"), 2, "alpha-beta.png"],
    ["one header of several ROMs under a name that was a zip's", "alpha-beta.zip", source("c-header", "combined"), 2, "alpha-beta.h"],
    ["a binary", "alpha", BINARY, 1, "alpha.bin"],
    ["a PSF font", "alpha", psf, 1, "alpha.psf"],
    ["a BDF font under a name that was a PSF's", "alpha.psf", bdf, 1, "alpha.bdf"],
    ["a font to a ROM, zipped", "alpha-beta.psf", psf, 2, "alpha-beta.zip"],
    ["one BDF font under a name that was a zip's", "alpha.zip", bdf, 1, "alpha.bdf"],
    ["JSON", "alpha", json, 1, "alpha.json"],
  ])("names %s", (_what, filename, formatOptions, romCount, expected) => {
    expect(exportFilename(filename, formatOptions, romCount)).toBe(expected);
  });

  it("is the name the file is built under", async () => {
    // The formats that build without a canvas; the wizard's own tests hold the sheets and the PNGs to it.
    const two = [rom("a", 0), rom("b", 1)];
    for (const formatOptions of [BINARY, json, source("c-header", "combined"), source("c-header", "separate-zip"), source("assembly", "separate-zip")]) {
      for (const roms of [two.slice(0, 1), two]) {
        const built = await buildRomExport(roms, sets, formatOptions, "name.h");
        expect(built.filename).toBe(exportFilename("name.h", formatOptions, roms.length));
      }
    }
  });
});

describe("byteLayoutOf", () => {
  it("is the set's own padding, bit order and byte order", () => {
    expect(byteLayoutOf({ width: 12, height: 8, padding: "left", bitDirection: "lsb", byteOrder: "little" })).toEqual({ padding: "left", bitDirection: "lsb", byteOrder: "little" });
  });

  it("is a new set's where there is no set, and big-endian where a set does not say", () => {
    expect(byteLayoutOf()).toEqual({ padding: "right", bitDirection: "msb", byteOrder: "big" });
    expect(byteLayoutOf({ width: 5, height: 7, padding: "left", bitDirection: "msb" }).byteOrder).toBe("big");
  });
});

describe("byteLayoutMismatch", () => {
  const stored = (width: number, layout: Partial<{ padding: "left" | "right"; bitDirection: "msb" | "lsb"; byteOrder: "big" | "little" }> = {}) => ({
    width,
    height: 8,
    padding: "right" as const,
    bitDirection: "msb" as const,
    ...layout,
  });

  it("names the one setting that differs", () => {
    expect(byteLayoutMismatch([stored(5), stored(5, { padding: "left" })])).toBe(
      "These ROMs are stored with different padding. The export writes all of them with the layout chosen here.",
    );
  });

  it("names all three, in a sentence", () => {
    expect(byteLayoutMismatch([stored(12), stored(12, { padding: "left", bitDirection: "lsb", byteOrder: "little" })])).toBe(
      "These ROMs are stored with different padding, bit order and byte order. The export writes all of them with the layout chosen here.",
    );
  });

  it("passes over the byte order of rows that are one byte, and takes a set that does not say for big-endian", () => {
    expect(byteLayoutMismatch([stored(8, { byteOrder: "little" }), stored(8, { byteOrder: "big" })])).toBeNull();
    expect(byteLayoutMismatch([stored(16), stored(16, { byteOrder: "big" })])).toBeNull();
    expect(byteLayoutMismatch([stored(16), stored(16, { byteOrder: "little" })])).toContain("byte order");
  });

  it("passes over the padding of a set whose rows fill their bytes, beside one whose rows do not", () => {
    expect(byteLayoutMismatch([stored(8, { padding: "left" }), stored(5, { padding: "right" })])).toBeNull();
  });

  it("has nothing to say of one ROM, or of none", () => {
    expect(byteLayoutMismatch([stored(5, { padding: "left" })])).toBeNull();
    expect(byteLayoutMismatch([])).toBeNull();
  });
});

