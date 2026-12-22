/**
 * Binary ROM Editor - Conversion Utilities
 *
 * Functions for converting between different data formats:
 * - Hex strings <-> bytes
 * - Base64 <-> bytes
 * - Different integer representations
 * - File reading/writing
 */

import type { EndianMode, DataInspectorValues } from "@/tools/binary-editor/lib/types";
import { triggerDownload } from "@/core/lib/download";

// =============================================================================
// Hex String Conversions
// =============================================================================

/**
 * Convert a byte to a hex string
 * @param byte The byte value (0-255)
 * @param uppercase Whether to use uppercase letters
 * @returns Two-character hex string
 */
export function byteToHex(byte: number, uppercase: boolean = true): string {
  const hex = (byte & 0xff).toString(16).padStart(2, "0");
  return uppercase ? hex.toUpperCase() : hex;
}

/**
 * Convert a byte to an ASCII character
 * @param byte The byte value (0-255)
 * @returns Printable ASCII character or '.' for non-printable
 */
export function byteToAscii(byte: number): string {
  return byte >= 32 && byte < 127 ? String.fromCharCode(byte) : ".";
}

/**
 * Convert a hex string to a byte
 * @param hex Two-character hex string
 * @returns Byte value (0-255) or null if invalid
 */
export function hexToByte(hex: string): number | null {
  if (!/^[0-9a-fA-F]{1,2}$/.test(hex)) {
    return null;
  }
  return parseInt(hex, 16);
}

/**
 * Convert a Uint8Array to a hex string
 * @param bytes The byte array
 * @param separator Separator between bytes (default: space)
 * @param uppercase Whether to use uppercase letters
 * @returns Hex string representation
 */
export function bytesToHexString(
  bytes: Uint8Array,
  separator: string = " ",
  uppercase: boolean = true
): string {
  return Array.from(bytes)
    .map((b) => byteToHex(b, uppercase))
    .join(separator);
}

/**
 * Convert a hex string to a Uint8Array
 * @param hex Hex string (with or without separators)
 * @returns Uint8Array or null if invalid
 */
export function hexStringToBytes(hex: string): Uint8Array | null {
  // Remove all whitespace and common separators
  const cleaned = hex.replace(/[\s,;:.-]/g, "");

  // Must be even length
  if (cleaned.length % 2 !== 0) {
    return null;
  }

  // Validate hex characters
  if (!/^[0-9a-fA-F]*$/.test(cleaned)) {
    return null;
  }

  const bytes = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }

  return bytes;
}

/**
 * Parse a hex input string that may have prefixes
 * Supports: 0xFF, $FF, FFh, FF
 * @param input The input string
 * @returns Byte value or null if invalid
 */
export function parseHexInput(input: string): number | null {
  const trimmed = input.trim();

  // Try different formats
  let hex = trimmed;

  // Remove 0x prefix
  if (hex.startsWith("0x") || hex.startsWith("0X")) {
    hex = hex.slice(2);
  }
  // Remove $ prefix (6502 style)
  else if (hex.startsWith("$")) {
    hex = hex.slice(1);
  }
  // Remove h suffix (Intel style)
  else if (hex.endsWith("h") || hex.endsWith("H")) {
    hex = hex.slice(0, -1);
  }

  return hexToByte(hex);
}

// =============================================================================
// Binary String Conversions
// =============================================================================

/**
 * Convert a byte to a binary string
 * @param byte The byte value (0-255)
 * @returns Eight-character binary string
 */
export function byteToBinary(byte: number): string {
  return (byte & 0xff).toString(2).padStart(8, "0");
}

/**
 * Convert a binary string to a byte
 * @param binary Eight-character binary string
 * @returns Byte value (0-255) or null if invalid
 */
export function binaryToByte(binary: string): number | null {
  const cleaned = binary.replace(/[\s_]/g, "");
  if (!/^[01]{1,8}$/.test(cleaned)) {
    return null;
  }
  return parseInt(cleaned, 2);
}

// =============================================================================
// Decimal/Octal Conversions
// =============================================================================

/**
 * Convert a byte to a decimal string
 * @param byte The byte value (0-255)
 * @param padLength Minimum length (default: 3)
 * @returns Decimal string
 */
export function byteToDecimal(byte: number, padLength: number = 3): string {
  return (byte & 0xff).toString(10).padStart(padLength, "0");
}

/**
 * Convert a byte to an octal string
 * @param byte The byte value (0-255)
 * @returns Three-character octal string
 */
export function byteToOctal(byte: number): string {
  return (byte & 0xff).toString(8).padStart(3, "0");
}

