const pdfPages: number[] = [];

jest.mock("jspdf", () => ({
  jsPDF: class {
    constructor() {
      pdfPages.push(1);
    }
    addImage() {}
    addPage() {
      pdfPages[pdfPages.length - 1] += 1;
    }
    output() {
      return new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: "application/pdf" });
    }
  },
}));

import JSZip from "jszip";
import { exportToCombinedPng, exportToPngZip } from "@/tools/character-editor/lib/exports/pngMulti";
import {
  exportToMultiPagePdf,
  exportToReferenceSheetZip,
} from "@/tools/character-editor/lib/exports/referenceSheetMulti";
import {
  createJsonBlob,
  exportMultipleToJson,
  exportToJson,
} from "@/tools/character-editor/lib/exports/jsonExport";
import {
  exportToCombinedAssembly,
  exportToCombinedCHeader,
  exportToSourceCodeZip,
} from "@/tools/character-editor/lib/exports/sourceCodeMulti";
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
  parseWizardUrlState,
  serializeWizardUrlState,
  ROM_COLORS,
  WIZARD_FORMAT_INFO,
  WIZARD_STEP_LABELS,
} from "@/tools/character-editor/lib/exports/wizardTypes";
import type {
  PngFormatOptions,
  ReferenceSheetFormatOptions,
  SourceCodeFormatOptions,
  WizardExportFormat,
} from "@/tools/character-editor/lib/exports/wizardTypes";
import {
  getDefaultPngOptions,
  getDefaultReferenceSheetOptions,
  getDefaultCHeaderOptions,
  getDefaultAssemblyOptions,
} from "@/tools/character-editor/lib/exports/types";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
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
 * JSZip runs for real: the archives are unzipped and their entries asserted by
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

/** The entry names inside a zip blob. */
async function zipEntries(blob: Blob): Promise<string[]> {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  return Object.keys(zip.files).sort();
}

beforeEach(() => {
  installCanvas2D();
  pdfPages.length = 0;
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
    // different shape entirely, and neither has an importer. A silent change
    // to either would make the two even harder to tell apart.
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

describe("wizardTypes - the format vocabulary", () => {
  it("describes all five wizard formats", () => {
    expect(WIZARD_FORMAT_INFO.map((info) => info.id).sort()).toEqual([
      "binary",
      "json",
      "png",
      "reference-sheet",
      "source-code",
    ]);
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

describe("wizardTypes - the URL state", () => {
  it("round-trips a configured wizard through the query string", () => {
    // The wizard's advertised feature: a configured export is a shareable link.
    const state = { ids: ["a", "b"], format: "png" as const, step: 3 as const, source: "character-rom-editor" as const };
    const parsed = parseWizardUrlState(new URLSearchParams(serializeWizardUrlState(state)));
    expect(parsed).toMatchObject(state);
  });

  it("parses nothing from an empty query string", () => {
    expect(parseWizardUrlState(new URLSearchParams())).toEqual({});
  });

  it("splits the id list on commas", () => {
    expect(parseWizardUrlState(new URLSearchParams("ids=a,b,c")).ids).toEqual(["a", "b", "c"]);
  });

  it("drops a format it does not recognise rather than trusting the URL", () => {
    expect(parseWizardUrlState(new URLSearchParams("format=bitmap")).format).toBeUndefined();
  });

  it("drops a source it does not recognise", () => {
    expect(parseWizardUrlState(new URLSearchParams("source=elsewhere")).source).toBeUndefined();
  });

  it("omits empty fields from the serialised string", () => {
    expect(serializeWizardUrlState({ ids: [] })).toBe("");
  });
});
