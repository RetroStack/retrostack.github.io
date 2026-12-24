/**
 * Binary ROM Editor - Conversion Utilities
 *
 * Functions for converting between different data formats:
 * - Hex strings <-> bytes
 * - Base64 <-> bytes
 * - Different integer representations
 * - File reading
 */

import type { EndianMode } from "@/tools/binary-editor/lib/types";
import { bytesToBase64 as encodeBase64, tryBase64ToBytes } from "@/core/lib/encoding/base64";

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
 * Hex text as bytes, as a search pattern and a paste both read it: groups of
 * hex digits separated by spaces, commas, semicolons, colons or dashes, each
 * of which may be written `0x…`.
 *
 * A group of two or more digits is whole bytes ("DEADBEEF", "0x00FF"), so it
 * needs an even number of them. A group of one digit is one byte: "0xA, 0xB"
 * is 0A 0B. Unless `strict`, that is: a pasted "1 2 3" is as likely to be
 * text, so there a single digit counts only where it says it is hex.
 *
 * Anything else in the text makes it not hex. Nothing is skipped over: a
 * search for "zz00ff" used to find every 00 FF.
 *
 * @returns The bytes, or null where the text is not hex
 */
export function parseHexBytes(text: string, { strict = false }: { strict?: boolean } = {}): Uint8Array | null {
  const groups = text.split(/[\s,;:-]+/).filter((group) => group !== "");
  if (groups.length === 0) return null;

  const bytes: number[] = [];
  for (const group of groups) {
    const prefixed = /^0x/i.test(group);
    const digits = prefixed ? group.slice(2) : group;
    if (!/^[0-9a-f]+$/i.test(digits)) return null;
    if (digits.length === 1) {
      if (strict && !prefixed) return null;
      bytes.push(parseInt(digits, 16));
    } else if (digits.length % 2 === 0) {
      for (let i = 0; i < digits.length; i += 2) bytes.push(parseInt(digits.slice(i, i + 2), 16));
    } else {
      // Half a byte over: a slip, not a pattern
      return null;
    }
  }
  return Uint8Array.from(bytes);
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
  return encodeBase64(bytes);
}

/**
 * Convert a Base64 string to a Uint8Array
 * @param base64 Base64 encoded string
 * @returns Uint8Array or null if invalid
 */
export function base64ToBytes(base64: string): Uint8Array | null {
  return tryBase64ToBytes(base64);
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

/**
 * Why a typed offset cannot be gone to, or null when it can: `parsed` is
 * what `parseOffset` made of the text. The last offset is given in the base
 * being typed. An empty document has no last offset, and says so.
 */
export function offsetProblem(parsed: number | null, dataLength: number, base: "hex" | "decimal"): string | null {
  if (dataLength === 0) return "The document is empty.";
  if (parsed === null) return "Invalid offset format";
  if (parsed >= dataLength) return `Offset exceeds file size (max: ${base === "hex" ? formatOffsetHex(dataLength - 1) : dataLength - 1})`;
  return null;
}
