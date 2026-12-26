/**
 * The Character ROM Editor importers' agent tools, run against the real
 * importer pages and parsers. Storage is a store that keeps what it is given.
 * Two things jsdom cannot do are stood in for: decoding an image into pixels,
 * and rasterizing a font, whose parser is replaced by one that records what it
 * was asked for.
 */
const push = jest.fn();
let searchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => searchParams,
  usePathname: () => "/tools/character-rom-editor/import",
}));

// The library's storage, not the library: the real hook names and saves what a wizard hands it.
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/hooks/useResizeObserver", () => ({
  ...jest.requireActual("@/core/hooks/useResizeObserver"),
  useResizeObserver: () => ({ ref: { current: null }, size: { width: 800, height: 600 } }),
  // The importers' previews, which are measured from when they appear.
  useMeasuredElement: () => ({ ref: () => {}, size: { width: 800, height: 600 } }),
}));

/** A 16×8 sheet: the left cell dark, which the importer lights, and the right cell white. */
const SHEET = { width: 16, height: 8, data: new Uint8ClampedArray(Array.from({ length: 16 * 8 }, (_, i) => (i % 16 < 8 ? [0, 0, 0, 255] : [255, 255, 255, 255])).flat()) };
let exportedSettings: Record<string, unknown> | null = null;
jest.mock("@/tools/character-editor/lib/import/imageImport", () => ({
  ...jest.requireActual("@/tools/character-editor/lib/import/imageImport"),
  loadImageData: async () => SHEET,
  readImportOptionsFromPng: async () => exportedSettings,
}));

const fontParses: { name: string; options: Record<string, number | boolean> }[] = [];
jest.mock("@/tools/character-editor/lib/import/fontImport", () => ({
  FontParseController: class {
    async parse(file: File, options: { charWidth: number; charHeight: number; startCode: number; endCode: number }) {
      fontParses.push({ name: file.name, options });
      const glyph = { pixels: Array.from({ length: options.charHeight }, () => new Array(options.charWidth).fill(true)) };
      return { characters: Array.from({ length: options.endCode - options.startCode + 1 }, () => glyph), fontFamily: "Dyslexic", importedCount: 2, missingCount: 0 };
    }
    cancel() {}
    isCancelled() {
      return false;
    }
  },
}));

