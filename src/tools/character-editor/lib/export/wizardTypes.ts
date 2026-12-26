/**
 * Export Wizard Type System
 *
 * Types for the unified export wizard that supports multiple export formats
 * for single and multi-ROM exports.
 *
 * @module lib/character-editor/export/wizardTypes
 */

import { formatCount } from "@/core/lib/utils/formatting";
import type {
  CHeaderOptions,
  AssemblyOptions,
  PngOptions,
  ReferenceSheetOptions,
} from "./types";
import type { LayoutOptions } from "./multiTypes";
import type { PaddingDirection, BitDirection, ByteOrder } from "@/tools/character-editor/lib/types";

/**
 * Wizard steps
 */
export type WizardStep = 1 | 2 | 3 | 4;

/**
 * Step labels for the wizard
 */
export const WIZARD_STEP_LABELS = ["Select ROMs", "Format", "Options", "Export"];

/**
 * All available export formats in the wizard
 */
export type WizardExportFormat = "binary" | "source-code" | "png" | "reference-sheet" | "json" | "psf" | "bdf";

/**
 * Category for grouping formats in the UI
 */
export type FormatCategory = "data" | "code" | "visual" | "font";

/**
 * Metadata about an export format for UI display
 */
export interface ExportFormatMeta {
  id: WizardExportFormat;
  name: string;
  description: string;
  category: FormatCategory;
  extensions: string[];
  supportsMultiRom: boolean;
  /** Icon color for the format card */
  iconColor: "cyan" | "pink" | "amber" | "violet";
  /** Whether this format requires all entries to be character sets */
  requiresCharacterSet?: boolean;
  /** Message to show when format is disabled due to raw binaries */
  disabledReason?: string;
}

/**
 * Export format metadata for all wizard formats
 */
export const WIZARD_FORMAT_INFO: ExportFormatMeta[] = [
  {
    id: "binary",
    name: "Binary ROM",
    description: "Raw binary data for direct ROM programming",
    category: "data",
    extensions: [".bin", ".zip"],
    supportsMultiRom: true,
    iconColor: "cyan",
  },
  {
    id: "json",
    name: "JSON Data",
    description: "Structured data for web and apps",
    category: "data",
    extensions: [".json"],
    supportsMultiRom: true,
    iconColor: "cyan",
    requiresCharacterSet: true,
    disabledReason: "JSON export requires character sets (not raw binaries)",
  },
  {
    id: "source-code",
    name: "Source Code",
    description: "C/C++ header or assembly include file",
    category: "code",
    extensions: [".h", ".asm", ".zip"],
    supportsMultiRom: true,
    iconColor: "amber",
    // Written from a set's characters, one array or table each. A raw binary has none.
    requiresCharacterSet: true,
    disabledReason: "Source code export requires character sets (not raw binaries)",
  },
  {
    id: "png",
    name: "PNG Image",
    description: "Character sheet image",
    category: "visual",
    extensions: [".png", ".zip"],
    supportsMultiRom: true,
    iconColor: "pink",
    requiresCharacterSet: true,
    disabledReason: "PNG export requires character sets (not raw binaries)",
  },
  {
    id: "reference-sheet",
    name: "Reference Sheet",
    description: "Printable reference with character codes",
    category: "visual",
    extensions: [".pdf"],
    supportsMultiRom: true,
    iconColor: "violet",
    requiresCharacterSet: true,
    disabledReason: "Reference sheets require character sets (not raw binaries)",
  },
  {
    id: "psf",
    name: "PSF Font",
    description: "PC Screen Font (PSF2) for the Linux console",
    category: "font",
    extensions: [".psf", ".zip"],
    supportsMultiRom: true,
    iconColor: "violet",
    requiresCharacterSet: true,
    disabledReason: "PSF fonts require character sets (not raw binaries)",
  },
  {
    id: "bdf",
    name: "BDF Font",
    description: "X11 bitmap font, as text",
    category: "font",
    extensions: [".bdf", ".zip"],
    supportsMultiRom: true,
    iconColor: "violet",
    requiresCharacterSet: true,
    disabledReason: "BDF fonts require character sets (not raw binaries)",
  },
];

