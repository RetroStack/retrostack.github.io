/**
 * URL Serialization for Export Wizard State
 *
 * Enables comprehensive URL state tracking for the ROM export wizard
 * so that copying and pasting the URL restores the exact same configuration.
 *
 * Strategy:
 * - Query params (human-readable): ids, format, step, source, filename
 * - URL hash (compressed): All format-specific options as compressed JSON
 *
 * Compact key mappings reduce URL size by ~40%.
 *
 * Everything in the hash is user-controlled input: it is clamped or defaulted
 * on the way in, and the object carries a format version so an incompatible
 * future layout is rejected instead of misread. Links minted before the
 * version existed are treated as version 1.
 *
 * @module lib/character-editor/export/urlSerialization
 */

import { base64urlEncode, base64urlDecode, compressData, decompressData } from "@/core/lib/storage/sharingUtils";
import {
  isValidFormat,
  isValidSource,
  type WizardExportFormat,
  type WizardStep,
  type FormatOptions,
  type BinaryFormatOptions,
  type SourceCodeFormatOptions,
  type PngFormatOptions,
  type ReferenceSheetFormatOptions,
  type JsonFormatOptions,
  type PsfFormatOptions,
  type BdfFormatOptions,
  type WizardUrlFullState,
  BDF_FONT_NAME_MAX,
} from "./wizardTypes";
import {
  getDefaultBankedOptions,
  getDefaultMirroredOptions,
  getDefaultPageAlignedOptions,
  getDefaultSlotOptions,
  type LayoutOptions,
  type LayoutMode,
  type InterleaveUnit,
  type SplitWordSize,
  type SplitByteOrder,
  type OddSizeHandling,
  type BankHeaderFormat,
} from "./multiTypes";
import {
  ASSEMBLY_DIRECTIVES,
  toAsmLabel,
  toCIdentifier,
  type CHeaderOptions,
  type AssemblyOptions,
  type PngOptions,
  type ReferenceSheetOptions,
  type ReferenceSheetOutputFormat,
} from "./types";
import type { PaddingDirection, BitDirection, ByteOrder } from "@/tools/character-editor/lib/types";

// Re-export the extended URL state type
export type { WizardUrlFullState };

// ============================================================================
// Compact Key Mappings
// ============================================================================

/**
 * Compact value mappings for common enum values
 */
const VALUE_COMPACT: Record<string, string> = {
  // PaddingDirection
  right: "r",
  left: "l",
  // BitDirection
  msb: "m",
  lsb: "s",
  // ByteOrder
  big: "b",
  little: "t",
  // LayoutMode
  pack: "pk",
  slot: "sl",
  "page-aligned": "pa",
  banked: "bk",
  interleaved: "iv",
  mirrored: "mr",
  split: "sp",
  // SourceCodeLanguage
  "c-header": "c",
  assembly: "a",
  // MultiRomOutputMode
  combined: "cb",
  "separate-zip": "sz",
  // InterleaveUnit
  byte: "by",
  word: "wd",
  dword: "dw",
  // SplitByteOrder
  "high-first": "hf",
  "low-first": "lf",
  // OddSizeHandling
  pad: "pd",
  truncate: "tr",
  // BankHeaderFormat
  none: "n",
  simple: "si",
  detailed: "dt",
  // ReferenceSheetOutputFormat
  pdf: "pdf",
  png: "png",
  // Layout types (grid vs table)
  grid: "g",
  table: "tb",
};

const VALUE_EXPAND: Record<string, string> = Object.fromEntries(Object.entries(VALUE_COMPACT).map(([k, v]) => [v, k]));

/**
 * Compact a value using the mapping
 */
function compactValue(value: string): string {
  return VALUE_COMPACT[value] ?? value;
}

/**
 * Expand a compacted value
 */
function expandValue(value: string): string {
  return VALUE_EXPAND[value] ?? value;
}

/**
 * Read an optional integer from the hash, clamped to [min, max]. Anything that
 * is not a finite number is treated as absent.
 */
function optionalClampInt(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

/**
 * Read an integer from the hash, clamped to [min, max], falling back to the
 * option's default when absent or not a number.
 */
function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  return optionalClampInt(value, min, max) ?? fallback;
}

/** Version of the hash envelope written by serializeFormatOptionsToObject. */
const URL_FORMAT_VERSION = 1;

/** Restored when the hash carries no title; an empty title is kept as empty. */
const DEFAULT_REFERENCE_SHEET_TITLE = "Character Set";

const MAX_COLUMNS = 1024;
const MAX_SCALE = 64;
const MAX_BYTES_PER_LINE = 256;
const MAX_PAD_TO_SIZE = 64 * 1024 * 1024;
/** The most a layout's slot, page, bank or target may be: the same ceiling a padded pack has. */
const MAX_LAYOUT_SIZE = MAX_PAD_TO_SIZE;

// ============================================================================
// Compact Key Definitions for Each Option Type
// ============================================================================

