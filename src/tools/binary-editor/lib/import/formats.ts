/**
 * Binary Editor - Import Formats
 *
 * Unified import format definitions and parsing.
 * Automatically detects format and parses accordingly.
 *
 * Supported formats:
 * - Binary (raw binary data)
 * - Intel HEX (.hex, .ihex)
 * - Motorola S-Record (.srec, .s19, .s28, .s37)
 * - C/C++ Header (.c, .h)
 * - Assembly (.asm, .s)
 *
 * @module lib/binary-editor/import/formats
 */

import { parseIntelHex, isIntelHex, IntelHexParseError, type IntelHexParseResult } from "@/core/lib/rom/intelHexParser";
import { parseSRecord, isSRecord, SRecordParseError, type SRecordParseResult } from "@/core/lib/rom/sRecordParser";
import { parseCArray, isCArray, CArrayParseError, type CArrayParseResult } from "./cArray";
import { parseAssembly, isAssembly, AssemblyParseError, type AssemblyParseResult } from "./assembly";
import { parseHexDump, isHexDump, HexDumpParseError, type HexDumpParseResult } from "./hexDump";
import { errorMessage } from "@/core/lib/errors";
import type { RomLoadAddresses } from "@/core/lib/rom/handoff";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";

/**
 * Supported import format IDs
 */
export type ImportFormat =
  | "binary"
  | "intel-hex"
  | "s-record"
  | "c-array"
  | "assembly"
  | "hex-dump"
  | "auto";

/**
 * Import format information
 */
export interface ImportFormatInfo {
  /** Format ID */
  id: ImportFormat;
  /** Display name */
  name: string;
  /** Short description */
  description: string;
  /** File extensions */
  extensions: string[];
  /** MIME types */
  mimeTypes: string[];
}

/**
 * Import result
 */
export interface ImportResult {
  /** Parsed binary data */
  data: Uint8Array;
  /** Detected or specified format */
  format: ImportFormat;
  /** Original file name if available */
  fileName?: string;
  /** Starting address (for HEX/SREC formats) */
  startAddress?: number;
  /** Ending address (for HEX/SREC formats) */
  endAddress?: number;
  /** Array/label name (for C/assembly) */
  name?: string;
  /** Entry point (for SREC) */
  entryPoint?: number;
  /** Any warnings during parsing */
  warnings: string[];
}

/** Where a parsed file said its bytes go: what a document keeps of it, and an export starts from. */
export function loadAddressesOf(result: ImportResult): RomLoadAddresses | undefined {
  const addresses: RomLoadAddresses = {
    ...(result.startAddress !== undefined && { baseAddress: result.startAddress }),
    ...(result.entryPoint !== undefined && { entryPoint: result.entryPoint }),
    // `name` is the header only for an S-record; for a C array or assembly it is the array's or the label's.
    ...(result.format === "s-record" && result.name && { header: result.name }),
  };
  return Object.keys(addresses).length > 0 ? addresses : undefined;
}

/**
 * Available import formats. The import page draws a card for each from the
 * name and the description here, so what it calls a format on the card is
 * what it calls it everywhere else.
 */
export const IMPORT_FORMATS: ImportFormatInfo[] = [
  {
    id: "auto",
    name: "Auto-Detect",
    description: "Automatically detect the file format based on content and extension.",
    extensions: ["*"],
    mimeTypes: ["*"],
  },
  {
    id: "binary",
    name: "Binary File",
    description: "Raw binary data (.bin, .rom, .raw)",
    extensions: [".bin", ".rom", ".raw", ".dat"],
    mimeTypes: ["application/octet-stream"],
  },
  {
    id: "intel-hex",
    name: "Intel HEX",
    description: "Intel HEX format for EPROMs and microcontrollers (.hex, .ihex)",
    extensions: [".hex", ".ihex", ".h86", ".h80"],
    mimeTypes: ["text/x-hex"],
  },
  {
    id: "s-record",
    name: "Motorola S-Record",
    description: "Motorola S-record format for embedded systems (.srec, .s19)",
    extensions: [".srec", ".s19", ".s28", ".s37", ".mot", ".sx"],
    mimeTypes: ["text/x-srec"],
  },
  {
    id: "c-array",
    name: "C/C++ Array",
    description: "C/C++ source code with byte array declaration (.c, .h)",
    extensions: [".c", ".h", ".cpp", ".hpp"],
    mimeTypes: ["text/x-c", "text/x-c++"],
  },
  {
    id: "assembly",
    name: "Assembly Data",
    description: "Assembly source with data directives (.asm, .s)",
    extensions: [".asm", ".s", ".a65", ".z80"],
    mimeTypes: ["text/x-asm"],
  },
  {
    id: "hex-dump",
    name: "Hex Dump",
    description: "Bytes written out as hex: xxd output, a monitor's ADDR: listing, or the bytes alone",
    extensions: [".xxd", ".hexdump"],
    mimeTypes: ["text/plain"],
  },
];

