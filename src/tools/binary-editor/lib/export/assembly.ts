/**
 * Binary Editor - Assembly Export
 *
 * Converts binary data to assembly language data directives.
 * Supports various assembler syntax variants.
 *
 * @module lib/binary-editor/export/assembly
 */

/**
 * Assembly syntax variants
 */
export type AssemblySyntax =
  | "generic" // .byte (GAS, many assemblers)
  | "intel" // db (NASM, MASM)
  | "motorola" // dc.b (68k assemblers)
  | "6502" // .byte (CA65, etc.)
  | "z80"; // defb/db (Z80 assemblers)

/**
 * Assembly number format
 */
export type AssemblyNumberFormat = "hex" | "decimal" | "binary";

/**
 * Assembly hex prefix style
 */
export type AssemblyHexPrefix =
  | "$" // $FF (6502, 68k style)
  | "0x" // 0xFF (C style, some assemblers)
  | "h" // FFh (Intel style, suffix)
  | "0" // 0FFh (Intel with leading zero)
  | "#"; // #$FF (immediate addressing style)

/**
 * Assembly export options
 */
export interface AssemblyOptions {
  /** Label name for the data (default: "data") */
  label?: string;
  /** Assembly syntax variant (default: "generic") */
  syntax?: AssemblySyntax;
  /** Number format (default: "hex") */
  numberFormat?: AssemblyNumberFormat;
  /** Hex prefix style (default: depends on syntax) */
  hexPrefix?: AssemblyHexPrefix;
  /** Bytes per line (default: 16) */
  bytesPerLine?: number;
  /** Use uppercase hex (default: true) */
  uppercase?: boolean;
  /** Include size label (default: true) */
  includeSize?: boolean;
  /** Include comments with addresses (default: true) */
  includeComments?: boolean;
  /** Comment prefix (default: depends on syntax) */
  commentPrefix?: string;
  /** Starting address for comments (default: 0) */
  startAddress?: number;
}

/**
 * Get the byte directive for a syntax
 */
function getByteDirective(syntax: AssemblySyntax): string {
  switch (syntax) {
    case "generic":
    case "6502":
      return ".byte";
    case "intel":
    case "z80":
      return "db";
    case "motorola":
      return "dc.b";
  }
}

/**
 * Get the default hex prefix for a syntax
 */
function getDefaultHexPrefix(syntax: AssemblySyntax): AssemblyHexPrefix {
  switch (syntax) {
    case "6502":
    case "motorola":
      return "$";
    case "intel":
    case "z80":
      return "0";
    default:
      return "0x";
  }
}

/**
 * Get the comment prefix for a syntax
 */
function getCommentPrefix(syntax: AssemblySyntax): string {
  switch (syntax) {
    case "motorola":
      return "*";
    default:
      return ";";
  }
}

/**
 * Format a byte value
 */
function formatByte(
  byte: number,
  format: AssemblyNumberFormat,
  hexPrefix: AssemblyHexPrefix,
  uppercase: boolean
): string {
  switch (format) {
    case "decimal":
      return byte.toString();

    case "binary":
      return `%${byte.toString(2).padStart(8, "0")}`;

    case "hex": {
      const hex = byte.toString(16).padStart(2, "0");
      const hexStr = uppercase ? hex.toUpperCase() : hex;

      switch (hexPrefix) {
        case "$":
          return `$${hexStr}`;
        case "0x":
          return `0x${hexStr}`;
        case "h":
          return `${hexStr}h`;
        case "0":
          // Intel style: add leading zero if starts with A-F
          if (/^[A-Fa-f]/.test(hexStr)) {
            return `0${hexStr}h`;
          }
          return `${hexStr}h`;
        case "#":
          return `#$${hexStr}`;
      }
    }
  }
}

/**
 * Convert binary data to assembly format
 *
 * @param data - Binary data to convert
 * @param options - Export options
 * @returns Assembly source code string
 */
export function toAssembly(data: Uint8Array, options: AssemblyOptions = {}): string {
  const {
    label = "data",
    syntax = "generic",
    numberFormat = "hex",
    hexPrefix = getDefaultHexPrefix(syntax),
    bytesPerLine = 16,
    uppercase = true,
    includeSize = true,
    includeComments = true,
    commentPrefix = getCommentPrefix(syntax),
    startAddress = 0,
  } = options;

  const lines: string[] = [];
  const byteDirective = getByteDirective(syntax);
  const lineSize = Math.max(1, bytesPerLine);

  // Header comment
  lines.push(`${commentPrefix} Binary data: ${label}`);
  lines.push(`${commentPrefix} Size: ${data.length} bytes`);
  lines.push(`${commentPrefix} Generated: ${new Date().toISOString()}`);
  lines.push("");

  // Data label
  lines.push(`${label}:`);

  // Data bytes
  for (let offset = 0; offset < data.length; offset += lineSize) {
    const lineBytes: string[] = [];
    const end = Math.min(offset + lineSize, data.length);

    for (let i = offset; i < end; i++) {
      lineBytes.push(formatByte(data[i], numberFormat, hexPrefix, uppercase));
    }

    // Build line with directive and data
    let line = `    ${byteDirective} ${lineBytes.join(", ")}`;

    // Add address comment
    if (includeComments) {
      const addr = startAddress + offset;
      const endAddr = startAddress + end - 1;
      const addrStr = uppercase
        ? addr.toString(16).toUpperCase().padStart(4, "0")
        : addr.toString(16).padStart(4, "0");
      const endAddrStr = uppercase
        ? endAddr.toString(16).toUpperCase().padStart(4, "0")
        : endAddr.toString(16).padStart(4, "0");
      line += `  ${commentPrefix} ${addrStr}-${endAddrStr}`;
    }

    lines.push(line);
  }

  // Size label
  if (includeSize) {
    lines.push("");
    const sizeLabelName = `${label}_size`;
    switch (syntax) {
      case "generic":
      case "6502":
        lines.push(`${sizeLabelName} = * - ${label}`);
        break;
      case "intel":
      case "z80":
        lines.push(`${sizeLabelName} equ $ - ${label}`);
        break;
      case "motorola":
        lines.push(`${sizeLabelName} equ *-${label}`);
        break;
    }
  }

  return lines.join("\n") + "\n";
}

/**
 * Get file extension for assembly
 */
export function getAssemblyExtension(syntax: AssemblySyntax = "generic"): string {
  switch (syntax) {
    case "intel":
    case "z80":
      return ".asm";
    case "motorola":
      return ".s";
    default:
      return ".asm";
  }
}

/**
 * Get MIME type for assembly
 */
export function getAssemblyMimeType(): string {
  return "text/x-asm";
}