import type { AgentResult } from "@/core/agent/lib/registry";
import { resultOf, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { binaryToBase64 } from "@/core/lib/rom/codec";
import { setCharacterEditorNavData } from "@/core/lib/rom/handoff";
import {
  IMPORT_BDF_SPECS,
  IMPORT_BINARY_SPECS,
  IMPORT_FONT_SPECS,
  IMPORT_IMAGE_SPECS,
  IMPORT_JSON_SPECS,
  IMPORT_PSF_SPECS,
  IMPORT_TEXT_SPECS,
} from "@/tools/character-editor/lib/agent/import/specs";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { Page as BdfPage } from "@/tools/character-editor/views/import/bdf/Page";
import { Page as BinaryPage } from "@/tools/character-editor/views/import/binary/Page";
import { Page as FontPage } from "@/tools/character-editor/views/import/font/Page";
import { Page as ImagePage } from "@/tools/character-editor/views/import/image/Page";
import { Page as JsonPage } from "@/tools/character-editor/views/import/json/Page";
import { Page as PsfPage } from "@/tools/character-editor/views/import/psf/Page";
import { gzipSync } from "fflate";
import { Page as TextPage } from "@/tools/character-editor/views/import/text/Page";
import { deserializeCharacterSet, serializeCharacterSet } from "@/core/lib/rom/codec";
import { exportAllFile } from "@/tools/character-editor/lib/export/exportAll";
import { exportMultipleToJson } from "@/tools/character-editor/lib/export/jsonExport";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { libraryStorage, resetLibraryStorage } from "@/tools/character-editor/lib/__tests__/libraryStorage";

jest.setTimeout(30_000);

const A = [0x18, 0x24, 0x42, 0x7e, 0x42, 0x42, 0x42, 0x00];
const A_ROWS = ["...##...", "..#..#..", ".#....#.", ".######.", ".#....#.", ".#....#.", ".#....#.", "........"];
/** The same glyph in a 10 by 10 cell, kept at the bottom right: two dark rows above it and two dark columns before it. */
const A_AT_BOTTOM_RIGHT = ["..........", "..........", ...A_ROWS.map((row) => `..${row}`)];
/** Two 8×8 characters: an A, then a full block. */
const ROM = new Uint8Array([...A, ...new Array(8).fill(0xff)]);
const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

const BDF = `STARTFONT 2.1
FONT -misc-fixed-medium-r-normal--8-80-75-75-c-80-iso10646-1
FONTBOUNDINGBOX 8 8 0 0
CHARS 2
STARTCHAR A
ENCODING 65
BBX 8 8 0 0
BITMAP
${A.map((byte) => byte.toString(16).padStart(2, "0")).join("\n")}
ENDCHAR
STARTCHAR B
ENCODING 66
BBX 8 8 0 0
BITMAP
${new Array(8).fill("FF").join("\n")}
ENDCHAR
ENDFONT
`;

/** A PSF1 font of 256 8×8 glyphs, glyph 65 an A. */
const PSF = (() => {
  const glyphs = new Array(256 * 8).fill(0);
  glyphs.splice(65 * 8, 8, ...A);
  return new Uint8Array([0x36, 0x04, 0x00, 8, ...glyphs]);
})();

/** A PSF2 font of two 8×8 glyphs, a full block and then an A, whose Unicode table says the block is "B" and the A is "A". */
const PSF2_TABLED = (() => {
  const header = new Uint8Array(32);
  const view = new DataView(header.buffer);
  view.setUint32(0, 0x864ab572, true);
  view.setUint32(8, 32, true);
  view.setUint32(12, 1, true);
  view.setUint32(16, 2, true);
  view.setUint32(20, 8, true);
  view.setUint32(24, 8, true);
  view.setUint32(28, 8, true);
  return new Uint8Array([...header, ...new Array(8).fill(0xff), ...A, 0x42, 0xff, 0x41, 0xff]);
})();

beforeAll(() => {
  // jsdom has none; the pages only need it to exist.
  URL.createObjectURL ??= () => "blob:sheet";
});

beforeEach(() => {
  installCanvas2D();
  // The library may store a set under an id of its own; a wizard must open that one.
  const store = resetLibraryStorage();
  const save = store.save.bind(store);
  let count = 0;
  jest.spyOn(store, "save").mockImplementation((stored) => save({ ...stored, metadata: { ...stored.metadata, id: `stored-${++count}` } }));
  fontParses.length = 0;
  exportedSettings = null;
  searchParams = new URLSearchParams();
  push.mockReset();
  sessionStorage.clear();
});

afterEach(uninstallCanvas2D);

/** What the wizards stored, oldest first. */
const saved = () => libraryStorage.current.sets;
const last = () => deserializeCharacterSet(saved()[saved().length - 1]!);
const withTool = (page: React.ReactNode) => <ToolProvider config={characterEditorConfig}>{page}</ToolProvider>;
const goToHub = {
  name: "goes back to the import hub",
  input: { page: "import" as const },
  assert: (outcome: AgentResult) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/character-rom-editor/import/" } }),
};

runAgentContracts({
  surface: "/tools/character-rom-editor/import/binary",
  specs: IMPORT_BINARY_SPECS,
  render: () => withTool(<BinaryPage />),
  snapshot: () => saved().length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_import_binary: [
      {
        name: "imports a ROM dump named after its file, and opens the id the library stored it under",
        input: { file: { name: "font.rom", base64: base64(ROM) }, manufacturer: "Acme" },
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: true,
            result: { id: "stored-1", name: "font", characters: 2, width: 8, height: 8, bytes: 16, navigatingTo: "/tools/character-rom-editor/edit?id=stored-1" },
          });
          expect(last().metadata).toMatchObject({ name: "font", origin: "binary", manufacturer: "Acme", source: "yourself" });
          expect(last().characters[1]!.pixels.every((row) => row.every(Boolean))).toBe(true);
        },
      },
      {
        // A .64c starts with the two bytes of its load address. Read as ROM, they shift every character by two rows.
        name: "leaves out the load address a .64c starts with, so that its characters are aligned",
        input: { file: { name: "font.64c", base64: base64(new Uint8Array([0x00, 0x38, ...ROM])) }, preview: true, glyphLimit: 1 },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { name: "font", characters: 2, width: 8, height: 8, bytes: 16, glyphs: [{ index: 0, rows: A_ROWS }] } }),
      },
      {
        name: "skips as many bytes as it is told to, of a file of any name",
        input: { file: { name: "901225-01.u5", base64: base64(new Uint8Array([9, 9, 9, ...ROM])) }, skipBytes: 3, preview: true, glyphLimit: 1 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { name: "901225-01", characters: 2, bytes: 16, glyphs: [{ index: 0, rows: A_ROWS }] } }),
      },
      {
        name: "reads a .64c from its first byte when told to skip none",
        input: { file: { name: "font.64c", base64: base64(ROM) }, skipBytes: 0, preview: true, glyphLimit: 1 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { characters: 2, bytes: 16, glyphs: [{ index: 0, rows: A_ROWS }] } }),
      },
      {
        name: "previews the glyphs as rows without saving",
        input: { file: { name: "font.rom", base64: base64(ROM) }, preview: true, glyphLimit: 1 },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { name: "font", characters: 2, width: 8, height: 8, bytes: 16, glyphs: [{ index: 0, rows: A_ROWS }] } });
          expect(saved()).toHaveLength(0);
        },
      },
      {
        name: "reads the bits least significant first when asked, as the Bit Direction setting does",
        input: { file: { name: "font.rom", base64: base64(ROM) }, bitDirection: "lsb", preview: true, glyphLimit: 1 },
        assert: (outcome) => expect(resultOf<{ glyphs: { rows: string[] }[] }>(outcome).glyphs[0]!.rows[1]).toBe("..#..#.."),
      },
      {
        name: "saves to the library without opening it, as Save to Library does",
        input: { file: { name: "font.rom", base64: base64(ROM) }, name: "Mine", open: false },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { id: "stored-1", name: "Mine", navigatingTo: "/tools/character-rom-editor" } }),
      },
      {
        // The page's drop zone refuses a dump over 1 MB. The tool read one of any size.
        name: "refuses a ROM dump over 1 MB, in the page's words",
        input: { file: { name: "huge.rom", base64: base64(new Uint8Array(1024 * 1024 + 1)) }, preview: true },
        assert: (outcome) => expect(outcome).toEqual({ ok: false, error: { code: "invalid-input", message: "File too large. Maximum size is 1 MB." } }),
      },
      {
        name: "asks for something to import when nothing was sent here",
        input: { preview: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("Binary ROM Editor") } }),
      },
      {
        name: "refuses a file and an example together",
        input: { file: { name: "font.rom", base64: base64(ROM) }, example: "Cyber" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    charrom_go_to: [goToHub],
  },
});

