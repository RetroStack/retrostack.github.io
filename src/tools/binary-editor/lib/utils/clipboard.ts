/**
 * Binary Clipboard Utilities
 *
 * Provides functions for copying and pasting binary data using the system clipboard.
 * Supports multiple formats: hex string, raw bytes, and text.
 *
 * @module lib/binary-editor/utils/clipboard
 */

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
 * @returns Promise that resolves when copied
 */
export async function copyAsHex(
  bytes: Uint8Array,
  separator: string = " "
): Promise<void> {
  await navigator.clipboard.writeText(hexForClipboard(bytes, separator));
}

/**
 * Copy bytes to clipboard as ASCII text
 *
 * Non-printable characters are replaced with dots
 *
 * @param bytes - Bytes to copy
 * @returns Promise that resolves when copied
 */
export async function copyAsAscii(bytes: Uint8Array): Promise<void> {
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
  await navigator.clipboard.writeText(text);
}

/**
 * Copy bytes to clipboard in multiple formats
 *
 * Copies both hex and ASCII representations
 *
 * @param bytes - Bytes to copy
 * @returns Promise that resolves when copied
 */
export async function copyBytes(bytes: Uint8Array): Promise<void> {
  // Copy as hex by default
  await copyAsHex(bytes);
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
 * @returns Parsed bytes or null if clipboard is empty/inaccessible
 */
export async function pasteBytes(): Promise<Uint8Array | null> {
  try {
    const text = await navigator.clipboard.readText();
    if (!text) return null;
    return bytesFromClipboardText(text);
  } catch {
    // Clipboard access denied or not available
    return null;
  }
}

/**
 * Check if clipboard contains valid hex data
 *
 * @returns Promise that resolves to true if clipboard contains hex
 */
export async function clipboardContainsHex(): Promise<boolean> {
  try {
    const text = await navigator.clipboard.readText();
    if (!text) return false;
    return parseHexFromClipboard(text) !== null;
  } catch {
    return false;
  }
}

/**
 * Format bytes for display in clipboard preview
 *
 * @param bytes - Bytes to format
 * @param maxLength - Maximum number of bytes to show
 * @returns Formatted string with ellipsis if truncated
 */
export function formatClipboardPreview(
  bytes: Uint8Array,
  maxLength: number = 16
): string {
  if (bytes.length === 0) return "(empty)";

  const previewBytes = bytes.slice(0, maxLength);
  const hex = bytesToHexString(previewBytes, " ", true);

  if (bytes.length > maxLength) {
    return `${hex} ... (${bytes.length} bytes)`;
  }

  return `${hex} (${bytes.length} byte${bytes.length !== 1 ? "s" : ""})`;
}

/**
 * Copy formatted selection info to clipboard
 *
 * @param bytes - Selected bytes
 * @param startOffset - Start offset of selection
 * @param endOffset - End offset of selection
 * @returns Promise that resolves when copied
 */
export async function copySelectionInfo(
  bytes: Uint8Array,
  startOffset: number,
  endOffset: number
): Promise<void> {
  const hex = bytesToHexString(bytes, " ", true);
  const startHex = startOffset.toString(16).toUpperCase().padStart(8, "0");
  const endHex = endOffset.toString(16).toUpperCase().padStart(8, "0");

  const info = [
    `Offset: 0x${startHex} - 0x${endHex}`,
    `Length: ${bytes.length} byte${bytes.length !== 1 ? "s" : ""}`,
    `Data: ${hex}`,
  ].join("\n");

  await navigator.clipboard.writeText(info);
}
