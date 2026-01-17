/**
 * Character ROM Editor - Export Formats
 *
 * Provides export to various formats:
 * - Binary ROM (existing)
 * - C/C++ Header
 * - Assembly Include
 * - PNG Image
 * - Reference Sheet (PNG/PDF)
 *
 * This file re-exports from modular files for backwards compatibility.
 * Direct imports from submodules are also supported.
 *
 * @module lib/character-editor/exports
 */

// Types and constants
export {
  type ExportFormat,
  type CodeOutputFormat,
  type ReferenceSheetOutputFormat,
  type ExportFormatInfo,
  type CHeaderOptions,
  type AssemblyOptions,
  type PngOptions,
  type ReferenceSheetOptions,
  EXPORT_FORMATS,
  getDefaultCHeaderOptions,
  getDefaultAssemblyOptions,
  getDefaultPngOptions,
  getDefaultReferenceSheetOptions,
} from "./exports/types";

// C Header export
export { exportToCHeader } from "./exports/cHeader";

// Assembly export
export { exportToAssembly } from "./exports/assembly";

// PNG export
export { exportToPng } from "./exports/png";

// Reference Sheet exports
export { exportToReferenceSheet, exportToReferenceSheetPdf } from "./exports/referenceSheet";

// Preview utilities
export { getHexPreview, getHexPreviewWithBytes, getBitLayoutVisualization } from "./exports/preview";
