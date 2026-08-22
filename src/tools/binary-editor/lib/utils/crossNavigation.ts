/**
 * Cross-Navigation Utilities
 *
 * Hands a detected character ROM region from the Binary Editor to the
 * Character Editor's binary import through sessionStorage, and parses the
 * highlight parameter a hand-typed editor URL can carry.
 *
 * @module lib/binary-editor/utils/crossNavigation
 */

import type { CharacterRomRegion } from "../analysis/characterRom";
import { toCharacterSetConfig } from "../analysis/characterRom";
import { bytesToBase64, base64ToBytes } from "./conversion";
import { BINARY_EDITOR_SESSION_KEY_CHARACTER_EDITOR_HANDOFF, SESSION_TRANSFER_LIMIT } from "../storage/keys";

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
 * URL parameter configuration for cross-navigation
 */
export interface HighlightParams {
  /** Start offset to highlight */
  start: number;
  /** End offset to highlight */
  end: number;
}

/**
 * Store navigation data and navigate to the Character Editor's binary import.
 *
 * The region travels through sessionStorage, which has the same size ceiling
 * as the landing page's file handoff. Returns false - and navigates nowhere -
 * when the region is over that limit or the browser refuses the write, so the
 * caller can tell the user instead of landing them on an empty import page.
 *
 * @param sourceData - Full binary data from the file
 * @param region - Detected character ROM region
 * @param fileName - Original filename
 * @param navigate - Performs the navigation; defaults to assigning location.href (injectable for tests)
 */
export function navigateToCharacterEditor(
  sourceData: Uint8Array,
  region: CharacterRomRegion,
  fileName: string,
  navigate: (url: string) => void = (url) => {
    window.location.href = url;
  }
): boolean {
  // Extract region data
  const regionData = sourceData.slice(region.startOffset, region.endOffset);
  if (regionData.length > SESSION_TRANSFER_LIMIT) {
    return false;
  }
  const config = toCharacterSetConfig(region);

  const navData: CharacterEditorNavData = {
    data: bytesToBase64(regionData),
    fileName: `${fileName} (region 0x${region.startOffset.toString(16).toUpperCase()})`,
    width: config.width,
    height: config.height,
    sourceOffset: region.startOffset,
    sourceEndOffset: region.endOffset,
  };

  try {
    sessionStorage.setItem(BINARY_EDITOR_SESSION_KEY_CHARACTER_EDITOR_HANDOFF, JSON.stringify(navData));
  } catch {
    return false;
  }

  // The site is exported with trailing slashes; a path without one is a
  // redirect on GitHub Pages, which can lose the query string.
  navigate("/tools/character-rom-editor/import/binary/?source=binary-editor");
  return true;
}

/**
 * Retrieve navigation data from Binary Editor
 *
 * @returns Navigation data or null if not present
 */
export function getCharacterEditorNavData(): CharacterEditorNavData | null {
  try {
    const stored = sessionStorage.getItem(BINARY_EDITOR_SESSION_KEY_CHARACTER_EDITOR_HANDOFF);
    if (!stored) return null;

    const data = JSON.parse(stored) as CharacterEditorNavData;
    // Clear after reading
    sessionStorage.removeItem(BINARY_EDITOR_SESSION_KEY_CHARACTER_EDITOR_HANDOFF);
    return data;
  } catch {
    return null;
  }
}

/**
 * Get binary data from navigation data
 */
export function getNavDataBytes(navData: CharacterEditorNavData): Uint8Array | null {
  return base64ToBytes(navData.data);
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
 * Check if navigated from Binary Editor
 */
export function isFromBinaryEditor(searchParams: URLSearchParams): boolean {
  return searchParams.get("source") === "binary-editor";
}
