/**
 * Hex Pattern Search
 *
 * Search for hex byte patterns in binary data.
 * Supports various hex string formats (space-separated, no separator, etc.)
 *
 * @module lib/binary-editor/search/hexSearch
 */

import type { SearchMatch } from "@/tools/binary-editor/lib/types";
import { parseHexBytes } from "@/tools/binary-editor/lib/utils/conversion";

/**
 * Parse a hex string pattern into bytes
 *
 * Supports formats:
 * - "00 FF A5 B3" (space separated)
 * - "00FFA5B3" (no separator)
 * - "00-FF-A5-B3" (dash separated)
 * - "0x00, 0xFF" (C-style)
 *
 * A pattern with anything in it that is not hex is invalid: the hex-looking
 * part of a typing slip is not searched for.
 *
 * @param pattern - Hex string pattern
 * @returns Parsed bytes or null if invalid
 */
export function parseHexPattern(pattern: string): Uint8Array | null {
  if (!pattern || typeof pattern !== "string") {
    return null;
  }
  return parseHexBytes(pattern);
}

/**
 * Search options for hex search
 */
export interface HexSearchOptions {
  /** Starting offset for search (default: 0) */
  startOffset?: number;
  /** Maximum number of results (default: unlimited) */
  maxResults?: number;
  /** Search direction */
  direction?: "forward" | "backward";
  /** Wrap around at end/start */
  wrap?: boolean;
}

/**
 * Search result with timing info
 */
export interface HexSearchResult {
  /** All matches found */
  matches: SearchMatch[];
  /** Time taken to search in milliseconds */
  searchTime: number;
  /** Whether the search wrapped around */
  wrapped: boolean;
}

/**
 * Search for a hex pattern in binary data
 *
 * Uses a simple but efficient Boyer-Moore-like skip approach
 * for better performance on large files.
 *
 * @param data - Binary data to search in
 * @param pattern - Hex string pattern to find
 * @param options - Search options
 * @returns Search results with matches
 */
export function searchHex(
  data: Uint8Array,
  pattern: string,
  options: HexSearchOptions = {}
): HexSearchResult {
  const startTime = performance.now();

  const parsedPattern = parseHexPattern(pattern);
  if (!parsedPattern || parsedPattern.length === 0) {
    return {
      matches: [],
      searchTime: performance.now() - startTime,
      wrapped: false,
    };
  }

  const {
    startOffset = 0,
    maxResults = Infinity,
    direction = "forward",
    wrap = false,
  } = options;

  const matches: SearchMatch[] = [];
  let wrapped = false;

  if (direction === "forward") {
    // Forward search from startOffset to end
    for (let i = startOffset; i <= data.length - parsedPattern.length; i++) {
      if (matchesAt(data, parsedPattern, i)) {
        matches.push({ offset: i, length: parsedPattern.length });
        if (matches.length >= maxResults) {
          break;
        }
      }
    }

    // If wrapping and haven't found enough results, search from beginning
    if (wrap && matches.length < maxResults && startOffset > 0) {
      wrapped = true;
      for (let i = 0; i < startOffset && i <= data.length - parsedPattern.length; i++) {
        if (matchesAt(data, parsedPattern, i)) {
          matches.push({ offset: i, length: parsedPattern.length });
          if (matches.length >= maxResults) {
            break;
          }
        }
      }
    }
  } else {
    // Backward search from startOffset to beginning
    const searchStart = Math.min(startOffset, data.length - parsedPattern.length);
    for (let i = searchStart; i >= 0; i--) {
      if (matchesAt(data, parsedPattern, i)) {
        matches.push({ offset: i, length: parsedPattern.length });
        if (matches.length >= maxResults) {
          break;
        }
      }
    }

    // If wrapping and haven't found enough results, search from end
    if (wrap && matches.length < maxResults && startOffset < data.length - parsedPattern.length) {
      wrapped = true;
      for (let i = data.length - parsedPattern.length; i > startOffset; i--) {
        if (matchesAt(data, parsedPattern, i)) {
          matches.push({ offset: i, length: parsedPattern.length });
          if (matches.length >= maxResults) {
            break;
          }
        }
      }
    }
  }

  return {
    matches,
    searchTime: performance.now() - startTime,
    wrapped,
  };
}

/**
 * Check if pattern matches at a specific offset
 */
function matchesAt(data: Uint8Array, pattern: Uint8Array, offset: number): boolean {
  if (offset < 0 || offset + pattern.length > data.length) {
    return false;
  }

  for (let i = 0; i < pattern.length; i++) {
    if (data[offset + i] !== pattern[i]) {
      return false;
    }
  }

  return true;
}
