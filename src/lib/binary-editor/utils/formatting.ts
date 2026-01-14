/**
 * Binary ROM Editor - Formatting Utilities
 *
 * Functions for formatting binary data for display:
 * - ASCII representation
 * - File size formatting
 * - Address formatting
 * - Display mode formatting
 */

import type { DisplayMode, ByteGrouping, DisplaySettings } from "../types";
import { byteToHex, byteToBinary, byteToDecimal, byteToOctal } from "./conversion";

// =============================================================================
// ASCII Formatting
// =============================================================================

/**
 * Check if a byte is a printable ASCII character
 * @param byte The byte value
 * @returns True if printable (0x20-0x7E)
 */
export function isPrintableAscii(byte: number): boolean {
  return byte >= 0x20 && byte <= 0x7e;
}

/**
 * Convert a byte to an ASCII character for display
 * @param byte The byte value
 * @param placeholder Character to use for non-printable bytes
 * @returns Single character string
 */
export function byteToAscii(byte: number, placeholder: string = "."): string {
  return isPrintableAscii(byte) ? String.fromCharCode(byte) : placeholder;
}

/**
 * Convert bytes to an ASCII string
 * @param bytes The byte array
 * @param placeholder Character to use for non-printable bytes
 * @returns ASCII string representation
 */
export function bytesToAscii(
  bytes: Uint8Array,
  placeholder: string = "."
): string {
  return Array.from(bytes)
    .map((b) => byteToAscii(b, placeholder))
    .join("");
}

// =============================================================================
// File Size Formatting
// =============================================================================

/**
 * Format a file size in bytes as a human-readable string
 * @param bytes Number of bytes
 * @param decimals Number of decimal places
 * @returns Formatted string (e.g., "1.5 KB")
 */
