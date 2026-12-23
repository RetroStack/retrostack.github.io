/**
 * Binary Clipboard Utilities
 *
 * Provides functions for copying and pasting binary data using the system clipboard.
 * Supports multiple formats: hex string, raw bytes, and text.
 *
 * @module lib/binary-editor/utils/clipboard
 */

import { copyText, readText, type CopyResult } from "@/core/lib/clipboard";
import { bytesToHexString, hexStringToBytes } from "./conversion";

/** The text Copy puts on the clipboard: uppercase hex, space-separated. */
export const hexForClipboard = (bytes: Uint8Array, separator = " ") => bytesToHexString(bytes, separator, true);

/** The bytes Paste takes from clipboard text: hex when it reads as hex, otherwise the text's characters. */
export function bytesFromClipboardText(text: string): Uint8Array {
  const hexBytes = parseHexFromClipboard(text);
  return hexBytes && hexBytes.length > 0 ? hexBytes : parseAsciiFromClipboard(text);
}

/**
 * Copy bytes to clipboard as hex string
 *
 * Format: "00 FF A5 ..." (space-separated uppercase hex)
 *
 * @param bytes - Bytes to copy
 * @param separator - Separator between hex bytes (default: space)
 * @returns Whether the text reached the clipboard, and why not
 */
export function copyAsHex(
  bytes: Uint8Array,
  separator: string = " "
): Promise<CopyResult> {
  return copyText(hexForClipboard(bytes, separator));
}

/**
 * Copy bytes to clipboard as ASCII text
 *
 * Non-printable characters are replaced with dots
 *
 * @param bytes - Bytes to copy
 * @returns Whether the text reached the clipboard, and why not
 */
export function copyAsAscii(bytes: Uint8Array): Promise<CopyResult> {
  let text = "";
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i];
    // Printable ASCII range: 32-126
    if (byte >= 32 && byte <= 126) {
      text += String.fromCharCode(byte);
    } else {
      text += ".";
    }
  }
  return copyText(text);
}

/**
 * Parse hex string from clipboard into bytes
 *
 * Accepts various formats:
 * - "00 FF A5" (space-separated)
 * - "00-FF-A5" (dash-separated)
 * - "00FFA5" (no separator)
 * - "0x00, 0xFF" (C-style)
 *
 * @param text - Hex string from clipboard
 * @returns Parsed bytes or null if invalid
 */
export function parseHexFromClipboard(text: string): Uint8Array | null {
  // Remove common prefixes and separators
  const cleaned = text
    .replace(/0x/gi, "") // Remove 0x prefixes
    .replace(/,/g, " ") // Replace commas with spaces
    .replace(/-/g, " ") // Replace dashes with spaces
    .replace(/\s+/g, " ") // Normalize whitespace
    .trim();

  // Check if it looks like hex
  if (!/^[0-9A-Fa-f\s]+$/.test(cleaned)) {
    return null;
  }

  // Try to parse
  try {
    // If no spaces, split into pairs
    if (!cleaned.includes(" ")) {
      if (cleaned.length % 2 !== 0) {
        return null; // Invalid: odd number of characters
      }
      const pairs = cleaned.match(/.{2}/g);
      if (!pairs) return null;
      return hexStringToBytes(pairs.join(" "));
    }

    return hexStringToBytes(cleaned);
  } catch {
    return null;
  }
}

/**
 * Parse ASCII text from clipboard into bytes
 *
 * @param text - ASCII text from clipboard
 * @returns Bytes representing the text
 */
export function parseAsciiFromClipboard(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    bytes[i] = text.charCodeAt(i) & 0xff;
  }
  return bytes;
}

/**
 * Read from clipboard and parse as bytes
 *
 * Tries to parse as hex first, falls back to ASCII
 *
 * @returns The parsed bytes, null for an empty clipboard, or why it could not be read.
 *   A refused read used to come back as null too, and looked like an empty clipboard.
 */
export async function pasteBytes(): Promise<{ ok: true; bytes: Uint8Array | null } | { ok: false; message: string }> {
  const read = await readText();
  if (!read.ok) return { ok: false, message: read.message };
  return { ok: true, bytes: read.text ? bytesFromClipboardText(read.text) : null };
}