runAgentContracts({
  surface: "/tools/character-rom-editor/import/binary",
  specs: IMPORT_BINARY_SPECS,
  render: () => {
    // The Binary ROM Editor sends 8×16 characters here.
    searchParams = new URLSearchParams("source=binary-editor");
    setCharacterEditorNavData({ data: binaryToBase64(ROM), fileName: "region.bin", width: 8, height: 16, sourceOffset: 0, sourceEndOffset: 16 });
    return withTool(<BinaryPage />);
  },
  snapshot: () => saved().length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_import_binary: [
      {
        name: "imports the bytes the Binary ROM Editor sent, at the size it detected",
        input: {},
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "region.bin", characters: 1, width: 8, height: 16 } });
          expect(last().metadata.origin).toBe("binary");
        },
      },
    ],
    charrom_go_to: [goToHub],
  },
});

runAgentContracts({
  surface: "/tools/character-rom-editor/import/text",
  specs: IMPORT_TEXT_SPECS,
  render: () => withTool(<TextPage />),
  snapshot: () => saved().length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_import_text: [
      {
        name: "imports byte values pasted from code, under the page's default name",
        input: { text: "const char a[] = { 0x18, 0x24, 0x42, 0x7E, 0x42, 0x42, 0x42, 0x00 };" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { id: "stored-1", name: "Imported Character Set", characters: 1, detectedFormat: "hex", navigatingTo: "/tools/character-rom-editor/edit?id=stored-1" } });
          expect(last().metadata.origin).toBe("text");
        },
      },
      {
        name: "previews assembly bytes at another size",
        input: { text: "db $18,$24,$42,$7E", width: 8, height: 4, preview: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { characters: 1, height: 4, glyphs: [{ rows: A_ROWS.slice(0, 4) }] } }),
      },
      {
        name: "says why text without byte values cannot be imported",
        input: { text: "hello" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(saved()).toHaveLength(0);
        },
      },
    ],
    charrom_go_to: [goToHub],
  },
});