/**
 * Convert a decimal string to a byte
 * @param decimal Decimal string
 * @returns Byte value (0-255) or null if invalid
 */
export function decimalToByte(decimal: string): number | null {
  const value = parseInt(decimal, 10);
  if (isNaN(value) || value < 0 || value > 255) {
    return null;
  }
  return value;
}

/**
 * Convert an octal string to a byte
 * @param octal Octal string
 * @returns Byte value (0-255) or null if invalid
 */
export function octalToByte(octal: string): number | null {
  const cleaned = octal.replace(/^0o?/i, "");
  if (!/^[0-7]+$/.test(cleaned)) {
    return null;
  }
  const value = parseInt(cleaned, 8);
  if (value < 0 || value > 255) {
    return null;
  }
  return value;
}

// =============================================================================
// Base64 Conversions
// =============================================================================

/**
 * Convert a Uint8Array to a Base64 string
 * @param bytes The byte array
 * @returns Base64 encoded string
 */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Convert a Base64 string to a Uint8Array
 * @param base64 Base64 encoded string
 * @returns Uint8Array or null if invalid
 */
export function base64ToBytes(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

// =============================================================================
// Multi-Byte Integer Conversions
// =============================================================================

/**
 * Read a 16-bit integer from bytes
 */
export function readInt16(
  bytes: Uint8Array,
  offset: number,
  endian: EndianMode
): number | null {
  if (offset + 2 > bytes.length) return null;

  if (endian === "little") {
    const value = bytes[offset] | (bytes[offset + 1] << 8);
    // Convert to signed
    return value > 0x7fff ? value - 0x10000 : value;
  } else {
    const value = (bytes[offset] << 8) | bytes[offset + 1];
    return value > 0x7fff ? value - 0x10000 : value;
  }
}

/**
 * Read an unsigned 16-bit integer from bytes
 */
export function readUint16(
  bytes: Uint8Array,
  offset: number,
  endian: EndianMode
): number | null {
  if (offset + 2 > bytes.length) return null;

  if (endian === "little") {
    return bytes[offset] | (bytes[offset + 1] << 8);
  } else {
    return (bytes[offset] << 8) | bytes[offset + 1];
  }
}

/**
 * Read a 32-bit integer from bytes
 */
export function readInt32(
  bytes: Uint8Array,
  offset: number,
  endian: EndianMode
): number | null {
  if (offset + 4 > bytes.length) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 4);
  return view.getInt32(0, endian === "little");
}

/**
 * Read an unsigned 32-bit integer from bytes
 */
export function readUint32(
  bytes: Uint8Array,
  offset: number,
  endian: EndianMode
): number | null {
  if (offset + 4 > bytes.length) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 4);
  return view.getUint32(0, endian === "little");
}

/**
 * Read a 64-bit integer from bytes
 */
export function readInt64(
  bytes: Uint8Array,
  offset: number,
  endian: EndianMode
): bigint | null {
  if (offset + 8 > bytes.length) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 8);
  return view.getBigInt64(0, endian === "little");
}

/**
 * Read an unsigned 64-bit integer from bytes
 */
export function readUint64(
  bytes: Uint8Array,
  offset: number,
  endian: EndianMode
): bigint | null {
  if (offset + 8 > bytes.length) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 8);
  return view.getBigUint64(0, endian === "little");
}

/**
 * Read a 32-bit float from bytes
 */
export function readFloat32(
  bytes: Uint8Array,
  offset: number,
  endian: EndianMode
): number | null {
  if (offset + 4 > bytes.length) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 4);
  return view.getFloat32(0, endian === "little");
}

/**
 * Read a 64-bit float from bytes
 */
export function readFloat64(
  bytes: Uint8Array,
  offset: number,
  endian: EndianMode
): number | null {
  if (offset + 8 > bytes.length) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 8);
  return view.getFloat64(0, endian === "little");
}

// =============================================================================
// Write Operations
// =============================================================================

/**
 * Write a 16-bit integer to bytes
 */
export function writeInt16(
  bytes: Uint8Array,
  offset: number,
  value: number,
  endian: EndianMode
): boolean {
  if (offset + 2 > bytes.length) return false;

  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 2);
  view.setInt16(0, value, endian === "little");
  return true;
}

/**
 * Write a 32-bit integer to bytes
 */
export function writeInt32(
  bytes: Uint8Array,
  offset: number,
  value: number,
  endian: EndianMode
): boolean {
  if (offset + 4 > bytes.length) return false;

  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 4);
  view.setInt32(0, value, endian === "little");
  return true;
}

