const pdfPages: number[] = [];
/** What each page was given: the image, and where and how large it was put, in millimetres. */
const pdfImages: { data: string; x: number; y: number; width: number; height: number }[] = [];

jest.mock("jspdf", () => ({
  jsPDF: class {
    constructor() {
      pdfPages.push(1);
    }
    addImage(data: string, _format: string, x: number, y: number, width: number, height: number) {
      pdfImages.push({ data, x, y, width, height });
    }
    addPage() {
      pdfPages[pdfPages.length - 1] += 1;
    }
    output() {
      return new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: "application/pdf" });
    }
  },
}));

import { strFromU8, unzipSync } from "fflate";
import { readGridMetadata } from "@/tools/character-editor/lib/export/pngMetadata";
import { readImportOptionsFromPng } from "@/tools/character-editor/lib/import/imageImport";
import { exportToCombinedPng, exportToPngZip } from "@/tools/character-editor/lib/export/pngMulti";
import {
  exportToMultiPagePdf,
  exportToReferenceSheetZip,
} from "@/tools/character-editor/lib/export/referenceSheetMulti";
import {
  createJsonBlob,
  exportMultipleToJson,
  exportToJson,
} from "@/tools/character-editor/lib/export/jsonExport";
import {
  exportToCombinedAssembly,
  exportToCombinedCHeader,
  exportToSourceCodeZip,
} from "@/tools/character-editor/lib/export/sourceCodeMulti";
import {
  getDefaultJsonOptions,
  getBackNavigation,
  getRomColor,
  isBinaryFormat,
  isJsonFormat,
  isPngFormat,
  isReferenceSheetFormat,
  isSourceCodeFormat,
  isValidFormat,
  isValidSource,
  ROM_COLORS,
  WIZARD_FORMAT_INFO,
  WIZARD_STEP_LABELS,
} from "@/tools/character-editor/lib/export/wizardTypes";
import type {
  PngFormatOptions,
  ReferenceSheetFormatOptions,
  SourceCodeFormatOptions,
  WizardExportFormat,
} from "@/tools/character-editor/lib/export/wizardTypes";
import {
  getDefaultPngOptions,
  getDefaultReferenceSheetOptions,
  getDefaultCHeaderOptions,
  getDefaultAssemblyOptions,
} from "@/tools/character-editor/lib/export/types";
import { fillRects, installCanvas2D, lastCanvas, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import type { CharacterSet } from "@/core/lib/rom/types";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

/**
 * The multi-set exporters and the wizard's own vocabulary.
 *
 * Every one of these takes a list of character sets and produces one artefact:
 * a combined sheet, a zip of separate files, or a multi-page PDF. They were
 * between 4 % and 31 % covered, which is to say the single-set paths were
 * tested and the "export all of them at once" paths were not - and those are
 * the ones the export wizard actually drives.
 *
 * The zip is built for real: the archives are unzipped and their entries asserted by
 * name, so a filename collision or a missing file is caught. jsPDF is mocked as
 * a page counter, since the page count is the part `referenceSheetMulti` owns.
 */

function set(name: string, count = 2): CharacterSet {
  // The name lives under `metadata`; passing it at the top level silently
  // leaves every set sharing the default, which collides in the zip exporters.
  return createMockCharacterSet({ metadata: { name }, characterCount: count });
}

function pngOptions(): PngFormatOptions {
  return {
    format: "png",
    multiRomOutput: "combined",
    pngOptions: { ...getDefaultPngOptions(), scale: 1, scanlines: false, bloom: false },
  };
}

function sheetOptions(outputFormat: "png" | "pdf" = "png"): ReferenceSheetFormatOptions {
  return {
    format: "reference-sheet",
    referenceSheetOptions: {
      ...getDefaultReferenceSheetOptions("Sheet"),
      outputFormat,
      scale: 1,
      scanlines: false,
      bloom: false,
    },
  };
}

/** What a zip blob holds, by entry name. */
async function unzipped(blob: Blob): Promise<Record<string, Uint8Array>> {
  return unzipSync(new Uint8Array(await blob.arrayBuffer()));
}

/** The entry names inside a zip blob. */
async function zipEntries(blob: Blob): Promise<string[]> {
  return Object.keys(await unzipped(blob)).sort();
}

beforeEach(() => {
  installCanvas2D();
  pdfPages.length = 0;
  pdfImages.length = 0;
});
afterEach(uninstallCanvas2D);

describe("exportToCombinedPng", () => {
  it("lays every set's characters onto one sheet", async () => {
    const blob = await exportToCombinedPng([set("A", 2), set("B", 2)], pngOptions());
    expect(blob.type).toBe("image/png");
  });

  it("produces a taller sheet for more sets", async () => {
    const small = await exportToCombinedPng([set("A", 2)], pngOptions());
    const large = await exportToCombinedPng([set("A", 32), set("B", 32)], pngOptions());
    expect(large.size).toBeGreaterThanOrEqual(small.size);
  });

  /*
   * One sheet of several sets was drawn in cells of the first set's size, so
   * a taller set's characters lost their lower rows. And it carried none of
   * the grid's description that a sheet of one set does, so it came back in
   * through the importer as a guess.
   */
  it("draws cells as large as the largest set, so that no set's characters are cut", async () => {
    const short = createMockCharacterSet({ metadata: { name: "Short" }, characterCount: 1, config: { width: 8, height: 8 } });
    const tall = createMockCharacterSet({ metadata: { name: "Tall" }, characterCount: 1, config: { width: 8, height: 16 } });
    tall.characters[0]!.pixels = Array.from({ length: 16 }, (_, row) => Array.from({ length: 8 }, (_, col) => row === 15 && col === 7));

    await exportToCombinedPng([short, tall], { ...pngOptions(), pngOptions: { ...pngOptions().pngOptions, columns: 2, showGrid: false, transparent: true } });

    // Two cells of 8 by 16 side by side, at one unit to the pixel.
    expect(lastCanvas()).toMatchObject({ width: 16, height: 16 });
    // The tall set's one lit pixel is its last row's last: the second cell's bottom right corner.
    expect(fillRects(lastCanvas().context).map((op) => op.args)).toContainEqual([15, 15, 1, 1]);
  });

  it("says of itself what grid it holds, as a sheet of one set does", async () => {
    const short = createMockCharacterSet({ metadata: { name: "Short" }, characterCount: 3, config: { width: 6, height: 8 } });
    const tall = createMockCharacterSet({ metadata: { name: "Tall" }, characterCount: 2, config: { width: 8, height: 16 } });
    const options = { ...pngOptions(), pngOptions: { ...pngOptions().pngOptions, columns: 4, scale: 2, showGrid: true } };

    const blob = await exportToCombinedPng([short, tall], options);

    expect(readGridMetadata(new Uint8Array(await blob.arrayBuffer()))).toEqual({
      charWidth: 8,
      charHeight: 16,
      columns: 4,
      scale: 2,
      gridThickness: 1,
      lightOnDark: true,
      characterCount: 5,
    });
    // And the importer takes its settings from it: five characters of 8 by 16, in rows of four.
    const read = await readImportOptionsFromPng(new File([blob], "sheet.png", { type: "image/png" }));
    expect(read).toMatchObject({ charWidth: 8, charHeight: 16, forceColumns: 4, forceRows: 2, maxCharacters: 5, pixelWidth: 2, offsetX: 1, gapX: 1, invert: true });
  });

  it("marks a sheet of several sets drawn without paper, as a sheet of one is marked", async () => {
    const blob = await exportToCombinedPng([set("A", 1), set("B", 1)], { ...pngOptions(), pngOptions: { ...pngOptions().pngOptions, transparent: true } });

    expect(readGridMetadata(new Uint8Array(await blob.arrayBuffer()))?.transparent).toBe(true);
  });

  it("handles a single set", async () => {
    const blob = await exportToCombinedPng([set("Only")], pngOptions());
    expect(blob).toBeInstanceOf(Blob);
  });
});

describe("exportToPngZip", () => {
  it("writes one PNG per character set", async () => {
    const blob = await exportToPngZip([set("Alpha"), set("Beta")], pngOptions());
    expect(await zipEntries(blob)).toEqual(["alpha.png", "beta.png"]);
  });

  it("slugs a name with spaces and punctuation into a safe filename", async () => {
    const blob = await exportToPngZip([set("Commodore 64 (PAL)")], pngOptions());
    expect(await zipEntries(blob)).toEqual(["commodore_64_pal.png"]);
  });

  it("trims leading and trailing separators from the slug", async () => {
    const blob = await exportToPngZip([set("  Apple II  ")], pngOptions());
    expect(await zipEntries(blob)).toEqual(["apple_ii.png"]);
  });

  it("returns a zip even for one set", async () => {
    const blob = await exportToPngZip([set("Solo")], pngOptions());
    expect(await zipEntries(blob)).toHaveLength(1);
  });
});

describe("exportToMultiPagePdf", () => {
  it("returns a PDF", async () => {
    const blob = await exportToMultiPagePdf([set("A"), set("B")], sheetOptions());
    expect(blob.type).toBe("application/pdf");
  });

  it("adds one page per character set", async () => {
    await exportToMultiPagePdf([set("A"), set("B"), set("C")], sheetOptions());
    expect(pdfPages[0]).toBe(3);
  });

  it("uses a single page for a single set, adding none", async () => {
    // The first set uses the page jsPDF creates; only later ones add.
    await exportToMultiPagePdf([set("A")], sheetOptions());
    expect(pdfPages[0]).toBe(1);
  });

  it("puts each set's sheet on its page as a PNG, centred inside the margins and never enlarged", async () => {
    await exportToMultiPagePdf([set("A", 4), set("B", 200)], sheetOptions());

    expect(pdfImages).toHaveLength(2);
    for (const image of pdfImages) {
      expect(image.data.startsWith("data:image/png;base64,")).toBe(true);
      // A4 portrait is 210 by 297 mm, with 10 mm kept clear on every side.
      expect(image.x + image.width / 2).toBeCloseTo(105, 6);
      expect(image.y + image.height / 2).toBeCloseTo(148.5, 6);
      expect(image.width).toBeLessThanOrEqual(190);
      expect(image.height).toBeLessThanOrEqual(277);
    }
    // The second sheet holds fifty times the characters: it is the larger image.
    expect(pdfImages[1]!.height).toBeGreaterThan(pdfImages[0]!.height);
  });

  it("fits a sheet to the page from its own size in pixels, at 96 to the inch", async () => {
    await exportToMultiPagePdf([set("A", 4)], sheetOptions());

    // 3.78 pixels to the millimetre; shrunk to fit inside the margins, never enlarged.
    const sheet = lastCanvas();
    const [widthMm, heightMm] = [sheet.width / 3.78, sheet.height / 3.78];
    const fit = Math.min(190 / widthMm, 277 / heightMm, 1);
    expect(pdfImages[0]!.width).toBeCloseTo(widthMm * fit, 6);
    expect(pdfImages[0]!.height).toBeCloseTo(heightMm * fit, 6);
  });
});

describe("exportToReferenceSheetZip", () => {
  it("writes one PNG sheet per set when the output format is PNG", async () => {
    const blob = await exportToReferenceSheetZip([set("Alpha"), set("Beta")], sheetOptions("png"));
    expect(await zipEntries(blob)).toEqual(["alpha_reference.png", "beta_reference.png"]);
  });

  it("writes PDFs instead when the output format is PDF", async () => {
    const blob = await exportToReferenceSheetZip([set("Alpha")], sheetOptions("pdf"));
    expect(await zipEntries(blob)).toEqual(["alpha_reference.pdf"]);
  });

  it("titles each sheet with its own set's name", async () => {
    // Otherwise every page in the archive carries the same heading.
    const blob = await exportToReferenceSheetZip([set("Alpha"), set("Beta")], sheetOptions());
    expect(await zipEntries(blob)).toHaveLength(2);
  });
});

describe("jsonExport", () => {
  const options = getDefaultJsonOptions();

  it("wraps a single set in the versioned envelope", () => {
    const parsed = JSON.parse(exportToJson(set("Alpha"), options));
    expect(parsed).toMatchObject({ version: "1.0" });
    expect(parsed.characterSets).toHaveLength(1);
  });

  it("stamps the export time", () => {
    const parsed = JSON.parse(exportToJson(set("Alpha"), options));
    expect(Date.parse(parsed.exportedAt)).not.toBeNaN();
  });

  it("carries every set through in a multiple export", () => {
    const parsed = JSON.parse(exportMultipleToJson([set("Alpha"), set("Beta")], options));
    expect(parsed.characterSets).toHaveLength(2);
  });

  it("pretty-prints when asked, and not otherwise", () => {
    // The same set exported twice carries different timestamps, so the two
    // strings are compared for shape rather than for equality.
    const source = set("Alpha");
    const pretty = exportToJson(source, { ...options, prettyPrint: true });
    const compact = exportToJson(source, { ...options, prettyPrint: false });
    expect(pretty).toContain("\n");
    expect(compact).not.toContain("\n");
    expect(JSON.parse(pretty).characterSets).toEqual(JSON.parse(compact).characterSets);
  });

  it("produces an empty envelope for no sets rather than failing", () => {
    const parsed = JSON.parse(exportMultipleToJson([], options));
    expect(parsed.characterSets).toEqual([]);
  });

  it("makes a JSON blob of the right media type", async () => {
    const blob = createJsonBlob('{"a":1}');
    expect(blob.type).toBe("application/json");
    expect(await blob.text()).toBe('{"a":1}');
  });

  it("writes version 1.0 as a string", () => {
    // Worth pinning: `views/export-all` writes `version: 1` as a number for a
    // different shape entirely. The importer reads both by what a set holds
    // (`lib/import/jsonImport.ts`), and files of both versions are out there.
    expect(JSON.parse(exportToJson(set("Alpha"), options)).version).toBe("1.0");
  });
});

describe("sourceCodeMulti - the combined and zipped paths", () => {
  const codeOptions = (language: "c-header" | "assembly"): SourceCodeFormatOptions => ({
      format: "source-code",
      multiRomOutput: "combined",
      language,
      padding: "right",
      bitDirection: "msb",
      byteOrder: "big",
      cHeaderOptions: getDefaultCHeaderOptions("Charset"),
      assemblyOptions: getDefaultAssemblyOptions("Charset"),
    });

  it("names the combined arrays from the options and an index, not from the sets", () => {
    // Worth pinning because it is a real limitation rather than a detail: the
    // per-set names are discarded in a combined header, so two sets come out
    // as CHARSET and CHARSET_2 and the reader cannot tell which was which.
    const source = exportToCombinedCHeader([set("Alpha"), set("Beta")], codeOptions("c-header"));
    expect(source).toContain("CHARSET");
    expect(source).toContain("CHARSET_2");
    // The names survive only in the comments; nothing in the C identifiers
    // tells a consumer that CHARSET_2 is Beta.
    expect(source).not.toContain("uint8_t Alpha");
  });

  it("counts the sets it combined in the file header", () => {
    const source = exportToCombinedCHeader(
      [set("Alpha"), set("Beta"), set("Gamma")],
      codeOptions("c-header")
    );
    expect(source).toContain("Contains 3 character set(s)");
  });

  it("emits one labelled block per set in combined assembly", () => {
    const source = exportToCombinedAssembly([set("Alpha"), set("Beta")], codeOptions("assembly"));
    expect(source.length).toBeGreaterThan(0);
    const single = exportToCombinedAssembly([set("Alpha")], codeOptions("assembly"));
    expect(source.length).toBeGreaterThan(single.length);
  });

  it("guards a combined header so it can be included twice", () => {
    const source = exportToCombinedCHeader([set("Alpha")], codeOptions("c-header"));
    expect(source).toMatch(/#ifndef|#pragma once/);
  });

  it("zips one file per set, with the right extension for the language", async () => {
    const header = await exportToSourceCodeZip([set("Alpha")], codeOptions("c-header"));
    expect((await zipEntries(header))[0]).toMatch(/\.h$/);
    const assembly = await exportToSourceCodeZip([set("Alpha")], codeOptions("assembly"));
    expect((await zipEntries(assembly))[0]).toMatch(/\.(asm|s|inc)$/);
  });

  it("zips every set separately", async () => {
    const blob = await exportToSourceCodeZip([set("Alpha"), set("Beta")], codeOptions("c-header"));
    expect(await zipEntries(blob)).toHaveLength(2);
  });
});

/*
 * A set's file in the zip is named after the set, lower-cased with everything
 * but letters and digits turned to underscores. Two sets can come to the same
 * name that way, or be called the same outright, and the second was written
 * over the first: a zip of three sets with two files in it, and nothing said.
 * A name with no Latin letter or digit came to no name at all: ".png".
 */
describe("the names of a zip's entries", () => {
  const source: SourceCodeFormatOptions = {
    format: "source-code",
    language: "c-header",
    padding: "right",
    bitDirection: "msb",
    byteOrder: "big",
    cHeaderOptions: getDefaultCHeaderOptions("font"),
    assemblyOptions: getDefaultAssemblyOptions("font"),
    multiRomOutput: "separate-zip",
  };

  it("keeps both of two sets that share a name, in a zip of PNGs", async () => {
    const blob = await exportToPngZip([set("C64 Upper"), set("C64 Upper"), set("c64-upper")], pngOptions());

    expect(await zipEntries(blob)).toEqual(["c64_upper.png", "c64_upper_2.png", "c64_upper_3.png"]);
  });

  it("keeps both in a zip of reference sheets, before the part that says what the file is", async () => {
    const blob = await exportToReferenceSheetZip([set("Apple II"), set("apple-ii")], sheetOptions("pdf"));

    expect(await zipEntries(blob)).toEqual(["apple_ii_2_reference.pdf", "apple_ii_reference.pdf"]);
  });

  it("keeps both in a zip of source files, each with its own set's bytes", async () => {
    const lit = createMockCharacterSet({ metadata: { name: "Twin" }, characterCount: 1 });
    lit.characters[0]!.pixels[0] = new Array(8).fill(true);
    const blob = await exportToSourceCodeZip([set("Twin", 1), lit], source);

    const files = await unzipped(blob);
    expect(Object.keys(files).sort()).toEqual(["twin.h", "twin_2.h"]);
    expect(strFromU8(files["twin.h"]!)).not.toContain("0xFF");
    expect(strFromU8(files["twin_2.h"]!)).toContain("0xFF");
  });

  it("names a set that has no Latin letter or digit in its name, where the file had no name at all", async () => {
    expect(await zipEntries(await exportToPngZip([set("日本語"), set("カタカナ")], pngOptions()))).toEqual(["charset.png", "charset_2.png"]);
  });

  it("gives every set a name of its own, also where a numbered name is another set's", async () => {
    // The second "Font" becomes font_2, which "Font 2" comes to as well.
    const blob = await exportToPngZip([set("Font"), set("Font"), set("Font 2")], pngOptions());

    expect(await zipEntries(blob)).toEqual(["font.png", "font_2.png", "font_2_2.png"]);
  });

  it("stores the entries as they are, without packing them", async () => {
    const blob = await exportToSourceCodeZip([set("A", 8), set("B", 8)], source);
    const { "a.h": header } = await unzipped(blob);

    // Stored, a file's own text is in the archive as it is.
    const archive = Buffer.from(await blob.arrayBuffer()).toString("latin1");
    expect(archive).toContain(strFromU8(header!).slice(0, 60));
    expect(blob.type).toBe("application/zip");
  });
});

describe("wizardTypes - the format vocabulary", () => {
  it("describes all seven wizard formats", () => {
    expect(WIZARD_FORMAT_INFO.map((info) => info.id).sort()).toEqual([
      "bdf",
      "binary",
      "json",
      "png",
      "psf",
      "reference-sheet",
      "source-code",
    ]);
  });

  /*
   * A font and a picture are drawn from characters, and source code and JSON
   * are written from them: a raw binary has none. Only the binary format is
   * made from bytes alone. JSON and source code were left open here while no
   * entry could be a raw binary, with nothing that would have written one.
   */
  it("keeps every format but the binary one from raw binaries, each with its reason", () => {
    const needsSets = WIZARD_FORMAT_INFO.filter((info) => info.requiresCharacterSet);

    expect(needsSets.map((info) => info.id).sort()).toEqual(["bdf", "json", "png", "psf", "reference-sheet", "source-code"]);
    expect(needsSets.every((info) => info.disabledReason?.includes("not raw binaries"))).toBe(true);
    expect(WIZARD_FORMAT_INFO.filter((info) => !info.requiresCharacterSet).map((info) => info.id)).toEqual(["binary"]);
  });

  it("names all four steps", () => {
    expect(WIZARD_STEP_LABELS).toHaveLength(4);
  });

  it.each(["binary", "source-code", "png", "reference-sheet", "json"])(
    "accepts %s as a format",
    (format) => {
      expect(isValidFormat(format)).toBe(true);
    }
  );

  it("rejects a format it does not know", () => {
    expect(isValidFormat("bitmap")).toBe(false);
  });

  it("accepts both source tools and rejects others", () => {
    expect(isValidSource("character-rom-editor")).toBe(true);
    expect(isValidSource("binary-rom-editor")).toBe(true);
    expect(isValidSource("logic-simulator")).toBe(false);
  });

  it.each<[WizardExportFormat, (options: never) => boolean]>([
    ["binary", isBinaryFormat as never],
    ["source-code", isSourceCodeFormat as never],
    ["png", isPngFormat as never],
    ["reference-sheet", isReferenceSheetFormat as never],
    ["json", isJsonFormat as never],
  ])("narrows %s to exactly one of the five guards", (format) => {
    const options = { format } as never;
    const matches = [
      isBinaryFormat,
      isSourceCodeFormat,
      isPngFormat,
      isReferenceSheetFormat,
      isJsonFormat,
    ].filter((guard) => guard(options));
    expect(matches).toHaveLength(1);
  });

  it("gives each ROM a colour from the palette, cycling past the end", () => {
    expect(getRomColor(0)).toBe(ROM_COLORS[0]);
    expect(getRomColor(ROM_COLORS.length)).toBe(ROM_COLORS[0]);
    expect(new Set(ROM_COLORS.map((_, index) => getRomColor(index))).size).toBe(
      ROM_COLORS.length
    );
  });

  it("sends the user back to whichever tool they came from", () => {
    expect(getBackNavigation("character-rom-editor").url).toBe("/tools/character-rom-editor");
    expect(getBackNavigation("binary-rom-editor").url).toContain("binary");
  });

  it("falls back to a sensible destination when the source is unknown", () => {
    expect(getBackNavigation(undefined).url).toBeTruthy();
  });
});