// Keys for top-level format options
const FORMAT_KEYS = {
  version: "v",
  format: "f",
  padding: "p",
  bitDirection: "bd",
  byteOrder: "bo",
  layoutOptions: "lo",
  language: "ln",
  cHeaderOptions: "ch",
  assemblyOptions: "as",
  multiRomOutput: "mo",
  pngOptions: "po",
  referenceSheetOptions: "rs",
  prettyPrint: "pp",
  includePixelData: "pd",
  includeMetadata: "mt",
  includeConfig: "cf",
  unicodeTable: "ut",
  fontName: "fn",
} as const;

// Keys for layout options
const LAYOUT_KEYS = {
  mode: "m",
  padToSize: "ps",
  padToPowerOf2: "p2",
  fillerByte: "fb",
  slotSize: "ss",
  addressingDirection: "ad",
  invertAddressBits: "ia",
  baseAddress: "ba",
  pageSize: "pg",
  minimumTotalSize: "mts",
  bankSize: "bs",
  headerFormat: "hf",
  unit: "u",
  padShorter: "psh",
  swapByteOrder: "sbo",
  targetSize: "ts",
  truncateToTarget: "tt",
  wordSize: "ws",
  byteOrder: "byo",
  outputSeparateFiles: "osf",
  oddSizeHandling: "osh",
} as const;

// Keys for C Header options
const C_HEADER_KEYS = {
  arrayName: "an",
  includeGuards: "ig",
  includeComments: "ic",
  bytesPerLine: "bl",
} as const;

// Keys for Assembly options
const ASSEMBLY_KEYS = {
  labelName: "ln",
  directive: "d",
  useHex: "uh",
  includeComments: "ic",
  bytesPerLine: "bl",
} as const;

// Keys for PNG options
const PNG_KEYS = {
  columns: "c",
  scale: "s",
  showGrid: "sg",
  gridColor: "gc",
  foregroundColor: "fc",
  backgroundColor: "bc",
  transparent: "tr",
  scanlines: "sl",
  scanlinesIntensity: "si",
  bloom: "bl",
  bloomIntensity: "bi",
} as const;

// Keys for Reference Sheet options
const REF_SHEET_KEYS = {
  outputFormat: "of",
  columns: "c",
  scale: "s",
  layout: "ly",
  showHex: "sh",
  showDecimal: "sd",
  showOctal: "so",
  showBinary: "sb",
  showAscii: "sa",
  showNonPrintableAscii: "snp",
  showGroupLabel: "sgl",
  foregroundColor: "fc",
  backgroundColor: "bc",
  sheetBackgroundColor: "sbc",
  labelColor: "lc",
  title: "t",
  showTitle: "st",
  titleColor: "tc",
  groupLabelColor: "glc",
  hexColor: "hc",
  decimalColor: "dc",
  octalColor: "oc",
  binaryColor: "bnc",
  asciiColor: "ac",
  nonPrintableAsciiColor: "npc",
  scanlines: "sl",
  scanlinesIntensity: "si",
  bloom: "bl",
  bloomIntensity: "bi",
} as const;

// Create reverse mappings
type ReverseMapping<T extends Record<string, string>> = {
  [K in keyof T as T[K]]: K;
};

function reverseMapping<T extends Record<string, string>>(obj: T): ReverseMapping<T> {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [v, k])) as ReverseMapping<T>;
}

const FORMAT_KEYS_REV = reverseMapping(FORMAT_KEYS);
const LAYOUT_KEYS_REV = reverseMapping(LAYOUT_KEYS);
const C_HEADER_KEYS_REV = reverseMapping(C_HEADER_KEYS);
const ASSEMBLY_KEYS_REV = reverseMapping(ASSEMBLY_KEYS);
const PNG_KEYS_REV = reverseMapping(PNG_KEYS);
const REF_SHEET_KEYS_REV = reverseMapping(REF_SHEET_KEYS);

// ============================================================================
// Serialization Functions
// ============================================================================

/**
 * Serialize layout options to compact object
 */
