/**
 * Character ROM Editor - Export Types and Interfaces
 *
 * Common types, interfaces, and constants for export functionality.
 *
 * @module lib/character-editor/exports/types
 */

/**
 * Export format types
 */
export type ExportFormat = "binary" | "code" | "png" | "reference-sheet";

/**
 * Code export output format (C Header or Assembly)
 */
export type CodeOutputFormat = "c-header" | "assembly";

/**
 * Reference sheet output format (PNG or PDF)
 */
export type ReferenceSheetOutputFormat = "png" | "pdf";

/**
 * Export format metadata
 */
export interface ExportFormatInfo {
  id: ExportFormat;
  name: string;
  description: string;
  extension: string;
  mimeType: string;
}

/**
 * Available export formats
 */
export const EXPORT_FORMATS: ExportFormatInfo[] = [
  {
    id: "binary",
    name: "Binary ROM",
    description: "Raw binary data for direct ROM programming",
    extension: ".bin",
    mimeType: "application/octet-stream",
  },
  {
    id: "code",
    name: "Source Code",
    description: "C/C++ header or assembly include file",
    extension: ".h",
    mimeType: "text/x-c",
  },
  {
    id: "png",
    name: "PNG Image",
    description: "Character sheet image",
    extension: ".png",
    mimeType: "image/png",
  },
  {
    id: "reference-sheet",
    name: "Reference Sheet",
    description: "Printable reference with character codes",
    extension: ".png",
    mimeType: "image/png",
  },
];

/**
 * C/C++ Header export options
 */
export interface CHeaderOptions {
  arrayName: string;
  includeGuards: boolean;
  includeComments: boolean;
  bytesPerLine: number;
}

/**
 * Assembly export options
 */
export interface AssemblyOptions {
  labelName: string;
  directive: ".byte" | "db" | ".db" | "DC.B";
  useHex: boolean;
  includeComments: boolean;
  bytesPerLine: number;
}

/**
 * PNG export options
 */
export interface PngOptions {
  columns: number;
  scale: number;
  showGrid: boolean;
  gridColor: string;
  foregroundColor: string;
  backgroundColor: string;
  transparent: boolean;
  /** Whether scanlines effect is enabled */
  scanlines: boolean;
  /** Scanlines intensity (0-100) */
  scanlinesIntensity: number;
  /** Whether bloom/glow effect is enabled */
  bloom: boolean;
  /** Bloom intensity (0-100) */
  bloomIntensity: number;
}

/**
 * Reference sheet export options
 */
export interface ReferenceSheetOptions {
  outputFormat: ReferenceSheetOutputFormat;
  columns: number;
  scale: number;
  layout: "grid" | "table";
  showHex: boolean;
  showDecimal: boolean;
  showOctal: boolean;
  showBinary: boolean;
  showAscii: boolean;
  showNonPrintableAscii: boolean;
  showGroupLabel: boolean;
  foregroundColor: string;
  backgroundColor: string;
  sheetBackgroundColor: string;
  labelColor: string;
  title: string;
  showTitle: boolean;
  // Individual label colors
  titleColor: string;
  groupLabelColor: string;
  hexColor: string;
  decimalColor: string;
  octalColor: string;
  binaryColor: string;
  asciiColor: string;
  nonPrintableAsciiColor: string;
  /** Whether scanlines effect is enabled */
  scanlines: boolean;
  /** Scanlines intensity (0-100) */
  scanlinesIntensity: number;
  /** Whether bloom/glow effect is enabled */
  bloom: boolean;
  /** Bloom intensity (0-100) */
  bloomIntensity: number;
}

/**
 * Default C Header options
 */
export function getDefaultCHeaderOptions(name: string): CHeaderOptions {
  // Sanitize name for C identifier
  const sanitized = name
    .replace(/[^a-zA-Z0-9_]/g, "_")
    .replace(/^[0-9]/, "_$&")
    .toUpperCase();

  return {
    arrayName: sanitized || "CHARSET",
    includeGuards: true,
    includeComments: true,
    bytesPerLine: 8,
  };
}

/**
 * Default Assembly options
 */
export function getDefaultAssemblyOptions(name: string): AssemblyOptions {
  const sanitized = name
    .replace(/[^a-zA-Z0-9_]/g, "_")
    .replace(/^[0-9]/, "_$&")
    .toLowerCase();

  return {
    labelName: sanitized || "charset",
    directive: ".byte",
    useHex: true,
    includeComments: true,
    bytesPerLine: 8,
  };
}

/**
 * Default PNG options
 */
export function getDefaultPngOptions(): PngOptions {
  return {
    columns: 16,
    scale: 4,
    showGrid: true,
    gridColor: "#4a4a4a",
    foregroundColor: "#ffffff",
    backgroundColor: "#000000",
    transparent: false,
    scanlines: false,
    scanlinesIntensity: 50,
    bloom: false,
    bloomIntensity: 40,
  };
}

/**
 * Default Reference Sheet options
 */
export function getDefaultReferenceSheetOptions(name: string): ReferenceSheetOptions {
  return {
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
    title: name || "Character Set",
    showTitle: true,
    // Individual label colors
    titleColor: "#ffffff",
    groupLabelColor: "#ffffff",
    hexColor: "#888888",
    decimalColor: "#888888",
    octalColor: "#888888",
    binaryColor: "#888888",
    asciiColor: "#ffffff",
    nonPrintableAsciiColor: "#666666",
    scanlines: false,
    scanlinesIntensity: 50,
    bloom: false,
    bloomIntensity: 40,
  };
}