export function formatFileSize(bytes: number, decimals: number = 2): string {
  if (bytes === 0) return "0 Bytes";

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  if (i === 0) {
    return `${bytes} Bytes`;
  }

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

/**
 * Format byte count with exact value
 * @param bytes Number of bytes
 * @returns Formatted string (e.g., "1,024 bytes (1 KB)")
 */
export function formatBytesDetailed(bytes: number): string {
  const formatted = formatFileSize(bytes);
  const exact = bytes.toLocaleString();

  if (bytes < 1024) {
    return `${exact} bytes`;
  }

  return `${exact} bytes (${formatted})`;
}

// =============================================================================
// Display Mode Formatting
// =============================================================================

/**
 * Format a byte according to display mode
 * @param byte The byte value
 * @param mode The display mode
 * @param uppercase Use uppercase for hex
 * @returns Formatted string
 */
export function formatByte(
  byte: number,
  mode: DisplayMode,
  uppercase: boolean = true
): string {
  switch (mode) {
    case "hex":
      return byteToHex(byte, uppercase);
    case "binary":
      return byteToBinary(byte);
    case "decimal":
      return byteToDecimal(byte);
    case "octal":
      return byteToOctal(byte);
    default:
      return byteToHex(byte, uppercase);
  }
}

/**
 * Get the width (in characters) of a byte in a given display mode
 * @param mode The display mode
 * @returns Number of characters
 */
export function getByteWidth(mode: DisplayMode): number {
  switch (mode) {
    case "hex":
      return 2;
    case "binary":
      return 8;
    case "decimal":
      return 3;
    case "octal":
      return 3;
    default:
      return 2;
  }
}

/**
 * Format a row of bytes according to display settings
 * @param bytes The byte array
 * @param settings Display settings
 * @returns Formatted string with grouping
 */
export function formatByteRow(
  bytes: Uint8Array,
  settings: DisplaySettings
): string {
  const parts: string[] = [];

  for (let i = 0; i < bytes.length; i++) {
    // Add group separator
    if (i > 0 && i % settings.grouping === 0) {
      parts.push(" ");
    }

    parts.push(formatByte(bytes[i], settings.mode, settings.uppercase));

    // Add space between bytes (within group)
    if (i < bytes.length - 1 && (i + 1) % settings.grouping !== 0) {
      parts.push(" ");
    }
  }

  return parts.join("");
}

// =============================================================================
// Offset Formatting
// =============================================================================

/**
 * Format an offset for display
 * @param offset The offset value
 * @param base Display base (hex or decimal)
 * @param dataLength Total data length (for determining width)
 * @returns Formatted offset string
 */
export function formatOffset(
  offset: number,
  base: "hex" | "decimal",
  dataLength: number
): string {
  if (base === "hex") {
    // Calculate required digits based on max offset
    const maxDigits = Math.max(4, Math.ceil(Math.log2(dataLength + 1) / 4));
    return offset.toString(16).toUpperCase().padStart(maxDigits, "0");
  } else {
    const maxDigits = Math.max(4, Math.ceil(Math.log10(dataLength + 1)));
    return offset.toString(10).padStart(maxDigits, " ");
  }
}

/**
 * Get the offset label width for a given data length
 * @param dataLength Total data length
 * @param base Display base
 * @returns Width in characters
 */
export function getOffsetWidth(
  dataLength: number,
  base: "hex" | "decimal"
): number {
  if (base === "hex") {
    return Math.max(4, Math.ceil(Math.log2(dataLength + 1) / 4));
  } else {
    return Math.max(4, Math.ceil(Math.log10(dataLength + 1)));
  }
}

// =============================================================================
// Selection Formatting
// =============================================================================

/**
 * Format a selection range for display
 * @param start Start offset
 * @param end End offset
 * @param base Display base
 * @returns Formatted range string
 */
export function formatSelectionRange(
  start: number,
  end: number,
  base: "hex" | "decimal"
): string {
  const length = end - start + 1;

  if (base === "hex") {
    const startStr = "0x" + start.toString(16).toUpperCase();
    const endStr = "0x" + end.toString(16).toUpperCase();
    const lenStr = "0x" + length.toString(16).toUpperCase();
    return `${startStr} - ${endStr} (${lenStr} bytes)`;
  } else {
    return `${start} - ${end} (${length} bytes)`;
  }
}

/**
 * Format a single offset for status display
 * @param offset The offset value
 * @param base Display base
 * @returns Formatted offset string with prefix
 */
export function formatStatusOffset(
  offset: number,
  base: "hex" | "decimal"
): string {
  if (base === "hex") {
    return "0x" + offset.toString(16).toUpperCase();
  } else {
    return offset.toString(10);
  }
}

// =============================================================================
// Grouping Formatting
// =============================================================================

/**
 * Get display label for byte grouping
 * @param grouping The grouping value
 * @returns Human-readable label
 */
export function getGroupingLabel(grouping: ByteGrouping): string {
  switch (grouping) {
    case 1:
      return "None";
    case 2:
      return "Word (2 bytes)";
    case 4:
      return "DWord (4 bytes)";
    case 8:
      return "QWord (8 bytes)";
    default:
      return "None";
  }
}

/**
 * Get display label for display mode
 * @param mode The display mode
 * @returns Human-readable label
 */
export function getDisplayModeLabel(mode: DisplayMode): string {
  switch (mode) {
    case "hex":
      return "Hexadecimal";
    case "binary":
      return "Binary";
    case "decimal":
      return "Decimal";
    case "octal":
      return "Octal";
    default:
      return "Hexadecimal";
  }
}

// =============================================================================
// Checksum Formatting
// =============================================================================

/**
 * Format a checksum value for display
 * @param checksum The checksum value
 * @param type The checksum type
 * @returns Formatted checksum string
 */
export function formatChecksum(
  checksum: string | undefined,
  type: "crc32" | "md5" | "sha1" | "sha256"
): string {
  if (!checksum) {
    return "Not calculated";
  }

  // Format based on type
  switch (type) {
    case "crc32":
      return checksum.toUpperCase();
    case "md5":
    case "sha1":
    case "sha256":
      // Group into 4-character blocks for readability
      return checksum
        .toLowerCase()
        .match(/.{1,4}/g)
        ?.join(" ") || checksum;
    default:
      return checksum;
  }
}

// =============================================================================
// Time Formatting
// =============================================================================

/**
 * Format a timestamp for display
 * @param timestamp Unix timestamp in milliseconds
 * @returns Formatted date/time string
 */
export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleString();
}

/**
 * Format a relative time (e.g., "5 minutes ago")
 * @param timestamp Unix timestamp in milliseconds
 * @returns Relative time string
 */
export function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;

  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }
  if (hours > 0) {
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }
  if (minutes > 0) {
    return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  }
  return "Just now";
}

// =============================================================================
// Region Type Formatting
// =============================================================================

/**
 * Get a human-readable label for a region type
 */
export function getRegionTypeLabel(
  type: import("../types").RegionType
): string {
  switch (type) {
    case "header":
      return "Header";
    case "character-rom":
      return "Character ROM";
    case "program":
      return "Program";
    case "data":
      return "Data";
    case "checksum":
      return "Checksum";
    case "padding":
      return "Padding";
    case "unknown":
      return "Unknown";
    case "custom":
      return "Custom";
    default:
      return "Unknown";
  }
}

/**
 * Get a default color for a region type
 */
export function getRegionTypeColor(
  type: import("../types").RegionType
): string {
  switch (type) {
    case "header":
      return "#ff2a6d"; // retro-pink
    case "character-rom":
      return "#00f5ff"; // retro-cyan
    case "program":
      return "#9d4edd"; // retro-violet
    case "data":
      return "#ffb800"; // retro-amber
    case "checksum":
      return "#4ade80"; // green
    case "padding":
      return "#6b7280"; // gray
    case "unknown":
      return "#9ca3af"; // lighter gray
    case "custom":
      return "#f472b6"; // pink
    default:
      return "#6b7280";
  }
}