function serializeLayoutOptions(options: LayoutOptions): Record<string, unknown> {
  const result: Record<string, unknown> = {
    [LAYOUT_KEYS.mode]: compactValue(options.mode),
  };

  switch (options.mode) {
    case "pack":
      if (options.padToSize !== undefined) {
        result[LAYOUT_KEYS.padToSize] = options.padToSize;
      }
      if (options.padToPowerOf2) {
        result[LAYOUT_KEYS.padToPowerOf2] = 1;
      }
      if (options.fillerByte !== undefined && options.fillerByte !== 0) {
        result[LAYOUT_KEYS.fillerByte] = options.fillerByte;
      }
      break;

    case "slot":
      result[LAYOUT_KEYS.slotSize] = options.slotSize;
      result[LAYOUT_KEYS.addressingDirection] = compactValue(options.addressingDirection);
      if (options.invertAddressBits) {
        result[LAYOUT_KEYS.invertAddressBits] = 1;
      }
      if (options.fillerByte !== 0) {
        result[LAYOUT_KEYS.fillerByte] = options.fillerByte;
      }
      if (options.baseAddress !== undefined) {
        result[LAYOUT_KEYS.baseAddress] = options.baseAddress;
      }
      break;

    case "page-aligned":
      result[LAYOUT_KEYS.pageSize] = options.pageSize;
      if (options.fillerByte !== 0) {
        result[LAYOUT_KEYS.fillerByte] = options.fillerByte;
      }
      if (options.baseAddress !== undefined) {
        result[LAYOUT_KEYS.baseAddress] = options.baseAddress;
      }
      if (options.minimumTotalSize !== undefined) {
        result[LAYOUT_KEYS.minimumTotalSize] = options.minimumTotalSize;
      }
      break;

    case "banked":
      result[LAYOUT_KEYS.bankSize] = options.bankSize;
      result[LAYOUT_KEYS.headerFormat] = compactValue(options.headerFormat);
      result[LAYOUT_KEYS.addressingDirection] = compactValue(options.addressingDirection);
      if (options.fillerByte !== 0) {
        result[LAYOUT_KEYS.fillerByte] = options.fillerByte;
      }
      if (options.baseAddress !== undefined) {
        result[LAYOUT_KEYS.baseAddress] = options.baseAddress;
      }
      break;

    case "interleaved":
      result[LAYOUT_KEYS.unit] = compactValue(options.unit);
      if (!options.padShorter) {
        result[LAYOUT_KEYS.padShorter] = 0;
      }
      if (options.fillerByte !== 0) {
        result[LAYOUT_KEYS.fillerByte] = options.fillerByte;
      }
      if (options.swapByteOrder) {
        result[LAYOUT_KEYS.swapByteOrder] = 1;
      }
      break;

    case "mirrored":
      result[LAYOUT_KEYS.targetSize] = options.targetSize;
      if (options.fillerByte !== undefined && options.fillerByte !== 0) {
        result[LAYOUT_KEYS.fillerByte] = options.fillerByte;
      }
      if (options.baseAddress !== undefined) {
        result[LAYOUT_KEYS.baseAddress] = options.baseAddress;
      }
      if (options.truncateToTarget) {
        result[LAYOUT_KEYS.truncateToTarget] = 1;
      }
      break;

    case "split":
      result[LAYOUT_KEYS.wordSize] = options.wordSize;
      result[LAYOUT_KEYS.byteOrder] = compactValue(options.byteOrder);
      if (options.outputSeparateFiles) {
        result[LAYOUT_KEYS.outputSeparateFiles] = 1;
      }
      if (options.oddSizeHandling && options.oddSizeHandling !== "truncate") {
        result[LAYOUT_KEYS.oddSizeHandling] = compactValue(options.oddSizeHandling);
      }
      if (options.fillerByte !== undefined && options.fillerByte !== 0) {
        result[LAYOUT_KEYS.fillerByte] = options.fillerByte;
      }
      break;
  }

  return result;
}

/**
 * Deserialize layout options from compact object
 */
function deserializeLayoutOptions(data: Record<string, unknown>): LayoutOptions | null {
  const mode = expandValue(data[LAYOUT_KEYS.mode] as string) as LayoutMode;
  if (!mode) return null;

  const fillerByte = clampInt(data[LAYOUT_KEYS.fillerByte], 0, 255, 0);
  // A size a link gives is held to a byte at least; one it gives as no number is the mode's own.
  const size = (key: string, fallback: number) => clampInt(data[key], 1, MAX_LAYOUT_SIZE, fallback);
  // An address a link gives is held to 32 bits; one it gives as no number is none.
  const baseAddress = optionalClampInt(data[LAYOUT_KEYS.baseAddress], 0, 0xffffffff);

  switch (mode) {
    case "pack":
      return {
        mode: "pack",
        padToSize: optionalClampInt(data[LAYOUT_KEYS.padToSize], 1, MAX_PAD_TO_SIZE),
        padToPowerOf2: data[LAYOUT_KEYS.padToPowerOf2] === 1,
        fillerByte,
      };

    case "slot":
      return {
        mode: "slot",
        slotSize: size(LAYOUT_KEYS.slotSize, getDefaultSlotOptions().slotSize),
        addressingDirection: expandValue(data[LAYOUT_KEYS.addressingDirection] as string) as "lsb" | "msb",
        invertAddressBits: data[LAYOUT_KEYS.invertAddressBits] === 1,
        fillerByte,
        baseAddress,
      };

    case "page-aligned":
      return {
        mode: "page-aligned",
        pageSize: size(LAYOUT_KEYS.pageSize, getDefaultPageAlignedOptions().pageSize),
        fillerByte,
        baseAddress,
        // The size of an allocation, once the image is built: held to what a padded pack may be.
        minimumTotalSize: optionalClampInt(data[LAYOUT_KEYS.minimumTotalSize], 1, MAX_PAD_TO_SIZE),
      };

    case "banked":
      return {
        mode: "banked",
        bankSize: size(LAYOUT_KEYS.bankSize, getDefaultBankedOptions().bankSize),
        headerFormat: expandValue(data[LAYOUT_KEYS.headerFormat] as string) as BankHeaderFormat,
        addressingDirection: expandValue(data[LAYOUT_KEYS.addressingDirection] as string) as "lsb" | "msb",
        fillerByte,
        baseAddress,
      };

    case "interleaved":
      return {
        mode: "interleaved",
        unit: expandValue(data[LAYOUT_KEYS.unit] as string) as InterleaveUnit,
        padShorter: data[LAYOUT_KEYS.padShorter] !== 0,
        fillerByte,
        swapByteOrder: data[LAYOUT_KEYS.swapByteOrder] === 1,
      };

    case "mirrored":
      return {
        mode: "mirrored",
        targetSize: size(LAYOUT_KEYS.targetSize, getDefaultMirroredOptions().targetSize),
        fillerByte,
        baseAddress,
        truncateToTarget: data[LAYOUT_KEYS.truncateToTarget] === 1,
      };

    case "split":
      return {
        mode: "split",
        wordSize: data[LAYOUT_KEYS.wordSize] as number as SplitWordSize,
        byteOrder: expandValue(data[LAYOUT_KEYS.byteOrder] as string) as SplitByteOrder,
        outputSeparateFiles: data[LAYOUT_KEYS.outputSeparateFiles] === 1,
        oddSizeHandling: (expandValue((data[LAYOUT_KEYS.oddSizeHandling] as string) ?? "tr") ??
          "truncate") as OddSizeHandling,
        fillerByte,
      };

    default:
      return null;
  }
}