// =============================================================================
// Data Inspector Values
// =============================================================================

/**
 * Get all data inspector values for bytes at an offset
 */
export function getDataInspectorValues(
  bytes: Uint8Array,
  offset: number
): DataInspectorValues {
  const slice = bytes.slice(offset, Math.min(offset + 8, bytes.length));

  // Get ASCII representation
  let ascii = "";
  let utf8 = "";
  for (let i = 0; i < slice.length; i++) {
    const byte = slice[i];
    ascii += byte >= 32 && byte < 127 ? String.fromCharCode(byte) : ".";
  }

  // Try to decode as UTF-8
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    utf8 = decoder.decode(slice);
  } catch {
    utf8 = ascii;
  }

  return {
    // Signed integers
    int8: slice.length >= 1 ? (slice[0] > 127 ? slice[0] - 256 : slice[0]) : null,
    int16LE: readInt16(bytes, offset, "little"),
    int16BE: readInt16(bytes, offset, "big"),
    int32LE: readInt32(bytes, offset, "little"),
    int32BE: readInt32(bytes, offset, "big"),
    int64LE: readInt64(bytes, offset, "little"),
    int64BE: readInt64(bytes, offset, "big"),

    // Unsigned integers
    uint8: slice.length >= 1 ? slice[0] : null,
    uint16LE: readUint16(bytes, offset, "little"),
    uint16BE: readUint16(bytes, offset, "big"),
    uint32LE: readUint32(bytes, offset, "little"),
    uint32BE: readUint32(bytes, offset, "big"),
    uint64LE: readUint64(bytes, offset, "little"),
    uint64BE: readUint64(bytes, offset, "big"),

    // Floating point
    float32LE: readFloat32(bytes, offset, "little"),
    float32BE: readFloat32(bytes, offset, "big"),
    float64LE: readFloat64(bytes, offset, "little"),
    float64BE: readFloat64(bytes, offset, "big"),

    // Text
    ascii,
    utf8,

    // Binary representation of first byte
    binary: slice.length >= 1 ? byteToBinary(slice[0]) : "",
  };
}

// =============================================================================
// File Operations
// =============================================================================

/**
 * Read a file as Uint8Array
 */
export function readFileAsBytes(file: File): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        reject(new Error("Failed to read file as ArrayBuffer"));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Create a download blob from bytes
 */
export function createDownloadBlob(bytes: Uint8Array): Blob {
  // Create a new ArrayBuffer copy to avoid SharedArrayBuffer issues
  const copy = new Uint8Array(bytes);
  return new Blob([copy.buffer as ArrayBuffer], { type: "application/octet-stream" });
}

/**
 * Download bytes as a file
 */
export function downloadBytes(bytes: Uint8Array, filename: string): void {
  triggerDownload(createDownloadBlob(bytes), filename);
}

// =============================================================================
// Offset Formatting
// =============================================================================

/**
 * Format an offset as hex
 * @param offset The offset value
 * @param digits Minimum number of digits
 * @returns Formatted hex string with 0x prefix
 */
export function formatOffsetHex(offset: number, digits: number = 8): string {
  return "0x" + offset.toString(16).toUpperCase().padStart(digits, "0");
}

/**
 * Format an offset as decimal
 * @param offset The offset value
 * @param digits Minimum number of digits
 * @returns Formatted decimal string
 */
export function formatOffsetDecimal(
  offset: number,
  digits: number = 8
): string {
  return offset.toString(10).padStart(digits, " ");
}

/**
 * Parse an offset typed into a field, or null when the text is not one.
 *
 * All of the text has to be the number. parseInt stops at the first character
 * it cannot use and answers with what came before it, so "12G" went to offset
 * 12 and "FFZ" to 0xFF.
 *
 * Bare digits are read in `base`. A 0x or $ prefix, or an h suffix, makes the
 * text hex whatever the base.
 */
export function parseOffset(input: string, base: "hex" | "decimal" = "decimal"): number | null {
  const trimmed = input.trim();
  const prefixed = /^(?:0x|\$)(.*)$/i.exec(trimmed);
  const suffixed = prefixed ? null : /^(.*)h$/i.exec(trimmed);
  const digits = prefixed?.[1] ?? suffixed?.[1] ?? trimmed;
  const hex = prefixed !== null || suffixed !== null || base === "hex";

  if (!(hex ? /^[0-9a-f]+$/i : /^[0-9]+$/).test(digits)) return null;
  return parseInt(digits, hex ? 16 : 10);
}