runAgentContracts({
  surface: "/tools/character-rom-editor/import/bdf",
  specs: IMPORT_BDF_SPECS,
  render: () => withTool(<BdfPage />),
  snapshot: () => saved().length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_import_bdf: [
      {
        name: "imports a BDF font from its own range, named after its family",
        input: { file: { name: "fixed.bdf", text: BDF } },
        assert: (outcome) => {
          // From code 65, the font's first, to 66, its last.
          expect(outcome).toMatchObject({ ok: true, result: { name: "Fixed", characters: 2, imported: 2, fontCodes: { min: 65, max: 66, count: 2 } } });
          expect(last().metadata.origin).toBe("font");
        },
      },
      {
        name: "previews a range of codes",
        input: { file: { name: "fixed.bdf", text: BDF }, startCode: 65, endCode: 66, preview: true, glyphLimit: 1 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { characters: 2, glyphs: [{ index: 0, rows: A_ROWS }] } }),
      },
      {
        name: "refuses a range that ends before it starts",
        input: { file: { name: "fixed.bdf", text: BDF }, startCode: 70, endCode: 65 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        name: "refuses a file that is not a BDF font, as the page does",
        input: { file: { name: "fixed.txt", text: BDF } },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: "Please select a valid BDF font file (.bdf)" } }),
      },
    ],
    charrom_go_to: [goToHub],
  },
});