/**
 * Serialize C Header options to compact object
 */
function serializeCHeaderOptions(options: CHeaderOptions): Record<string, unknown> {
  const result: Record<string, unknown> = {
    [C_HEADER_KEYS.arrayName]: options.arrayName,
  };
  if (!options.includeGuards) {
    result[C_HEADER_KEYS.includeGuards] = 0;
  }
  if (!options.includeComments) {
    result[C_HEADER_KEYS.includeComments] = 0;
  }
  if (options.bytesPerLine !== 8) {
    result[C_HEADER_KEYS.bytesPerLine] = options.bytesPerLine;
  }
  return result;
}

/**
 * A name for generated source, read out of a link.
 *
 * A link's values are whatever its writer put there, and these two are
 * written into C and assembly the user goes on to compile. They are made
 * identifiers here, where the link is read, so a name the user types in the
 * wizard is never touched.
 */
function identifierFromLink(value: unknown, toIdentifier: (name: string) => string, fallback: string): string {
  return (typeof value === "string" && toIdentifier(value)) || fallback;
}

/** A colour read out of a link: `#rrggbb`, or the default. */
function colourFromLink(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

/**
 * Deserialize C Header options from compact object
 */
function deserializeCHeaderOptions(data: Record<string, unknown>): CHeaderOptions {
  return {
    arrayName: identifierFromLink(data[C_HEADER_KEYS.arrayName], toCIdentifier, "CHARSET"),
    includeGuards: data[C_HEADER_KEYS.includeGuards] !== 0,
    includeComments: data[C_HEADER_KEYS.includeComments] !== 0,
    bytesPerLine: clampInt(data[C_HEADER_KEYS.bytesPerLine], 1, MAX_BYTES_PER_LINE, 8),
  };
}

/**
 * Serialize Assembly options to compact object
 */
function serializeAssemblyOptions(options: AssemblyOptions): Record<string, unknown> {
  const result: Record<string, unknown> = {
    [ASSEMBLY_KEYS.labelName]: options.labelName,
    [ASSEMBLY_KEYS.directive]: options.directive,
  };
  if (!options.useHex) {
    result[ASSEMBLY_KEYS.useHex] = 0;
  }
  if (!options.includeComments) {
    result[ASSEMBLY_KEYS.includeComments] = 0;
  }
  if (options.bytesPerLine !== 8) {
    result[ASSEMBLY_KEYS.bytesPerLine] = options.bytesPerLine;
  }
  return result;
}

/**
 * Deserialize Assembly options from compact object
 */
function deserializeAssemblyOptions(data: Record<string, unknown>): AssemblyOptions {
  return {
    labelName: identifierFromLink(data[ASSEMBLY_KEYS.labelName], toAsmLabel, "charset"),
    directive: ASSEMBLY_DIRECTIVES.find((offered) => offered === data[ASSEMBLY_KEYS.directive]) ?? ".byte",
    useHex: data[ASSEMBLY_KEYS.useHex] !== 0,
    includeComments: data[ASSEMBLY_KEYS.includeComments] !== 0,
    bytesPerLine: clampInt(data[ASSEMBLY_KEYS.bytesPerLine], 1, MAX_BYTES_PER_LINE, 8),
  };
}

/**
 * Serialize PNG options to compact object
 */
function serializePngOptions(options: PngOptions): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  if (options.columns !== 16) result[PNG_KEYS.columns] = options.columns;
  if (options.scale !== 4) result[PNG_KEYS.scale] = options.scale;
  if (!options.showGrid) result[PNG_KEYS.showGrid] = 0;
  if (options.gridColor !== "#4a4a4a") result[PNG_KEYS.gridColor] = options.gridColor;
  if (options.foregroundColor !== "#ffffff") result[PNG_KEYS.foregroundColor] = options.foregroundColor;
  if (options.backgroundColor !== "#000000") result[PNG_KEYS.backgroundColor] = options.backgroundColor;
  if (options.transparent) result[PNG_KEYS.transparent] = 1;
  if (!options.scanlines) result[PNG_KEYS.scanlines] = 0;
  if (options.scanlinesIntensity !== 50) result[PNG_KEYS.scanlinesIntensity] = options.scanlinesIntensity;
  if (!options.bloom) result[PNG_KEYS.bloom] = 0;
  if (options.bloomIntensity !== 40) result[PNG_KEYS.bloomIntensity] = options.bloomIntensity;

  return result;
}

