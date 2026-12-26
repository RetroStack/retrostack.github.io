/**
 * ROM Export's agent tools: the four-step wizard that exports character
 * ROMs as binary, source code, PNG, a reference sheet or JSON.
 *
 * Nothing here is destructive: the wizard only reads the library, and its
 * state is the export being prepared.
 *
 * @module tools/character-editor/lib/agent/romexport/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { downloadArgument, pageArguments } from "@/core/agent/lib/files";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import type { LayoutMode } from "@/tools/character-editor/lib/export/multiTypes";
import { BDF_FONT_NAME_MAX, type WizardExportFormat } from "@/tools/character-editor/lib/export/wizardTypes";
import { ASSEMBLY_DIRECTIVES } from "@/tools/character-editor/lib/export/types";

/** A name that is written into source the user compiles: letters, digits and underscores, not starting with a digit. */
const IDENTIFIER = "[A-Za-z_][A-Za-z0-9_]*";

const FORMATS = ["binary", "source-code", "png", "reference-sheet", "json", "psf", "bdf"] as const satisfies readonly WizardExportFormat[];
/** The layouts ROM Layout offers. Which of them a number of ROMs allows is the mode list's to say. */
export const AGENT_LAYOUT_MODES = ["pack", "slot", "page-aligned", "banked", "interleaved", "mirrored", "split"] as const satisfies readonly LayoutMode[];

const ROM_REF = s.string({ minLength: 1, maxLength: 200, description: "A character set's id, or its exact name" });
const SIZE = (description: string) => s.integer({ minimum: 1, maximum: 16 * 1024 * 1024, description });
const COLOR = (description: string) => s.string({ pattern: "#[0-9a-fA-F]{6}", description });
const BYTE_LAYOUT = {
  padding: s.enumOf(["left", "right"], { description: "Which side of a narrow character's byte is padded" }),
  bitDirection: s.enumOf(["msb", "lsb"]),
  byteOrder: s.enumOf(["big", "little"], { description: "For characters wider than 8 pixels" }),
};

