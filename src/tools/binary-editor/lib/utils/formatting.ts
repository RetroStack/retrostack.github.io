/**
 * Binary ROM Editor - Formatting Utilities
 *
 * Functions for formatting binary data for display:
 * - ASCII representation
 * - File size formatting
 * - Address formatting
 * - Display mode formatting
 */

import type { DisplayMode } from "@/tools/binary-editor/lib/types";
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
export function bytesToAscii(bytes: Uint8Array, placeholder: string = "."): string {
  return Array.from(bytes)
    .map((b) => byteToAscii(b, placeholder))
    .join("");
}

// =============================================================================
// File Size Formatting (Re-exported from shared utils)
// =============================================================================

export { formatFileSize } from "@/core/lib/utils/formatting";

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
export function formatByte(byte: number, mode: DisplayMode, uppercase: boolean = true): string {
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
export function formatOffset(offset: number, base: "hex" | "decimal", dataLength: number): string {
  if (base === "hex") {
    // Calculate required digits based on max offset
    const maxDigits = Math.max(4, Math.ceil(Math.log2(dataLength + 1) / 4));
    return offset.toString(16).toUpperCase().padStart(maxDigits, "0");
  } else {
    const maxDigits = Math.max(4, Math.ceil(Math.log10(dataLength + 1)));
    return offset.toString(10).padStart(maxDigits, " ");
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
export function formatSelectionRange(start: number, end: number, base: "hex" | "decimal"): string {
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

// =============================================================================
// Region Type Formatting
// =============================================================================

/**
 * Get a human-readable label for a region type
 */
export function getRegionTypeLabel(type: import("@/tools/binary-editor/lib/types").RegionType): string {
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
export function getRegionTypeColor(type: import("@/tools/binary-editor/lib/types").RegionType): string {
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