runAgentContracts({
  surface: "/tools/character-rom-editor/import/psf",
  specs: IMPORT_PSF_SPECS,
  render: () => withTool(<PsfPage />),
  snapshot: () => saved().length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_import_psf: [
      {
        name: "imports a PSF font's 256 glyphs, named after its file",
        input: { file: { name: "lat1-08.psf", base64: base64(PSF) } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "lat1-08", characters: 256, width: 8, height: 8, font: { version: 1, glyphCount: 256 } } });
          expect(last().metadata.origin).toBe("font");
        },
      },
      {
        name: "previews a range of glyphs",
        input: { file: { name: "lat1-08.psf", base64: base64(PSF) }, startGlyph: 65, endGlyph: 66, preview: true, glyphLimit: 1 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { characters: 2, glyphs: [{ rows: A_ROWS }] } }),
      },
      {
        // As Linux ships them. The packed bytes went to the parser as they were: "Not a valid PSF font file".
        name: "imports a gzipped PSF font as the font it packs",
        input: { file: { name: "lat1-08.psf.gz", base64: base64(gzipSync(PSF)) }, startGlyph: 65, endGlyph: 66, preview: true, glyphLimit: 1 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { name: "lat1-08", characters: 2, glyphs: [{ rows: A_ROWS }] } }),
      },
      {
        // The font's first glyph is "B" and its second "A": by its own order they land the wrong way round.
        name: "places a font's glyphs by its Unicode table, each at its code",
        input: { file: { name: "console.psfu", base64: base64(PSF2_TABLED) }, mapping: "unicode", startGlyph: 0x40, endGlyph: 0x42, preview: true, glyphLimit: 3 },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { characters: 3, imported: 2, missing: 1 } });
          // Nothing at 0x40; the A at 0x41, which is the font's second glyph; the block at 0x42, its first.
          expect(resultOf<{ glyphs: { rows: string[] }[] }>(outcome).glyphs.map((glyph) => glyph.rows)).toEqual([new Array(8).fill("........"), A_ROWS, new Array(8).fill("########")]);
        },
      },
      {
        name: "takes codes 0 to 255 for a font placed by its table when no range is given",
        input: { file: { name: "console.psfu", base64: base64(PSF2_TABLED) }, mapping: "unicode", preview: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { characters: 256, imported: 2, missing: 254 } }),
      },
      {
        name: "refuses to place by a table the font does not have",
        input: { file: { name: "lat1-08.psf", base64: base64(PSF) }, mapping: "unicode", preview: true },
        assert: (outcome) => expect(outcome).toEqual({ ok: false, error: { code: "invalid-input", message: "This font has no Unicode table to place its glyphs by." } }),
      },
      {
        // Every other tool takes its anchor as tl…br; this one took only the long names.
        name: "keeps a glyph's pixels at the anchor given as the other tools take it",
        input: { file: { name: "lat1-08.psf", base64: base64(PSF) }, width: 10, height: 10, anchor: "br", startGlyph: 65, endGlyph: 65, preview: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { width: 10, height: 10, glyphs: [{ rows: A_AT_BOTTOM_RIGHT }] } }),
      },
      {
        name: "still takes the anchor by its long name",
        input: { file: { name: "lat1-08.psf", base64: base64(PSF) }, width: 10, height: 10, anchor: "bottom-right", startGlyph: 65, endGlyph: 65, preview: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { glyphs: [{ rows: A_AT_BOTTOM_RIGHT }] } }),
      },
      {
        name: "refuses a glyph past the font's last",
        input: { file: { name: "lat1-08.psf", base64: base64(PSF) }, endGlyph: 300 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: "The font's last glyph is 255." } }),
      },
    ],
    charrom_go_to: [goToHub],
  },
});

runAgentContracts({
  surface: "/tools/character-rom-editor/import/font",
  specs: IMPORT_FONT_SPECS,
  render: () => withTool(<FontPage />),
  snapshot: () => saved().length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_import_font: [
      {
        name: "rasterizes a font with the page's defaults, named after its family",
        input: { file: { name: "dyslexic.otf", base64: "AAEAAA==" } },
        assert: (outcome) => {
          expect(fontParses).toEqual([{ name: "dyslexic.otf", options: { charWidth: 8, charHeight: 8, startCode: 32, endCode: 126, fontSize: 8, threshold: 128, centerGlyphs: true, baselineOffset: 0 } }]);
          expect(outcome).toMatchObject({ ok: true, result: { name: "Dyslexic", characters: 95, fontFamily: "Dyslexic" } });
          expect(last().config).toMatchObject({ width: 8, height: 8, padding: "right" });
        },
      },
      {
        name: "passes the cell, range and drawing settings to the rasterizer",
        input: { file: { name: "dyslexic.otf", base64: "AAEAAA==" }, width: 12, height: 16, startCode: 65, endCode: 90, fontSize: 14, threshold: 90, centerGlyphs: false, baselineOffset: 2, preview: true, glyphLimit: 0 },
        assert: (outcome) => {
          expect(fontParses[0]!.options).toEqual({ charWidth: 12, charHeight: 16, startCode: 65, endCode: 90, fontSize: 14, threshold: 90, centerGlyphs: false, baselineOffset: 2 });
          expect(outcome).toMatchObject({ ok: true, result: { characters: 26, width: 12, height: 16, glyphs: [] } });
        },
      },
      {
        name: "refuses a file that is not a font, as the page does",
        input: { file: { name: "notes.txt", text: "x" } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringMatching(/^Invalid file type/) } });
          expect(fontParses).toHaveLength(0);
        },
      },
    ],
    charrom_go_to: [goToHub],
  },
});