/**
 * Deserialize PNG options from compact object
 */
function deserializePngOptions(data: Record<string, unknown>): PngOptions {
  return {
    columns: clampInt(data[PNG_KEYS.columns], 1, MAX_COLUMNS, 16),
    scale: clampInt(data[PNG_KEYS.scale], 1, MAX_SCALE, 4),
    showGrid: data[PNG_KEYS.showGrid] !== 0,
    gridColor: colourFromLink(data[PNG_KEYS.gridColor], "#4a4a4a"),
    foregroundColor: colourFromLink(data[PNG_KEYS.foregroundColor], "#ffffff"),
    backgroundColor: colourFromLink(data[PNG_KEYS.backgroundColor], "#000000"),
    transparent: data[PNG_KEYS.transparent] === 1,
    scanlines: data[PNG_KEYS.scanlines] !== 0,
    scanlinesIntensity: clampInt(data[PNG_KEYS.scanlinesIntensity], 0, 100, 50),
    bloom: data[PNG_KEYS.bloom] !== 0,
    bloomIntensity: clampInt(data[PNG_KEYS.bloomIntensity], 0, 100, 40),
  };
}

/**
 * Serialize Reference Sheet options to compact object
 */
function serializeReferenceSheetOptions(options: ReferenceSheetOptions): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  if (options.outputFormat !== "png") result[REF_SHEET_KEYS.outputFormat] = compactValue(options.outputFormat);
  if (options.columns !== 16) result[REF_SHEET_KEYS.columns] = options.columns;
  if (options.scale !== 4) result[REF_SHEET_KEYS.scale] = options.scale;
  if (options.layout !== "grid") result[REF_SHEET_KEYS.layout] = compactValue(options.layout);
  if (!options.showHex) result[REF_SHEET_KEYS.showHex] = 0;
  if (options.showDecimal) result[REF_SHEET_KEYS.showDecimal] = 1;
  if (options.showOctal) result[REF_SHEET_KEYS.showOctal] = 1;
  if (options.showBinary) result[REF_SHEET_KEYS.showBinary] = 1;
  if (!options.showAscii) result[REF_SHEET_KEYS.showAscii] = 0;
  if (options.showNonPrintableAscii) result[REF_SHEET_KEYS.showNonPrintableAscii] = 1;
  if (!options.showGroupLabel) result[REF_SHEET_KEYS.showGroupLabel] = 0;
  if (options.foregroundColor !== "#ffffff") result[REF_SHEET_KEYS.foregroundColor] = options.foregroundColor;
  if (options.backgroundColor !== "#000000") result[REF_SHEET_KEYS.backgroundColor] = options.backgroundColor;
  if (options.sheetBackgroundColor !== "#1a1a2e")
    result[REF_SHEET_KEYS.sheetBackgroundColor] = options.sheetBackgroundColor;
  if (options.labelColor !== "#888888") result[REF_SHEET_KEYS.labelColor] = options.labelColor;
  if (options.title !== DEFAULT_REFERENCE_SHEET_TITLE) result[REF_SHEET_KEYS.title] = options.title;
  if (!options.showTitle) result[REF_SHEET_KEYS.showTitle] = 0;
  if (options.titleColor !== "#ffffff") result[REF_SHEET_KEYS.titleColor] = options.titleColor;
  if (options.groupLabelColor !== "#ffffff") result[REF_SHEET_KEYS.groupLabelColor] = options.groupLabelColor;
  if (options.hexColor !== "#888888") result[REF_SHEET_KEYS.hexColor] = options.hexColor;
  if (options.decimalColor !== "#888888") result[REF_SHEET_KEYS.decimalColor] = options.decimalColor;
  if (options.octalColor !== "#888888") result[REF_SHEET_KEYS.octalColor] = options.octalColor;
  if (options.binaryColor !== "#888888") result[REF_SHEET_KEYS.binaryColor] = options.binaryColor;
  if (options.asciiColor !== "#ffffff") result[REF_SHEET_KEYS.asciiColor] = options.asciiColor;
  if (options.nonPrintableAsciiColor !== "#666666")
    result[REF_SHEET_KEYS.nonPrintableAsciiColor] = options.nonPrintableAsciiColor;
  if (!options.scanlines) result[REF_SHEET_KEYS.scanlines] = 0;
  if (options.scanlinesIntensity !== 50) result[REF_SHEET_KEYS.scanlinesIntensity] = options.scanlinesIntensity;
  if (!options.bloom) result[REF_SHEET_KEYS.bloom] = 0;
  if (options.bloomIntensity !== 40) result[REF_SHEET_KEYS.bloomIntensity] = options.bloomIntensity;

  return result;
}

