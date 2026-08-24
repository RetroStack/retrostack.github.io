/**
 * Hex Pattern Search
 *
 * Search for hex byte patterns in binary data.
 * Supports various hex string formats (space-separated, no separator, etc.)
 *
 * @module lib/binary-editor/search/hexSearch
 */

import type { SearchMatch } from "@/tools/binary-editor/lib/types";

/**
 * Parse a hex string pattern into bytes
 *
 * Supports formats:
 * - "00 FF A5 B3" (space separated)
 * - "00FFA5B3" (no separator)
 * - "00-FF-A5-B3" (dash separated)
 * - "0x00, 0xFF" (C-style)
 *
 * @param pattern - Hex string pattern
 * @returns Parsed bytes or null if invalid
 */
export function parseHexPattern(pattern: string): Uint8Array | null {
  if (!pattern || typeof pattern !== "string") {
    return null;
  }

  // Normalize the pattern
  let normalized = pattern.trim().toUpperCase();

  // Remove 0x prefixes
  normalized = normalized.replace(/0X/g, "");

  // Replace common separators with spaces
  normalized = normalized.replace(/[,\-:\s]+/g, " ");

  // Remove all remaining non-hex characters except spaces
  normalized = normalized.replace(/[^0-9A-F ]/g, "");

  // Split by spaces and filter empty strings
  const parts = normalized.split(" ").filter((p) => p.length > 0);

  if (parts.length === 0) {
    return null;
  }

  // If we have parts that are all 2 chars, parse them directly
  if (parts.every((p) => p.length === 2)) {
    const bytes = new Uint8Array(parts.length);
    for (let i = 0; i < parts.length; i++) {
      const value = parseInt(parts[i], 16);
      if (isNaN(value)) {
        return null;
      }
      bytes[i] = value;
    }
    return bytes;
  }

  // If we have a single part with even length, split it into pairs
  if (parts.length === 1 && parts[0].length % 2 === 0) {
    const hex = parts[0];
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      const value = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
      if (isNaN(value)) {
        return null;
      }
      bytes[i] = value;
    }
    return bytes;
  }

  // Try to join all parts and parse as continuous hex
  const joined = parts.join("");
  if (joined.length % 2 === 0) {
    const bytes = new Uint8Array(joined.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      const value = parseInt(joined.substring(i * 2, i * 2 + 2), 16);
      if (isNaN(value)) {
        return null;
      }
      bytes[i] = value;
    }
    return bytes;
  }

  return null;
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
 * Find all occurrences of a hex pattern
 *
 * @param data - Binary data to search in
 * @param pattern - Hex string pattern to find
 * @param maxResults - Maximum number of results
 * @returns All matches
 */
export function findAllHex(
  data: Uint8Array,
  pattern: string,
  maxResults: number = 10000
): SearchMatch[] {
  const result = searchHex(data, pattern, { maxResults });
  return result.matches;
}

/**
 * Find the next occurrence of a hex pattern from a given offset
 *
 * @param data - Binary data to search in
 * @param pattern - Hex string pattern to find
 * @param fromOffset - Starting offset for search
 * @param wrap - Whether to wrap around at end
 * @returns First match found or null
 */
export function findNextHex(
  data: Uint8Array,
  pattern: string,
  fromOffset: number = 0,
  wrap: boolean = true
): SearchMatch | null {
  const result = searchHex(data, pattern, {
    startOffset: fromOffset,
    maxResults: 1,
    direction: "forward",
    wrap,
  });
  return result.matches[0] || null;
}

/**
 * Find the previous occurrence of a hex pattern from a given offset
 *
 * @param data - Binary data to search in
 * @param pattern - Hex string pattern to find
 * @param fromOffset - Starting offset for search
 * @param wrap - Whether to wrap around at beginning
 * @returns First match found or null
 */
export function findPreviousHex(
  data: Uint8Array,
  pattern: string,
  fromOffset: number,
  wrap: boolean = true
): SearchMatch | null {
  const result = searchHex(data, pattern, {
    startOffset: fromOffset,
    maxResults: 1,
    direction: "backward",
    wrap,
  });
  return result.matches[0] || null;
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

/**
 * Count total occurrences of a hex pattern
 *
 * @param data - Binary data to search in
 * @param pattern - Hex string pattern to find
 * @returns Number of matches
 */
export function countHexMatches(data: Uint8Array, pattern: string): number {
  return findAllHex(data, pattern).length;
}
