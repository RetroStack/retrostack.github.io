/**
 * Binary Editor - Export Formats
 *
 * Unified export format definitions and converters.
 * Supports multiple output formats for different use cases.
 *
 * @module lib/binary-editor/export/formats
 */

import { toIntelHex, type IntelHexOptions } from "./intelHex";
import { sRecordFormatFor, toSRecord, type SRecordOptions, type SRecordFormat } from "./sRecord";
import { toCArray, type CArrayOptions } from "./cArray";
import { toAssembly, type AssemblyOptions, type AssemblySyntax } from "./assembly";
import { triggerDownload } from "@/core/lib/download";

/**
 * Export format type
 */
export type ExportFormat =
  | "binary"
  | "intel-hex"
  | "s-record"
  | "c-array"
  | "assembly";

/**
 * Export format metadata
 */
export interface ExportFormatInfo {
  id: ExportFormat;
  name: string;
  description: string;
  extensions: string[];
  mimeType: string;
}

/**
 * All available export formats
 */
export const EXPORT_FORMATS: ExportFormatInfo[] = [
  {
    id: "binary",
    name: "Binary",
    description: "Raw binary data",
    extensions: [".bin", ".rom", ".dat"],
    mimeType: "application/octet-stream",
  },
  {
    id: "intel-hex",
    name: "Intel HEX",
    description: "Intel HEX format for programming EPROMs",
    extensions: [".hex", ".ihex"],
    mimeType: "application/octet-stream",
  },
  {
    id: "s-record",
    name: "Motorola S-Record",
    description: "Motorola S-Record format",
    extensions: [".srec", ".s19", ".s28", ".s37"],
    mimeType: "application/octet-stream",
  },
  {
    id: "c-array",
    name: "C/C++ Header",
    description: "C array for embedding in source code",
    extensions: [".h", ".c"],
    mimeType: "text/x-c",
  },
  {
    id: "assembly",
    name: "Assembly",
    description: "Assembly language data directives",
    extensions: [".asm", ".s", ".inc"],
    mimeType: "text/x-asm",
  },
];

/**
 * Combined export options
 */
export interface ExportOptions {
  /** Export format */
  format: ExportFormat;
  /** File name (without extension) */
  fileName: string;
  /** Intel HEX options */
  intelHex?: IntelHexOptions;
  /** S-Record options */
  sRecord?: SRecordOptions;
  /** C array options */
  cArray?: CArrayOptions;
  /** Assembly options */
  assembly?: AssemblyOptions;
}

/**
 * Export result
 */
export interface ExportResult {
  /** Exported data (Uint8Array for binary, string for text formats) */
  data: Uint8Array | string;
  /** Suggested file name with extension */
  fileName: string;
  /** MIME type */
  mimeType: string;
  /** Whether the data is text (vs binary) */
  isText: boolean;
}

/**
 * Export binary data to the specified format
 *
 * @param data - Binary data to export
 * @param options - Export options
 * @returns Export result with formatted data
 */
export function exportBinary(data: Uint8Array, options: ExportOptions): ExportResult {
  const { format, fileName } = options;

  switch (format) {
    case "binary":
      return {
        data,
        fileName: `${fileName}.bin`,
        mimeType: "application/octet-stream",
        isText: false,
      };

    case "intel-hex": {
      const hexData = toIntelHex(data, options.intelHex);
      return {
        data: hexData,
        fileName: `${fileName}.hex`,
        mimeType: "application/octet-stream",
        isText: true,
      };
    }

    case "s-record": {
      // Named after the format that is written, which is the data's own when none was chosen.
      const srecFormat = options.sRecord?.format ?? sRecordFormatFor(data.length, options.sRecord?.startAddress);
      const srecData = toSRecord(data, options.sRecord);
      const ext = getSRecordExtension(srecFormat);
      return {
        data: srecData,
        fileName: `${fileName}${ext}`,
        mimeType: "application/octet-stream",
        isText: true,
      };
    }

    case "c-array": {
      const cData = toCArray(data, options.cArray);
      return {
        data: cData,
        fileName: `${fileName}.h`,
        mimeType: "text/x-c",
        isText: true,
      };
    }

    case "assembly": {
      const asmData = toAssembly(data, options.assembly);
      const ext = getAssemblyExtension(options.assembly?.syntax);
      return {
        data: asmData,
        fileName: `${fileName}${ext}`,
        mimeType: "text/x-asm",
        isText: true,
      };
    }
  }
}

/**
 * Get file extension for S-Record format
 */
function getSRecordExtension(format: SRecordFormat): string {
  switch (format) {
    case "S19":
      return ".s19";
    case "S28":
      return ".s28";
    case "S37":
      return ".s37";
  }
}

/**
 * Get file extension for assembly syntax
 */
function getAssemblyExtension(syntax?: AssemblySyntax): string {
  switch (syntax) {
    case "motorola":
      return ".s";
    default:
      return ".asm";
  }
}

/**
 * Download exported data as a file
 *
 * @param result - Export result
 */
export function downloadExport(result: ExportResult): void {
  let blob: Blob;

  if (result.isText && typeof result.data === "string") {
    blob = new Blob([result.data], { type: result.mimeType });
  } else if (result.data instanceof Uint8Array) {
    // Copy first: .buffer ignores byteOffset/byteLength, so a Uint8Array that
    // is a view over a larger buffer would be written out in full. Not
    // currently reachable with a view, but the same footgun as the multi-ROM
    // export path, which was.
    const copy = new Uint8Array(result.data);
    blob = new Blob([copy.buffer], { type: result.mimeType });
  } else {
    throw new Error("Invalid export data");
  }

  triggerDownload(blob, result.fileName);
}

// Re-export types and functions from individual modules
export { type IntelHexOptions } from "./intelHex";
export { type SRecordOptions, type SRecordFormat } from "./sRecord";
export { type CArrayOptions, type CArrayDataType } from "./cArray";
export { type AssemblyOptions, type AssemblySyntax, type AssemblyNumberFormat, type AssemblyHexPrefix } from "./assembly";