/**
 * Deserialize Reference Sheet options from compact object
 */
function deserializeReferenceSheetOptions(data: Record<string, unknown>): ReferenceSheetOptions {
  return {
    outputFormat: (expandValue((data[REF_SHEET_KEYS.outputFormat] as string) ?? "png") ??
      "png") as ReferenceSheetOutputFormat,
    columns: clampInt(data[REF_SHEET_KEYS.columns], 1, MAX_COLUMNS, 16),
    scale: clampInt(data[REF_SHEET_KEYS.scale], 1, MAX_SCALE, 4),
    layout: (expandValue((data[REF_SHEET_KEYS.layout] as string) ?? "g") ?? "grid") as "grid" | "table",
    showHex: data[REF_SHEET_KEYS.showHex] !== 0,
    showDecimal: data[REF_SHEET_KEYS.showDecimal] === 1,
    showOctal: data[REF_SHEET_KEYS.showOctal] === 1,
    showBinary: data[REF_SHEET_KEYS.showBinary] === 1,
    showAscii: data[REF_SHEET_KEYS.showAscii] !== 0,
    showNonPrintableAscii: data[REF_SHEET_KEYS.showNonPrintableAscii] === 1,
    showGroupLabel: data[REF_SHEET_KEYS.showGroupLabel] !== 0,
    foregroundColor: colourFromLink(data[REF_SHEET_KEYS.foregroundColor], "#ffffff"),
    backgroundColor: colourFromLink(data[REF_SHEET_KEYS.backgroundColor], "#000000"),
    sheetBackgroundColor: colourFromLink(data[REF_SHEET_KEYS.sheetBackgroundColor], "#1a1a2e"),
    labelColor: colourFromLink(data[REF_SHEET_KEYS.labelColor], "#888888"),
    title: (data[REF_SHEET_KEYS.title] as string) ?? DEFAULT_REFERENCE_SHEET_TITLE,
    showTitle: data[REF_SHEET_KEYS.showTitle] !== 0,
    titleColor: colourFromLink(data[REF_SHEET_KEYS.titleColor], "#ffffff"),
    groupLabelColor: colourFromLink(data[REF_SHEET_KEYS.groupLabelColor], "#ffffff"),
    hexColor: colourFromLink(data[REF_SHEET_KEYS.hexColor], "#888888"),
    decimalColor: colourFromLink(data[REF_SHEET_KEYS.decimalColor], "#888888"),
    octalColor: colourFromLink(data[REF_SHEET_KEYS.octalColor], "#888888"),
    binaryColor: colourFromLink(data[REF_SHEET_KEYS.binaryColor], "#888888"),
    asciiColor: colourFromLink(data[REF_SHEET_KEYS.asciiColor], "#ffffff"),
    nonPrintableAsciiColor: colourFromLink(data[REF_SHEET_KEYS.nonPrintableAsciiColor], "#666666"),
    scanlines: data[REF_SHEET_KEYS.scanlines] !== 0,
    scanlinesIntensity: clampInt(data[REF_SHEET_KEYS.scanlinesIntensity], 0, 100, 50),
    bloom: data[REF_SHEET_KEYS.bloom] !== 0,
    bloomIntensity: clampInt(data[REF_SHEET_KEYS.bloomIntensity], 0, 100, 40),
  };
}

// ============================================================================
// Main Serialization Functions
// ============================================================================

/**
 * Serialize format options to a compact object for URL encoding
 */