runAgentContracts({
  surface: "/tools/character-rom-editor/import/image",
  specs: IMPORT_IMAGE_SPECS,
  render: () => withTool(<ImagePage />),
  snapshot: () => saved().length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_import_image: [
      {
        name: "reads a sheet's grid, lighting the dark pixels, and saves it padded on the left",
        input: { file: { name: "sheet.png", base64: "iVBORw0KGgo=" }, preview: true },
        assert: (outcome) => {
          const preview = resultOf<{ glyphs: { rows: string[] }[] }>(outcome);
          expect(outcome).toMatchObject({ ok: true, result: { name: "sheet", characters: 2, columns: 2, rows: 1, imageWidth: 16, imageHeight: 8, settingsFromFile: false } });
          // What the page offers as chips: the sizes the sheet's dimensions could be cut into. None was applied.
          expect(resultOf<{ suggestedSizes: unknown }>(outcome).suggestedSizes).toEqual([{ width: 8, height: 8, columns: 2, rows: 1 }]);
          expect(preview.glyphs.map((glyph) => glyph.rows[0])).toEqual(["########", "........"]);
        },
      },
      {
        name: "lights the light pixels instead when inverted, and saves with the image importer's padding",
        input: { file: { name: "sheet.png", base64: "iVBORw0KGgo=" }, invert: true, name: "Inverted" },
        assert: () => {
          expect(last().characters.map((character) => character.pixels[0]!.every(Boolean))).toEqual([false, true]);
          expect(last().config).toMatchObject({ padding: "left" });
          expect(last().metadata).toMatchObject({ name: "Inverted", origin: "image" });
        },
      },
      {
        name: "starts from the settings a PNG this tool exported carries",
        input: { file: { name: "export.png", base64: "iVBORw0KGgo=" }, preview: true },
        arrange: () => {
          exportedSettings = { ...jest.requireActual("@/tools/character-editor/lib/import/imageImport").getDefaultImageImportOptions(), charWidth: 16, invert: true };
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { characters: 1, width: 16, settingsFromFile: true } });
          // The file said: there is nothing to suggest.
          expect(resultOf<Record<string, unknown>>(outcome)).not.toHaveProperty("suggestedSizes");
        },
      },
      {
        name: "refuses a file that is not an image",
        input: { file: { name: "sheet.txt", text: "x" } },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringMatching(/^Invalid file type/) } }),
      },
    ],
    charrom_go_to: [goToHub],
  },
});

/*
 * Export All and the export wizard wrote JSON nothing read. The JSON importer
 * restores both, each set as a new one.
 */
const JSON_ALPHA = createMockCharacterSet({ metadata: { id: "alpha-id", name: "Alpha", manufacturer: "Acme", isBuiltIn: true }, characterCount: 2 });
const JSON_BETA = createMockCharacterSet({ metadata: { id: "beta-id", name: "Beta" }, characterCount: 3, config: { width: 5, height: 7 } });
const EXPORT_ALL = exportAllFile([serializeCharacterSet(JSON_ALPHA), serializeCharacterSet(JSON_BETA)]).json;
const WIZARD_JSON = exportMultipleToJson([JSON_ALPHA, JSON_BETA], { format: "json", prettyPrint: false, includePixelData: true, includeMetadata: true, includeConfig: true });
/** Beta is left without its pixels: a set the file lists and cannot give. */
const WITHOUT_BETA = (() => {
  const file = JSON.parse(WIZARD_JSON) as { characterSets: { characters?: unknown }[] };
  delete file.characterSets[1]!.characters;
  return JSON.stringify(file);
})();