/** A format in running text, as the wizard's subtitle and summary say it: "source code", "PSF". */
export function formatWords(format: WizardExportFormat): string {
  return format === "psf" || format === "bdf" ? format.toUpperCase() : format.replace("-", " ");
}

/**
 * Code output format for source code export
 */
export type SourceCodeLanguage = "c-header" | "assembly";

/**
 * Multi-ROM output mode for formats that support it
 */
export type MultiRomOutputMode = "combined" | "separate-zip";

/**
 * Binary format-specific options
 */
export interface BinaryFormatOptions {
  format: "binary";
  /** Byte layout settings */
  padding: PaddingDirection;
  bitDirection: BitDirection;
  byteOrder: ByteOrder;
  /** Multi-ROM layout options (only when multiple ROMs selected) */
  layoutOptions: LayoutOptions;
}

/**
 * Source code format-specific options
 */
export interface SourceCodeFormatOptions {
  format: "source-code";
  language: SourceCodeLanguage;
  /** Byte layout settings */
  padding: PaddingDirection;
  bitDirection: BitDirection;
  byteOrder: ByteOrder;
  /** C Header options (when language is c-header) */
  cHeaderOptions: CHeaderOptions;
  /** Assembly options (when language is assembly) */
  assemblyOptions: AssemblyOptions;
  /** How to output multiple ROMs */
  multiRomOutput: MultiRomOutputMode;
}

/**
 * PNG format-specific options
 */
export interface PngFormatOptions {
  format: "png";
  pngOptions: PngOptions;
  /** How to output multiple ROMs */
  multiRomOutput: MultiRomOutputMode;
}

/**
 * Reference sheet format-specific options
 */
export interface ReferenceSheetFormatOptions {
  format: "reference-sheet";
  referenceSheetOptions: ReferenceSheetOptions;
  /** For multi-ROM: always multi-page PDF */
}

/**
 * JSON format-specific options
 */
export interface JsonFormatOptions {
  format: "json";
  /** Pretty print the JSON output */
  prettyPrint: boolean;
  /** Include raw pixel data arrays */
  includePixelData: boolean;
  /** Include metadata */
  includeMetadata: boolean;
  /** Include config */
  includeConfig: boolean;
}

/**
 * Default JSON options
 */
export function getDefaultJsonOptions(): JsonFormatOptions {
  return {
    format: "json",
    prettyPrint: true,
    includePixelData: true,
    includeMetadata: true,
    includeConfig: true,
  };
}

/**
 * PSF font format-specific options
 */
export interface PsfFormatOptions {
  format: "psf";
  /** Write a Unicode table giving each glyph the code of its place in the set */
  unicodeTable: boolean;
}

/** The longest name a BDF font is given. */
export const BDF_FONT_NAME_MAX = 100;

/**
 * BDF font format-specific options
 */
export interface BdfFormatOptions {
  format: "bdf";
  /** The font's name. Empty means the set's own, which is also what each of several sets gets. */
  fontName: string;
}

/**
 * Discriminated union of all format options
 */
export type FormatOptions =
  | BinaryFormatOptions
  | SourceCodeFormatOptions
  | PngFormatOptions
  | ReferenceSheetFormatOptions
  | JsonFormatOptions
  | PsfFormatOptions
  | BdfFormatOptions;

/**
 * Type guard for binary format
 */
export function isBinaryFormat(options: FormatOptions): options is BinaryFormatOptions {
  return options.format === "binary";
}

/**
 * Type guard for source code format
 */
export function isSourceCodeFormat(options: FormatOptions): options is SourceCodeFormatOptions {
  return options.format === "source-code";
}

/**
 * Type guard for PNG format
 */
export function isPngFormat(options: FormatOptions): options is PngFormatOptions {
  return options.format === "png";
}

/**
 * Type guard for reference sheet format
 */