export function serializeFormatOptionsToObject(options: FormatOptions): Record<string, unknown> {
  const result: Record<string, unknown> = {
    [FORMAT_KEYS.version]: URL_FORMAT_VERSION,
    [FORMAT_KEYS.format]: compactValue(options.format),
  };

  switch (options.format) {
    case "binary":
      result[FORMAT_KEYS.padding] = compactValue(options.padding);
      result[FORMAT_KEYS.bitDirection] = compactValue(options.bitDirection);
      result[FORMAT_KEYS.byteOrder] = compactValue(options.byteOrder);
      result[FORMAT_KEYS.layoutOptions] = serializeLayoutOptions(options.layoutOptions);
      break;

    case "source-code":
      result[FORMAT_KEYS.language] = compactValue(options.language);
      result[FORMAT_KEYS.padding] = compactValue(options.padding);
      result[FORMAT_KEYS.bitDirection] = compactValue(options.bitDirection);
      result[FORMAT_KEYS.byteOrder] = compactValue(options.byteOrder);
      result[FORMAT_KEYS.cHeaderOptions] = serializeCHeaderOptions(options.cHeaderOptions);
      result[FORMAT_KEYS.assemblyOptions] = serializeAssemblyOptions(options.assemblyOptions);
      result[FORMAT_KEYS.multiRomOutput] = compactValue(options.multiRomOutput);
      break;

    case "png":
      result[FORMAT_KEYS.pngOptions] = serializePngOptions(options.pngOptions);
      result[FORMAT_KEYS.multiRomOutput] = compactValue(options.multiRomOutput);
      break;

    case "reference-sheet":
      result[FORMAT_KEYS.referenceSheetOptions] = serializeReferenceSheetOptions(options.referenceSheetOptions);
      break;

    case "json":
      if (!options.prettyPrint) result[FORMAT_KEYS.prettyPrint] = 0;
      if (!options.includePixelData) result[FORMAT_KEYS.includePixelData] = 0;
      if (!options.includeMetadata) result[FORMAT_KEYS.includeMetadata] = 0;
      if (!options.includeConfig) result[FORMAT_KEYS.includeConfig] = 0;
      break;

    case "psf":
      if (options.unicodeTable) result[FORMAT_KEYS.unicodeTable] = 1;
      break;

    case "bdf":
      if (options.fontName) result[FORMAT_KEYS.fontName] = options.fontName;
      break;
  }

  return result;
}

/**
 * Deserialize format options from a compact object
 */
export function deserializeFormatOptionsFromObject(
  data: Record<string, unknown>,
  format?: WizardExportFormat,
): FormatOptions | null {
  const version = data[FORMAT_KEYS.version] ?? URL_FORMAT_VERSION;
  if (version !== URL_FORMAT_VERSION) return null;

  const formatValue = format ?? (expandValue(data[FORMAT_KEYS.format] as string) as WizardExportFormat);
  if (!formatValue) return null;

  switch (formatValue) {
    case "binary": {
      const layoutData = data[FORMAT_KEYS.layoutOptions] as Record<string, unknown>;
      const layoutOptions = layoutData ? deserializeLayoutOptions(layoutData) : null;
      if (!layoutOptions) return null;

      return {
        format: "binary",
        padding: expandValue(data[FORMAT_KEYS.padding] as string) as PaddingDirection,
        bitDirection: expandValue(data[FORMAT_KEYS.bitDirection] as string) as BitDirection,
        byteOrder: expandValue(data[FORMAT_KEYS.byteOrder] as string) as ByteOrder,
        layoutOptions,
      } satisfies BinaryFormatOptions;
    }

    case "source-code": {
      const cHeaderData = data[FORMAT_KEYS.cHeaderOptions] as Record<string, unknown>;
      const assemblyData = data[FORMAT_KEYS.assemblyOptions] as Record<string, unknown>;

      return {
        format: "source-code",
        language: expandValue(data[FORMAT_KEYS.language] as string) as SourceCodeFormatOptions["language"],
        padding: expandValue(data[FORMAT_KEYS.padding] as string) as PaddingDirection,
        bitDirection: expandValue(data[FORMAT_KEYS.bitDirection] as string) as BitDirection,
        byteOrder: expandValue(data[FORMAT_KEYS.byteOrder] as string) as ByteOrder,
        cHeaderOptions: cHeaderData
          ? deserializeCHeaderOptions(cHeaderData)
          : { arrayName: "CHARSET", includeGuards: true, includeComments: true, bytesPerLine: 8 },
        assemblyOptions: assemblyData
          ? deserializeAssemblyOptions(assemblyData)
          : { labelName: "charset", directive: ".byte", useHex: true, includeComments: true, bytesPerLine: 8 },
        multiRomOutput: expandValue(
          data[FORMAT_KEYS.multiRomOutput] as string,
        ) as SourceCodeFormatOptions["multiRomOutput"],
      } satisfies SourceCodeFormatOptions;
    }

    case "png": {
      const pngData = data[FORMAT_KEYS.pngOptions] as Record<string, unknown>;
      return {
        format: "png",
        pngOptions: pngData
          ? deserializePngOptions(pngData)
          : {
              columns: 16,
              scale: 4,
              showGrid: true,
              gridColor: "#4a4a4a",
              foregroundColor: "#ffffff",
              backgroundColor: "#000000",
              transparent: false,
              scanlines: true,
              scanlinesIntensity: 50,
              bloom: true,
              bloomIntensity: 40,
            },
        multiRomOutput: expandValue(data[FORMAT_KEYS.multiRomOutput] as string) as PngFormatOptions["multiRomOutput"],
      } satisfies PngFormatOptions;
    }

    case "reference-sheet": {
      const refSheetData = data[FORMAT_KEYS.referenceSheetOptions] as Record<string, unknown>;
      return {
        format: "reference-sheet",
        referenceSheetOptions: refSheetData
          ? deserializeReferenceSheetOptions(refSheetData)
          : {
              outputFormat: "png",
              columns: 16,
              scale: 4,
              layout: "grid",
              showHex: true,
              showDecimal: false,
              showOctal: false,
              showBinary: false,
              showAscii: true,
              showNonPrintableAscii: false,
              showGroupLabel: true,
              foregroundColor: "#ffffff",
              backgroundColor: "#000000",
              sheetBackgroundColor: "#1a1a2e",
              labelColor: "#888888",
              title: "Character Set",
              showTitle: true,
              titleColor: "#ffffff",
              groupLabelColor: "#ffffff",
              hexColor: "#888888",
              decimalColor: "#888888",
              octalColor: "#888888",
              binaryColor: "#888888",
              asciiColor: "#ffffff",
              nonPrintableAsciiColor: "#666666",
              scanlines: true,
              scanlinesIntensity: 50,
              bloom: true,
              bloomIntensity: 40,
            },
      } satisfies ReferenceSheetFormatOptions;
    }

    case "json":
      return {
        format: "json",
        prettyPrint: data[FORMAT_KEYS.prettyPrint] !== 0,
        includePixelData: data[FORMAT_KEYS.includePixelData] !== 0,
        includeMetadata: data[FORMAT_KEYS.includeMetadata] !== 0,
        includeConfig: data[FORMAT_KEYS.includeConfig] !== 0,
      } satisfies JsonFormatOptions;

    case "psf":
      return { format: "psf", unicodeTable: data[FORMAT_KEYS.unicodeTable] === 1 } satisfies PsfFormatOptions;

    case "bdf": {
      // A link is text anyone can write: a name of a sane length, and nothing that is not text.
      const fontName = data[FORMAT_KEYS.fontName];
      return { format: "bdf", fontName: typeof fontName === "string" ? fontName.slice(0, BDF_FONT_NAME_MAX) : "" } satisfies BdfFormatOptions;
    }

    default:
      return null;
  }
}