runAgentContracts({
  surface: "/tools/character-rom-editor/import/json",
  specs: IMPORT_JSON_SPECS,
  render: () => withTool(<JsonPage />),
  snapshot: () => saved().length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_import_json: [
      {
        name: "restores every set of an Export All file as a new set, and goes to the library",
        input: { file: { name: "character-sets-export-2026-12-25.json", text: EXPORT_ALL } },
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: true,
            result: {
              imported: [
                { position: 1, id: "stored-1", name: "Alpha" },
                { position: 2, id: "stored-2", name: "Beta" },
              ],
              skipped: [],
              navigatingTo: "/tools/character-rom-editor",
            },
          });
          expect(saved().map((set) => [set.metadata.name, set.metadata.isBuiltIn, set.config.width])).toEqual([
            ["Alpha", false, 8],
            ["Beta", false, 5],
          ]);
          // The characters it had, and none of the id it had.
          expect(deserializeCharacterSet(saved()[0]!).characters.map((character) => character.pixels)).toEqual(JSON_ALPHA.characters.map((character) => character.pixels));
          expect(saved()[0]!.metadata).toMatchObject({ manufacturer: "Acme" });
        },
      },
      {
        name: "lists what a file holds without saving any of it",
        input: { file: { name: "both.json", text: WIZARD_JSON }, preview: true },
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: true,
            result: {
              sets: [
                { position: 1, name: "Alpha", characters: 2, width: 8, height: 8 },
                { position: 2, name: "Beta", characters: 3, width: 5, height: 7 },
              ],
              skipped: [],
            },
          });
          expect(saved()).toEqual([]);
        },
      },
      {
        name: "imports the sets asked for, by their place in the file",
        input: { file: { name: "both.json", text: WIZARD_JSON }, sets: [2] },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { imported: [{ position: 2, id: "stored-1", name: "Beta" }] } });
          expect(saved().map((set) => set.metadata.name)).toEqual(["Beta"]);
        },
      },
      {
        name: "gives a set whose name the library has a free one, and replaces nothing",
        input: { file: { name: "both.json", text: WIZARD_JSON }, sets: [1] },
        arrange: async ({ call }) => {
          expect(await call("charrom_import_json", { file: { name: "both.json", text: WIZARD_JSON }, sets: [1] })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { imported: [{ position: 1, name: "Alpha (2)" }] } });
          expect(saved().map((set) => set.metadata.name)).toEqual(["Alpha", "Alpha (2)"]);
        },
      },
      {
        name: "imports the sets it can, and says which it could not and why",
        input: { file: { name: "partial.json", text: WITHOUT_BETA } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { imported: [{ position: 1, name: "Alpha" }], skipped: [{ position: 2, name: "Beta", reason: "It has no character data." }] } });
          expect(saved()).toHaveLength(1);
        },
      },
      {
        name: "refuses a set the file lists and cannot give, with the reason",
        input: { file: { name: "partial.json", text: WITHOUT_BETA }, sets: [1, 2] },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "invalid-input", message: "Set 2 (Beta) cannot be imported: It has no character data." } });
          expect(saved()).toEqual([]);
        },
      },
      {
        name: "refuses a place the file does not have",
        input: { file: { name: "both.json", text: WIZARD_JSON }, sets: [9] },
        assert: (outcome) => expect(outcome).toEqual({ ok: false, error: { code: "not-found", message: "This file lists 2 character sets; there is no set 9." } }),
      },
      {
        name: "refuses a file that is not an export, in the page's words",
        input: { file: { name: "notes.json", text: '{"hello": "world"}' } },
        assert: (outcome) => expect(outcome).toEqual({ ok: false, error: { code: "invalid-input", message: "This JSON is not a character set export: it has no list of character sets." } }),
      },
    ],
    charrom_go_to: [goToHub],
  },
});