export function isReferenceSheetFormat(options: FormatOptions): options is ReferenceSheetFormatOptions {
  return options.format === "reference-sheet";
}

/**
 * Type guard for JSON format
 */
export function isJsonFormat(options: FormatOptions): options is JsonFormatOptions {
  return options.format === "json";
}

/**
 * Type of ROM entry
 */
export type RomEntryType = "character-set" | "raw-binary";

/**
 * ROM entry for the wizard
 */
export interface WizardRomEntry {
  id: string;
  name: string;
  characterCount: number;
  size: number;
  colorIndex: number;
  /** Type of ROM - character set or raw binary */
  type: RomEntryType;
  /** A raw binary's bytes: a file from Files that is not a character ROM. A character set's are made from the loaded set. */
  bytes?: Uint8Array;
}

/** What a ROM is, in the line under its name: how many characters, or that it is a raw binary and has none. */
export function romKindLabel(rom: Pick<WizardRomEntry, "type" | "characterCount">): string {
  return rom.type === "raw-binary" ? "Raw binary" : formatCount(rom.characterCount, "char");
}

/**
 * Color palette for ROM entries
 */
export const ROM_COLORS = [
  { name: "Cyan", value: "#00f5ff", class: "text-retro-cyan" },
  { name: "Pink", value: "#ff2a6d", class: "text-retro-pink" },
  { name: "Amber", value: "#ffb800", class: "text-retro-amber" },
  { name: "Violet", value: "#9d4edd", class: "text-retro-violet" },
  { name: "Green", value: "#00ff88", class: "text-green-400" },
  { name: "Blue", value: "#4a90ff", class: "text-blue-400" },
  { name: "Orange", value: "#ff8c00", class: "text-orange-400" },
  { name: "Teal", value: "#20b2aa", class: "text-teal-400" },
];

/**
 * Get color for a ROM by index
 */
export function getRomColor(index: number): (typeof ROM_COLORS)[number] {
  return ROM_COLORS[index % ROM_COLORS.length];
}

/**
 * Valid source tools that can link to the ROM Export wizard
 */
export type WizardSourceTool = "character-rom-editor" | "binary-rom-editor";

/**
 * Back navigation info based on source
 */
export interface WizardBackNavigation {
  url: string;
  text: string;
}

/**
 * Get back navigation info based on source tool
 */
export function getBackNavigation(source?: WizardSourceTool): WizardBackNavigation {
  switch (source) {
    case "character-rom-editor":
      return { url: "/tools/character-rom-editor", text: "Back to Character Editor" };
    case "binary-rom-editor":
      return { url: "/tools/binary-rom-editor", text: "Back to Binary ROM Editor" };
    default:
      return { url: "/tools", text: "Back to Tools" };
  }
}

/**
 * Wizard state for URL serialization
 */
export interface WizardUrlState {
  ids?: string[];
  format?: WizardExportFormat;
  step?: WizardStep;
  source?: WizardSourceTool;
}

/**
 * Check if a string is a valid wizard export format
 */
export function isValidFormat(format: string): format is WizardExportFormat {
  return WIZARD_FORMAT_INFO.some((info) => info.id === format);
}

/**
 * Check if a string is a valid source tool
 */
export function isValidSource(source: string): source is WizardSourceTool {
  return ["character-rom-editor", "binary-rom-editor"].includes(source);
}

/**
 * Extended wizard URL state that includes format options and filename
 */
export interface WizardUrlFullState extends WizardUrlState {
  formatOptions?: FormatOptions;
  filename?: string;
}

/**
 * Preview data returned by the wizard
 */
export interface PreviewData {
  /** "files" is a zip: `content` lists its files, a line each, name then size. */
  type: "hex" | "code" | "image" | "json" | "files";
  content: string | Blob;
  /** Additional metadata for display */
  meta?: {
    totalSize?: number;
    lineCount?: number;
    fileCount?: number;
    /** A PDF's pages, of which an image preview is the first. */
    pageCount?: number;
  };
}
