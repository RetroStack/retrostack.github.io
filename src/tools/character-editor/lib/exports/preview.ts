/**
 * Character ROM Editor - Preview Utilities
 *
 * Functions for generating hex previews and bit layout visualizations.
 *
 * @module lib/character-editor/exports/preview
 */

import { Character, CharacterSetConfig, bytesPerLine } from "../types";
import { characterToBytes } from "../import/binary";

/**
 * Get hex preview of first N bytes
 */
export function getHexPreview(
  characters: Character[],
  config: CharacterSetConfig,
  maxBytes: number = 16
): string {
  if (characters.length === 0) return "";

  const bytes: number[] = [];
  let charIndex = 0;

  while (bytes.length < maxBytes && charIndex < characters.length) {
    const charBytes = characterToBytes(characters[charIndex], config);
    for (let i = 0; i < charBytes.length && bytes.length < maxBytes; i++) {
      bytes.push(charBytes[i]);
    }
    charIndex++;
  }

  return bytes.map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join(" ");
}

/**
 * Get hex preview with raw bytes for direct byte access
 */
export function getHexPreviewWithBytes(
  characters: Character[],
  config: CharacterSetConfig,
  maxBytes: number = 16
): { hex: string; bytes: number[] } {
  if (characters.length === 0) return { hex: "", bytes: [] };

  const bytes: number[] = [];
  let charIndex = 0;

  while (bytes.length < maxBytes && charIndex < characters.length) {
    const charBytes = characterToBytes(characters[charIndex], config);
    for (let i = 0; i < charBytes.length && bytes.length < maxBytes; i++) {
      bytes.push(charBytes[i]);
    }
    charIndex++;
  }

  const hex = bytes.map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join(" ");
  return { hex, bytes };
}

/**
 * Generate a sample row visualization showing bit layout
 */
export function getBitLayoutVisualization(
  character: Character,
  config: CharacterSetConfig,
  row: number = 0
): { bits: string; hex: string; padding: string } {
  const bytes = characterToBytes(character, config);
  const bpl = bytesPerLine(config.width);
  const rowBytes = bytes.slice(row * bpl, (row + 1) * bpl);

  // Get bits as string
  let bits = "";
  for (const byte of rowBytes) {
    bits += byte.toString(2).padStart(8, "0");
  }

  // Mark padding bits
  const totalBits = bpl * 8;
  const paddingBits = totalBits - config.width;
  let padding = "";

  if (config.padding === "left") {
    padding = "P".repeat(paddingBits) + "D".repeat(config.width);
  } else {
    padding = "D".repeat(config.width) + "P".repeat(paddingBits);
  }

  // Get hex representation
  const hex = Array.from(rowBytes)
    .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
    .join(" ");

  return { bits, hex, padding };
}