export const romexportListRoms = defineAgentTool({
  name: "romexport_list_roms",
  title: "List the ROMs",
  description:
    "List the ROMs chosen for export in their order, and the library's character sets that can be added. Returns ids. A chosen ROM marked rawBinary is a file the Binary ROM Editor's link named: it is written as the bytes it holds, in the binary format only.",
  inputSchema: s.object({
    search: s.string({ maxLength: 200, description: "Words in a set's name, description, manufacturer or system, as Add ROMs searches" }),
    offset: s.integer({ minimum: 0 }),
    limit: s.integer({ minimum: 1, maximum: 200, description: "Library sets to return (default 50)" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const romexportSetRoms = defineAgentTool({
  name: "romexport_set_roms",
  title: "Choose the ROMs",
  description: "Choose which ROMs to export and their order: add, remove, reorder or clear, as step 1 does. Returns the ROMs chosen.",
  inputSchema: s.object({
    clear: s.boolean({ description: "Start from none; add then applies" }),
    add: s.array(ROM_REF, { maxItems: 100, description: "Sets to add at the end, as Add ROMs does" }),
    remove: s.array(ROM_REF, { maxItems: 100 }),
    order: s.array(ROM_REF, { maxItems: 100, description: "Every chosen ROM, in the new order, as dragging does" }),
  }),
  effect: "edit",
  untrustedOutput: true,
});

export const romexportSetOptions = defineAgentTool({
  name: "romexport_set_options",
  title: "Set the format and options",
  description:
    "Choose the export format and set its options and the filename, as steps 2 to 4 do. A new format starts from its defaults. Returns the export.",
  inputSchema: s.object({
    format: s.enumOf(FORMATS, { description: "Choosing it resets the options and suggests a filename" }),
    filename: s.string({ minLength: 1, maxLength: 200 }),
    binary: s.object(BYTE_LAYOUT, { description: "Binary format: the byte layout" }),
    layout: s.object(
      {
        mode: s.enumOf(AGENT_LAYOUT_MODES, { description: "How the ROMs are laid into the image; interleaved takes two or more, mirrored and split exactly one; a new mode starts from its defaults" }),
        padToSize: SIZE("pack: pad the image to this many bytes"),
        padToPowerOf2: s.boolean({ description: "pack: pad to the next power of two" }),
        fillerByte: s.integer({ minimum: 0, maximum: 255, description: "The byte that fills gaps" }),
        slotSize: SIZE("slot: bytes per slot"),
        pageSize: SIZE("page-aligned: the page boundary"),
        minimumTotalSize: SIZE("page-aligned: the smallest image"),
        bankSize: SIZE("banked: bytes per bank"),
        headerFormat: s.enumOf(["none", "simple", "detailed"], { description: "banked: the bank header" }),
        addressingDirection: s.enumOf(["lsb", "msb"], { description: "slot, banked: which address bits pick the ROM" }),
        invertAddressBits: s.boolean({ description: "slot" }),
        baseAddress: s.integer({ minimum: 0, maximum: 0xffffffff, description: "slot, page-aligned, banked" }),
        unit: s.enumOf(["byte", "word", "dword"], { description: "interleaved: what alternates" }),
        padShorter: s.boolean({ description: "interleaved: pad shorter ROMs" }),
        swapByteOrder: s.boolean({ description: "interleaved" }),
        targetSize: SIZE("mirrored: the size the ROM is repeated up to"),
        truncateToTarget: s.boolean({ description: "mirrored: cut a ROM larger than the target to it" }),
        wordSize: s.integer({ minimum: 16, maximum: 32, description: "split: 16 or 32" }),
        byteOrder: s.enumOf(["high-first", "low-first"], { description: "split: which section comes first" }),
        oddSizeHandling: s.enumOf(["pad", "truncate"], { description: "split: a ROM that does not end on a word" }),
        outputSeparateFiles: s.boolean({ description: "split: export a zip of one file per section" }),
      },
      { description: "Binary format: the layout, as ROM Layout sets it" },
    ),
    sourceCode: s.object(
      {
        ...BYTE_LAYOUT,
        language: s.enumOf(["c-header", "assembly"]),
        multiRomOutput: s.enumOf(["combined", "separate-zip"], { description: "Several ROMs: one file, or a zip of one each" }),
        arrayName: s.string({ minLength: 1, maxLength: 100, pattern: IDENTIFIER, description: "C header; an identifier" }),
        includeGuards: s.boolean({ description: "C header" }),
        labelName: s.string({ minLength: 1, maxLength: 100, pattern: IDENTIFIER, description: "Assembly; an identifier" }),
        directive: s.enumOf(ASSEMBLY_DIRECTIVES, { description: "Assembly" }),
        useHex: s.boolean({ description: "Assembly" }),
        includeComments: s.boolean(),
        bytesPerLine: s.integer({ minimum: 1, maximum: 64 }),
      },
      { description: "Source code format" },
    ),
    png: s.object(
      {
        columns: s.integer({ minimum: 1, maximum: 256 }),
        scale: s.integer({ minimum: 1, maximum: 16 }),
        showGrid: s.boolean(),
        gridColor: COLOR("#rrggbb"),
        foregroundColor: COLOR("#rrggbb"),
        backgroundColor: COLOR("#rrggbb"),
        transparent: s.boolean(),
        scanlines: s.boolean(),
        scanlinesIntensity: s.integer({ minimum: 0, maximum: 100 }),
        bloom: s.boolean(),
        bloomIntensity: s.integer({ minimum: 0, maximum: 100 }),
        multiRomOutput: s.enumOf(["combined", "separate-zip"]),
      },
      { description: "PNG format" },
    ),
    referenceSheet: s.object(
      {
        outputFormat: s.enumOf(["png", "pdf"]),
        layout: s.enumOf(["grid", "table"]),
        columns: s.integer({ minimum: 1, maximum: 256 }),
        scale: s.integer({ minimum: 1, maximum: 16 }),
        title: s.string({ maxLength: 200 }),
        showTitle: s.boolean(),
        showHex: s.boolean(),
        showDecimal: s.boolean(),
        showOctal: s.boolean(),
        showBinary: s.boolean(),
        showAscii: s.boolean(),
        showNonPrintableAscii: s.boolean(),
        showGroupLabel: s.boolean(),
        foregroundColor: COLOR("#rrggbb"),
        backgroundColor: COLOR("#rrggbb"),
        sheetBackgroundColor: COLOR("#rrggbb"),
        labelColor: COLOR("#rrggbb"),
        titleColor: COLOR("#rrggbb"),
        groupLabelColor: COLOR("#rrggbb"),
        hexColor: COLOR("#rrggbb"),
        decimalColor: COLOR("#rrggbb"),
        octalColor: COLOR("#rrggbb"),
        binaryColor: COLOR("#rrggbb"),
        asciiColor: COLOR("#rrggbb"),
        nonPrintableAsciiColor: COLOR("#rrggbb"),
        scanlines: s.boolean(),
        scanlinesIntensity: s.integer({ minimum: 0, maximum: 100 }),
        bloom: s.boolean(),
        bloomIntensity: s.integer({ minimum: 0, maximum: 100 }),
      },
      { description: "Reference sheet format" },
    ),
    json: s.object(
      { prettyPrint: s.boolean(), includePixelData: s.boolean(), includeMetadata: s.boolean(), includeConfig: s.boolean() },
      { description: "JSON format" },
    ),
    psf: s.object(
      { unicodeTable: s.boolean({ description: "Write a Unicode table that gives each glyph the code of its place in the set (default false)" }) },
      { description: "PSF font format (PSF2). Several ROMs are a zip of one font each" },
    ),
    bdf: s.object(
      { fontName: s.string({ maxLength: BDF_FONT_NAME_MAX, description: "The font's name; empty for the set's own. Several ROMs are each named after their own set" }) },
      { description: "BDF font format (2.1). Several ROMs are a zip of one font each" },
    ),
  }),
  effect: "edit",
  untrustedOutput: true,
});

export const romexportGetExport = defineAgentTool({
  name: "romexport_get_export",
  title: "Read the export",
  description:
    "Read the export being prepared: its step, ROMs, format and all its options, and the filename. totalSize is the ROMs' own bytes; fileSize is a binary's size as its layout builds it, and addressMap says where each ROM and each run of filler lies in it. The byte layout starts from the one the first ROM is stored with; byteLayoutNote says when the ROMs are stored differently from one another.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const romexportExportRoms = defineAgentTool({
  name: "romexport_export_roms",
  title: "Export the ROMs",
  description:
    "Build the export file, as Download does. Text formats come back as paged text (what Copy copies); others inline up to 64 KB, or saved with download.",
  inputSchema: s.object({ download: downloadArgument, ...pageArguments }),
  effect: "export",
  untrustedOutput: true,
});

export const romexportSetView = defineAgentTool({
  name: "romexport_set_view",
  title: "Change the wizard step",
  description: "Show a wizard step, as Next, Back and the step list do: 1 ROMs, 2 format, 3 options, 4 export. Returns the step.",
  inputSchema: s.object({ step: s.integer({ minimum: 1, maximum: 4 }) }, { required: ["step"] }),
  effect: "view",
  untrustedOutput: false,
});

export const ROM_EXPORT_SPECS = [romexportListRoms, romexportSetRoms, romexportSetOptions, romexportGetExport, romexportExportRoms, romexportSetView] as const;

export const AGENT_SURFACES = { "/tools/rom-export": ROM_EXPORT_SPECS } satisfies AgentSurfaces;
