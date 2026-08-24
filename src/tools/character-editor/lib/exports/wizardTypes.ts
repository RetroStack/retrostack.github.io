/**
 * Export Wizard Type System
 *
 * Types for the unified export wizard that supports multiple export formats
 * for single and multi-ROM exports.
 *
 * @module lib/character-editor/exports/wizardTypes
 */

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
export type WizardExportFormat = "binary" | "source-code" | "png" | "reference-sheet" | "json";

/**
 * Category for grouping formats in the UI
 */
export type FormatCategory = "data" | "code" | "visual";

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
  },
  {
    id: "source-code",
    name: "Source Code",
    description: "C/C++ header or assembly include file",
    category: "code",
    extensions: [".h", ".asm", ".zip"],
    supportsMultiRom: true,
    iconColor: "amber",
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
];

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
 * Discriminated union of all format options
 */
export type FormatOptions =
  | BinaryFormatOptions
  | SourceCodeFormatOptions
  | PngFormatOptions
  | ReferenceSheetFormatOptions
  | JsonFormatOptions;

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
 * Parse URL search params into wizard state
 */
export function parseWizardUrlState(searchParams: URLSearchParams): WizardUrlState {
  const state: WizardUrlState = {};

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

  return state;
}

/**
 * Serialize wizard state to URL search params
 */
export function serializeWizardUrlState(state: WizardUrlState): string {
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

  const result = params.toString();
  return result ? `?${result}` : "";
}

/**
 * Check if a string is a valid wizard export format
 */
export function isValidFormat(format: string): format is WizardExportFormat {
  return ["binary", "source-code", "png", "reference-sheet", "json"].includes(format);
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
  type: "hex" | "code" | "image" | "json";
  content: string | Blob;
  /** Additional metadata for display */
  meta?: {
    totalSize?: number;
    lineCount?: number;
    fileCount?: number;
  };
}