/** Whether every byte is printable ASCII, a tab or a line break: text, as far as the formats here go. */
export const isTextContent = (content: Uint8Array) =>
  content.every((b) => (b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d);

/**
 * Detect format from content
 *
 * @param content - File content (string or binary)
 * @returns Detected format ID
 */
export function detectFormat(content: string | Uint8Array): ImportFormat {
  // Binary data
  if (content instanceof Uint8Array) {
    if (!isTextContent(content)) {
      return "binary";
    }
    // Convert to string for text detection
    content = new TextDecoder().decode(content);
  }

  // Check text formats in order of specificity
  if (isIntelHex(content)) {
    return "intel-hex";
  }

  if (isSRecord(content)) {
    return "s-record";
  }

  if (isCArray(content)) {
    return "c-array";
  }

  if (isAssembly(content)) {
    return "assembly";
  }

  // Last of the text formats: nothing marks a hex dump but its being all hex bytes.
  if (isHexDump(content)) {
    return "hex-dump";
  }

  // Default to binary
  return "binary";
}

/**
 * Detect format from file extension
 *
 * @param fileName - File name with extension
 * @returns Detected format ID
 */
export function detectFormatFromExtension(fileName: string): ImportFormat {
  const ext = "." + fileName.split(".").pop()?.toLowerCase();

  for (const format of IMPORT_FORMATS) {
    if (format.id === "auto") continue;
    if (format.extensions.includes(ext)) {
      return format.id;
    }
  }

  return "binary";
}

/**
 * Parse content using specified or auto-detected format
 *
 * @param content - File content
 * @param format - Format to use (or 'auto' for detection)
 * @param fileName - Optional file name for metadata
 * @returns Import result with binary data
 */
export function parseImport(
  content: string | Uint8Array,
  format: ImportFormat = "auto",
  fileName?: string
): ImportResult {
  // Auto-detect format if needed
  if (format === "auto") {
    format = detectFormat(content);
  }

  // For binary format, just return the data
  if (format === "binary") {
    const data =
      content instanceof Uint8Array
        ? content
        : new TextEncoder().encode(content);
    return {
      data,
      format: "binary",
      fileName,
      warnings: [],
    };
  }

  // Convert Uint8Array to string for text formats
  const text =
    content instanceof Uint8Array
      ? new TextDecoder().decode(content)
      : content;

  switch (format) {
    case "intel-hex": {
      const result: IntelHexParseResult = parseIntelHex(text, MAX_FILE_SIZE);
      return {
        data: result.data,
        format: "intel-hex",
        fileName,
        startAddress: result.startAddress,
        endAddress: result.endAddress,
        warnings: result.warnings,
      };
    }

    case "s-record": {
      const result: SRecordParseResult = parseSRecord(text, MAX_FILE_SIZE);
      return {
        data: result.data,
        format: "s-record",
        fileName,
        startAddress: result.startAddress,
        endAddress: result.endAddress,
        name: result.header,
        entryPoint: result.entryPoint,
        warnings: result.warnings,
      };
    }

    case "c-array": {
      const result: CArrayParseResult = parseCArray(text);
      return {
        data: result.data,
        format: "c-array",
        fileName,
        name: result.arrayName,
        warnings: result.warnings,
      };
    }

    case "assembly": {
      const result: AssemblyParseResult = parseAssembly(text);
      return {
        data: result.data,
        format: "assembly",
        fileName,
        name: result.label,
        warnings: result.warnings,
      };
    }

    case "hex-dump": {
      const result: HexDumpParseResult = parseHexDump(text);
      return {
        data: result.data,
        format: "hex-dump",
        fileName,
        startAddress: result.startAddress,
        endAddress: result.endAddress,
        warnings: result.warnings,
      };
    }

    default:
      throw new Error(`Unknown import format: ${format}`);
  }
}

/**
 * Read a file and parse it
 *
 * @param file - File to read
 * @param format - Format to use (or 'auto' for detection)
 * @returns Promise resolving to import result
 */
export async function importFile(
  file: File,
  format: ImportFormat = "auto"
): Promise<ImportResult> {
  // Read file content
  const buffer = await file.arrayBuffer();
  const content = new Uint8Array(buffer);

  // Use extension hint if auto-detecting
  if (format === "auto") {
    const extFormat = detectFormatFromExtension(file.name);
    // If extension suggests a text format, try to parse as text
    if (extFormat !== "binary") {
      const text = new TextDecoder().decode(content);
      try {
        return parseImport(text, extFormat, file.name);
      } catch (extensionError) {
        // The extension may simply be wrong: if the content clearly is a
        // different text format, parse it as that. Anything else propagates
        // the typed parse error - this catch used to swallow it and fall
        // back to content detection, which could import a malformed HEX or
        // S-Record file as raw binary garbage with no error at all.
        const detected = detectFormat(text);
        if (detected !== "binary" && detected !== extFormat) {
          return parseImport(text, detected, file.name);
        }
        throw extensionError;
      }
    }
  }

  return parseImport(content, format, file.name);
}

/**
 * Structured description of an import failure.
 */
export interface ImportErrorInfo {
  /** Human-readable message (already names the format and line if known) */
  message: string;
  /** 1-based line the parser failed on, when the format tracks lines */
  line?: number;
  /** The offending line's text, when the parser captured it */
  content?: string;
}

/**
 * Narrow an import failure to its typed parse error.
 *
 * The format parsers throw typed errors carrying the failing line number and
 * its text, but every consumer used to display only `message` - the
 * structured fields never reached the user.
 */
export function describeImportError(e: unknown): ImportErrorInfo {
  if (e instanceof IntelHexParseError || e instanceof SRecordParseError || e instanceof HexDumpParseError) {
    return { message: e.message, line: e.line, content: e.content };
  }
  if (e instanceof AssemblyParseError) {
    return { message: e.message, line: e.line };
  }
  if (e instanceof CArrayParseError) {
    return { message: e.message };
  }
  return { message: errorMessage(e, "Failed to parse file") };
}

/**
 * Get format info by ID
 *
 * @param format - Format ID
 * @returns Format info or undefined
 */
export function getFormatInfo(format: ImportFormat): ImportFormatInfo | undefined {
  return IMPORT_FORMATS.find((f) => f.id === format);
}
