/**
 * The Character ROM Editor importers' agent tools: one per importer, each
 * taking what its page's steps ask for. A call previews what it would import,
 * or saves it as Save & Edit and Save to Library do.
 *
 * @module tools/character-editor/lib/agent/import/specs
 */

import { fileArgument } from "@/core/agent/lib/files";
import { entityDetailsArguments, namesArgument } from "@/core/agent/lib/libraryArguments";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import type { AnchorPoint } from "@/core/lib/grid/types";
import type { BitDirection, ByteOrder, PaddingDirection } from "@/core/lib/rom/types";
import type { ReadingOrder } from "@/tools/character-editor/lib/import/imageImport";
import { EXAMPLE_FILES } from "@/tools/character-editor/lib/import/importFiles";
import type { PsfImportOptions, PsfMapping } from "@/tools/character-editor/lib/import/psfImport";
import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { charromGoTo } from "@/tools/character-editor/lib/agent/specs";

const PADDINGS = ["left", "right"] as const satisfies readonly PaddingDirection[];
const BIT_DIRECTIONS = ["msb", "lsb"] as const satisfies readonly BitDirection[];
const BYTE_ORDERS = ["big", "little"] as const satisfies readonly ByteOrder[];
/** An anchor as every other tool of the editor takes it. */
const ANCHORS = ["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"] as const satisfies readonly AnchorPoint[];
/** The PSF page's own names for the same nine, which this tool took alone and still takes. */
const PSF_ANCHORS = [
  "top-left",
  "top-center",
  "top-right",
  "middle-left",
  "middle-center",
  "middle-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const satisfies readonly PsfImportOptions["anchor"][];
const PSF_MAPPINGS = ["glyph-index", "unicode"] as const satisfies readonly PsfMapping[];
const READING_ORDERS = ["ltr-ttb", "rtl-ttb", "ltr-btt", "rtl-btt", "ttb-ltr", "ttb-rtl", "btt-ltr", "btt-rtl"] as const satisfies readonly ReadingOrder[];

const CELL = (what: string, maximum = 16, minimum = 1) => s.integer({ minimum, maximum, description: `${what} in pixels` });
const CODE = (description: string) => s.integer({ minimum: 0, maximum: 65535, description });

/** The metadata step, previewing, and where a save goes: the same on every importer. */
const COMMON = {
  name: s.string({ minLength: 1, maxLength: 200, description: "The set's name (default: the one the importer suggests)" }),
  ...entityDetailsArguments,
  tags: namesArgument(),
  preview: s.boolean({ description: "Only return what would be imported, glyphs as rows of # and ., without saving" }),
  glyphOffset: s.integer({ minimum: 0, description: "First character a preview returns" }),
  glyphLimit: s.integer({ minimum: 0, maximum: 256, description: "Characters a preview returns (default 16)" }),
  open: s.boolean({ description: "After saving, open the set in the editor (default), or go to the library as Save to Library does" }),
};

/** How bytes become pixels, for the binary and text importers. */
const ENCODING = {
  width: CELL("Character width (default 8)"),
  height: CELL("Character height (default 8)"),
  padding: s.enumOf(PADDINGS, { description: "Which side of a byte a narrow row sits on (default right)" }),
  bitDirection: s.enumOf(BIT_DIRECTIONS, { description: "Which bit is the leftmost pixel (default msb)" }),
  byteOrder: s.enumOf(BYTE_ORDERS, { description: "Byte order of rows wider than 8 pixels (default big)" }),
};

export const charromImportBinary = defineAgentTool({
  name: "charrom_import_binary",
  title: "Import a binary ROM",
  description:
    "Import a character set from a raw ROM dump, a sample ROM, or bytes the Binary ROM Editor sent here. As the Binary ROM File importer does.",
  inputSchema: s.object({
    file: fileArgument("The ROM dump; leave out for example or the bytes the Binary ROM Editor sent"),
    example: s.enumOf(EXAMPLE_FILES.map((example) => example.name) as [string, ...string[]], { description: "A sample ROM to import instead of a file" }),
    skipBytes: s.integer({ minimum: 0, maximum: 1_048_576, description: "Bytes before the ROM to leave out (default 2 for a .64c or .prg file, which start with a load address; else 0)" }),
    ...ENCODING,
    ...COMMON,
  }),
  effect: "edit",
  untrustedOutput: true,
});

export const charromImportText = defineAgentTool({
  name: "charrom_import_text",
  title: "Import bytes from code",
  description: "Import a character set from byte values pasted from C, JavaScript or assembly source. Takes 0x18, $18, 24 or 0b00011000.",
  inputSchema: s.object(
    {
      text: s.string({ minLength: 1, maxLength: 1_000_000, description: "The byte values, separated by commas, spaces or braces" }),
      ...ENCODING,
      ...COMMON,
    },
    { required: ["text"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const charromImportBdf = defineAgentTool({
  name: "charrom_import_bdf",
  title: "Import a BDF font",
  description: "Import a character set from an X11 BDF bitmap font. Cell size and range default to the font's own.",
  inputSchema: s.object(
    {
      file: fileArgument("The .bdf font"),
      width: CELL("Character width (default: the font's)"),
      height: CELL("Character height (default: the font's)"),
      startCode: CODE("First code point (default: the font's first)"),
      endCode: CODE("Last code point (default: the font's last, at most 255)"),
      centerGlyphs: s.boolean({ description: "Center each glyph in its cell (default true)" }),
      preserveOffset: s.boolean({ description: "Place glyphs by their own offsets (default false)" }),
      ...COMMON,
    },
    { required: ["file"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const charromImportPsf = defineAgentTool({
  name: "charrom_import_psf",
  title: "Import a PSF font",
  description: "Import a character set from a Linux console PSF1 or PSF2 font. Cell size defaults to the font's own.",
  inputSchema: s.object(
    {
      file: fileArgument("The .psf or .psfu font, gzipped (.psf.gz) or not"),
      width: CELL("Character width (default: the font's)"),
      height: CELL("Character height (default: the font's)"),
      startGlyph: s.integer({ minimum: 0, description: "First glyph (default 0); a code when mapping is unicode" }),
      endGlyph: s.integer({ minimum: 0, description: "Last glyph (default: the font's last, at most 255); a code when mapping is unicode" }),
      mapping: s.enumOf(PSF_MAPPINGS, { description: "Where each glyph lands: its place in the font (glyph-index, the default), or the code the font's Unicode table gives it (unicode), with codes it has no glyph for left blank and counted as missing" }),
      anchor: s.enumOf([...ANCHORS, ...PSF_ANCHORS], { description: "Where a resized glyph keeps its pixels: t/m/b and l/c/r (default tl). The long names, top-left to bottom-right, are taken too" }),
      ...COMMON,
    },
    { required: ["file"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const charromImportFont = defineAgentTool({
  name: "charrom_import_font",
  title: "Import a font file",
  description: "Import a character set by rasterizing a TTF, OTF, WOFF or WOFF2 font into pixel cells.",
  inputSchema: s.object(
    {
      file: fileArgument("The font file"),
      width: CELL("Character width (default 8)", 32, 4),
      height: CELL("Character height (default 8)", 32, 4),
      startCode: CODE("First character code (default 32, a space)"),
      endCode: CODE("Last character code (default 126, a tilde)"),
      fontSize: s.integer({ minimum: 4, maximum: 48, description: "Size to draw the font at, in points (default 8)" }),
      threshold: s.integer({ minimum: 0, maximum: 255, description: "Coverage that lights a pixel (default 128)" }),
      centerGlyphs: s.boolean({ description: "Center each glyph in its cell (default true)" }),
      baselineOffset: s.integer({ minimum: -8, maximum: 8, description: "Move the baseline up (default 0, automatic)" }),
      ...COMMON,
    },
    { required: ["file"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const charromImportImage = defineAgentTool({
  name: "charrom_import_image",
  title: "Import an image grid",
  description:
    "Import a character set from a PNG, JPEG, GIF or WebP sheet laid out in a grid. A PNG this tool exported needs no settings. For any other sheet the result lists suggestedSizes, the character sizes its dimensions allow; none is applied, so pass width and height.",
  inputSchema: s.object(
    {
      file: fileArgument("The image"),
      width: CELL("Character width (default 8)", 32),
      height: CELL("Character height (default 8)", 32),
      offsetX: s.integer({ minimum: 0, description: "Left edge of the first character" }),
      offsetY: s.integer({ minimum: 0, description: "Top edge of the first character" }),
      gapX: s.integer({ minimum: 0, description: "Pixels between characters across" }),
      gapY: s.integer({ minimum: 0, description: "Pixels between characters down" }),
      pixelWidth: s.integer({ minimum: 1, maximum: 100, description: "Image pixels per character pixel across (default 1)" }),
      pixelHeight: s.integer({ minimum: 1, maximum: 100, description: "Image pixels per character pixel down (default 1)" }),
      columns: s.integer({ minimum: 0, description: "Columns to read (default 0, as many as fit)" }),
      rows: s.integer({ minimum: 0, description: "Rows to read (default 0, as many as fit)" }),
      threshold: s.integer({ minimum: 0, maximum: 255, description: "Brightness that lights a pixel (default 128)" }),
      invert: s.boolean({ description: "Light the light pixels instead of the dark ones (default false)" }),
      rotation: s.number({ minimum: -2, maximum: 2, description: "Straighten a scan by this many degrees (default 0)" }),
      readingOrder: s.enumOf(READING_ORDERS, { description: "Order characters are read in (default ltr-ttb)" }),
      ...COMMON,
    },
    { required: ["file"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

/** The hub only leads to the importers. */
export const charromImportJson = defineAgentTool({
  name: "charrom_import_json",
  title: "Import a JSON export",
  description:
    "Restore character sets from a JSON export: Export All's file, or the export wizard's JSON. Each set is saved as a new set under a free name, and nothing in the library is replaced; then the library opens. A set the file lists and cannot give is reported with the reason.",
  inputSchema: s.object(
    {
      file: fileArgument("The .json export"),
      sets: s.array(s.integer({ minimum: 1, maximum: 1000 }), { minItems: 1, maxItems: 1000, description: "The places, in the file, of the sets to import, from 1 (default: every set that can be)" }),
      preview: s.boolean({ description: "Only list the sets the file holds, and those it cannot give, without saving" }),
    },
    { required: ["file"] },
  ),
  effect: "edit",
  untrustedOutput: true,
});

export const IMPORT_HUB_SPECS = [charromGoTo] as const;

export const IMPORT_BINARY_SPECS = [charromImportBinary, charromGoTo] as const;
export const IMPORT_TEXT_SPECS = [charromImportText, charromGoTo] as const;
export const IMPORT_BDF_SPECS = [charromImportBdf, charromGoTo] as const;
export const IMPORT_PSF_SPECS = [charromImportPsf, charromGoTo] as const;
export const IMPORT_FONT_SPECS = [charromImportFont, charromGoTo] as const;
export const IMPORT_IMAGE_SPECS = [charromImportImage, charromGoTo] as const;
export const IMPORT_JSON_SPECS = [charromImportJson, charromGoTo] as const;

export const AGENT_SURFACES = {
  "/tools/character-rom-editor/import": IMPORT_HUB_SPECS,
  "/tools/character-rom-editor/import/binary": IMPORT_BINARY_SPECS,
  "/tools/character-rom-editor/import/text": IMPORT_TEXT_SPECS,
  "/tools/character-rom-editor/import/bdf": IMPORT_BDF_SPECS,
  "/tools/character-rom-editor/import/psf": IMPORT_PSF_SPECS,
  "/tools/character-rom-editor/import/font": IMPORT_FONT_SPECS,
  "/tools/character-rom-editor/import/image": IMPORT_IMAGE_SPECS,
  "/tools/character-rom-editor/import/json": IMPORT_JSON_SPECS,
} satisfies AgentSurfaces;