/**
 * Serialize format options to a compressed base64url string for the URL hash
 */
export function serializeFormatOptions(options: FormatOptions): string {
  try {
    const obj = serializeFormatOptionsToObject(options);
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    const compressed = compressData(bytes);
    return base64urlEncode(compressed);
  } catch {
    return "";
  }
}

/**
 * Deserialize format options from a compressed base64url string
 */
export function deserializeFormatOptions(encoded: string, format?: WizardExportFormat): FormatOptions | null {
  if (!encoded) return null;

  try {
    const compressed = base64urlDecode(encoded);
    const bytes = decompressData(compressed);
    const json = new TextDecoder().decode(bytes);
    const obj = JSON.parse(json) as Record<string, unknown>;
    return deserializeFormatOptionsFromObject(obj, format);
  } catch {
    return null;
  }
}

// ============================================================================
// URL Building and Parsing
// ============================================================================

/**
 * Build a full wizard URL with query params and hash
 */
export function buildWizardUrl(state: WizardUrlFullState, pathname: string): string {
  const params = new URLSearchParams();

  if (state.ids && state.ids.length > 0) {
    params.set("ids", state.ids.join(","));
  }

  if (state.format) {
    params.set("format", state.format);
  }

  if (state.step && state.step > 1) {
    params.set("step", state.step.toString());
  }

  if (state.source) {
    params.set("source", state.source);
  }

  if (state.filename) {
    params.set("fn", state.filename);
  }

  // Build query string
  const queryString = params.toString();
  let url = pathname;
  if (queryString) {
    url += "?" + queryString;
  }

  // Add format options to hash
  if (state.formatOptions) {
    const hash = serializeFormatOptions(state.formatOptions);
    if (hash) {
      url += "#" + hash;
    }
  }

  return url;
}

/**
 * Parse a full wizard URL (query params + hash) into state
 */
export function parseWizardFullUrl(searchParams: URLSearchParams, hash: string): WizardUrlFullState {
  const state: WizardUrlFullState = {};

  // Parse query params
  const ids = searchParams.get("ids");
  if (ids) {
    state.ids = ids.split(",").filter(Boolean);
  }

  const format = searchParams.get("format");
  if (format && isValidFormat(format)) {
    state.format = format;
  }

  const step = searchParams.get("step");
  if (step) {
    const stepNum = parseInt(step, 10);
    if (stepNum >= 1 && stepNum <= 4) {
      state.step = stepNum as WizardStep;
    }
  }

  const source = searchParams.get("source");
  if (source && isValidSource(source)) {
    state.source = source;
  }

  const filename = searchParams.get("fn");
  if (filename) {
    state.filename = filename;
  }

  // Parse hash for format options
  if (hash) {
    const formatOptions = deserializeFormatOptions(hash, state.format);
    if (formatOptions) {
      state.formatOptions = formatOptions;
    }
  }

  return state;
}
