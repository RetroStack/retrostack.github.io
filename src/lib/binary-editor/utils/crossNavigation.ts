/**
 * Cross-Navigation Utilities
 *
 * Utilities for navigating between the Binary Editor and Character Editor.
 * Supports passing data via sessionStorage and URL parameters.
 *
 * @module lib/binary-editor/utils/crossNavigation
 */

import type { CharacterRomRegion } from "../analysis/characterRom";
import { toCharacterSetConfig } from "../analysis/characterRom";

/**
 * Data passed when opening a region in the Character Editor
 */
export interface CharacterEditorNavData {
  /** Base64 encoded binary data for the region */
  data: string;
  /** Original filename */
  fileName: string;
  /** Character width */
  width: number;
  /** Character height */
  height: number;
  /** Start offset in original file */
  sourceOffset: number;
  /** End offset in original file */
  sourceEndOffset: number;
  /** Original file path (for back navigation) */
  sourceFile?: string;
}

/**
 * Data passed when opening from Character Editor to Binary Editor
 */
export interface BinaryEditorNavData {
  /** Base64 encoded binary data */
  data: string;
  /** Filename */
  fileName: string;
  /** Offset to highlight/scroll to */
  highlightStart?: number;
  /** End offset for highlighting */
  highlightEnd?: number;
}

/**
 * URL parameter configuration for cross-navigation
 */
export interface HighlightParams {
  /** Start offset to highlight */
  start: number;
  /** End offset to highlight */
  end: number;
}

// Storage keys for cross-navigation
const CHAR_EDITOR_NAV_KEY = "binary-editor-to-char-editor";
const BINARY_EDITOR_NAV_KEY = "char-editor-to-binary-editor";

/**
 * Convert Uint8Array to Base64 string
 */
function arrayToBase64(data: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < data.length; i++) {
    binary += String.fromCharCode(data[i]);
  }
  return btoa(binary);
}

/**
 * Convert Base64 string to Uint8Array
 */
function base64ToArray(base64: string): Uint8Array | null {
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

/**
 * Store navigation data and navigate to Character Editor
 *
 * @param sourceData - Full binary data from the file
 * @param region - Detected character ROM region
 * @param fileName - Original filename
 */
export function navigateToCharacterEditor(
  sourceData: Uint8Array,
  region: CharacterRomRegion,
  fileName: string
): void {
  // Extract region data
  const regionData = sourceData.slice(region.startOffset, region.endOffset);
  const config = toCharacterSetConfig(region);

  const navData: CharacterEditorNavData = {
    data: arrayToBase64(regionData),
    fileName: `${fileName} (region 0x${region.startOffset.toString(16).toUpperCase()})`,
    width: config.width,
    height: config.height,
    sourceOffset: region.startOffset,
    sourceEndOffset: region.endOffset,
  };

  // Store in sessionStorage
  sessionStorage.setItem(CHAR_EDITOR_NAV_KEY, JSON.stringify(navData));

  // Navigate to character editor import page with binary source
  window.location.href = "/tools/character-rom-editor/import/binary?source=binary-editor";
}

/**
 * Retrieve navigation data from Binary Editor
 *
 * @returns Navigation data or null if not present
 */
export function getCharacterEditorNavData(): CharacterEditorNavData | null {
  try {
    const stored = sessionStorage.getItem(CHAR_EDITOR_NAV_KEY);
    if (!stored) return null;

    const data = JSON.parse(stored) as CharacterEditorNavData;
    // Clear after reading
    sessionStorage.removeItem(CHAR_EDITOR_NAV_KEY);
    return data;
  } catch {
    return null;
  }
}

/**
 * Store navigation data and navigate to Binary Editor
 *
 * @param data - Binary data to open
 * @param fileName - Filename
 * @param highlightStart - Optional start offset to highlight
 * @param highlightEnd - Optional end offset to highlight
 */
export function navigateToBinaryEditor(
  data: Uint8Array,
  fileName: string,
  highlightStart?: number,
  highlightEnd?: number
): void {
  const navData: BinaryEditorNavData = {
    data: arrayToBase64(data),
    fileName,
    highlightStart,
    highlightEnd,
  };

  // Store in sessionStorage
  sessionStorage.setItem(BINARY_EDITOR_NAV_KEY, JSON.stringify(navData));

  // Build URL with highlight params
  let url = "/tools/binary-rom-editor/edit?source=char-editor";
  if (highlightStart !== undefined && highlightEnd !== undefined) {
    url += `&highlight=${highlightStart}-${highlightEnd}`;
  }

  window.location.href = url;
}

/**
 * Retrieve navigation data from Character Editor
 *
 * @returns Navigation data or null if not present
 */
export function getBinaryEditorNavData(): BinaryEditorNavData | null {
  try {
    const stored = sessionStorage.getItem(BINARY_EDITOR_NAV_KEY);
    if (!stored) return null;

    const data = JSON.parse(stored) as BinaryEditorNavData;
    // Clear after reading
    sessionStorage.removeItem(BINARY_EDITOR_NAV_KEY);
    return data;
  } catch {
    return null;
  }
}

/**
 * Get binary data from navigation data
 */
export function getNavDataBytes(navData: CharacterEditorNavData | BinaryEditorNavData): Uint8Array | null {
  return base64ToArray(navData.data);
}

/**
 * Parse highlight parameters from URL
 *
 * @param searchParams - URL search params
 * @returns Highlight params or null
 */
export function parseHighlightParams(
  searchParams: URLSearchParams
): HighlightParams | null {
  const highlight = searchParams.get("highlight");
  if (!highlight) return null;

  // Format: start-end (e.g., "0x1000-0x1FFF" or "4096-8191")
  const match = highlight.match(/^(0x[0-9a-fA-F]+|\d+)-(0x[0-9a-fA-F]+|\d+)$/);
  if (!match) return null;

  const parseValue = (str: string): number => {
    if (str.startsWith("0x") || str.startsWith("0X")) {
      return parseInt(str.slice(2), 16);
    }
    return parseInt(str, 10);
  };

  const start = parseValue(match[1]);
  const end = parseValue(match[2]);

  if (isNaN(start) || isNaN(end) || start < 0 || end < start) {
    return null;
  }

  return { start, end };
}

/**
 * Build URL with highlight parameter
 */
export function buildHighlightUrl(
  basePath: string,
  start: number,
  end: number
): string {
  const startHex = start.toString(16).toUpperCase();
  const endHex = end.toString(16).toUpperCase();
  return `${basePath}?highlight=0x${startHex}-0x${endHex}`;
}

/**
 * Check if navigated from Character Editor
 */
export function isFromCharacterEditor(searchParams: URLSearchParams): boolean {
  return searchParams.get("source") === "char-editor";
}

/**
 * Check if navigated from Binary Editor
 */
export function isFromBinaryEditor(searchParams: URLSearchParams): boolean {
  return searchParams.get("source") === "binary-editor";
}
