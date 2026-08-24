/**
 * Wildcard Pattern Search
 *
 * Search for patterns with wildcards in binary data.
 * Supports:
 * - ?? for any single byte
 * - ?0, ?F for masked nibbles (match any high nibble, specific low nibble)
 * - 0?, F? for masked nibbles (specific high nibble, match any low nibble)
 *
 * @module lib/binary-editor/search/wildcard
 */

import type { SearchMatch } from "@/tools/binary-editor/lib/types";

/**
 * A single byte in a wildcard pattern
 */
interface PatternByte {
  /** Type of match */
  type: "exact" | "any" | "highMask" | "lowMask";
  /** Value for exact match or masked portion */
  value: number;
  /** Mask for partial matches (0x0F for low nibble, 0xF0 for high nibble) */
  mask: number;
}

/**
 * Parsed wildcard pattern
 */
export interface ParsedWildcardPattern {
  /** Pattern bytes */
  bytes: PatternByte[];
  /** Whether pattern contains any wildcards */
  hasWildcards: boolean;
  /** Human readable pattern string */
  displayPattern: string;
}

/**
 * Parse a wildcard pattern string into pattern bytes
 *
 * Supports formats:
 * - "00 ?? FF" - Any byte in position 2
 * - "?0 ?F" - Any high nibble, specific low nibble
 * - "0? F?" - Specific high nibble, any low nibble
 * - "00??FF" - No separators
 *
 * @param pattern - Wildcard pattern string
 * @returns Parsed pattern or null if invalid
 */
export function parseWildcardPattern(pattern: string): ParsedWildcardPattern | null {
  if (!pattern || typeof pattern !== "string") {
    return null;
  }

  // Normalize: uppercase, remove common separators (but keep ?)
  let normalized = pattern.trim().toUpperCase();

  // Remove 0x prefixes
  normalized = normalized.replace(/0X/g, "");

  // Replace commas and dashes with spaces
  normalized = normalized.replace(/[,\-:]+/g, " ");

  // Split into tokens (each token should be 2 chars)
  // First, try to split by spaces
  let tokens = normalized.split(/\s+/).filter((t) => t.length > 0);

  // If we get a single token, try to split it into pairs
  if (tokens.length === 1 && tokens[0].length > 2 && tokens[0].length % 2 === 0) {
    const single = tokens[0];
    tokens = [];
    for (let i = 0; i < single.length; i += 2) {
      tokens.push(single.substring(i, i + 2));
    }
  }

  if (tokens.length === 0) {
    return null;
  }

  const bytes: PatternByte[] = [];
  let hasWildcards = false;

  for (const token of tokens) {
    // parseInt accepts a valid prefix ("1G" parses as 1), so the whole pair
    // is checked first.
    if (!/^[0-9A-F?]{2}$/.test(token)) {
      return null;
    }

    const highChar = token[0];
    const lowChar = token[1];
    const isHighWild = highChar === "?";
    const isLowWild = lowChar === "?";

    if (isHighWild && isLowWild) {
      // Full wildcard: ??
      bytes.push({
        type: "any",
        value: 0,
        mask: 0,
      });
      hasWildcards = true;
    } else if (isHighWild) {
      // High nibble wildcard: ?X
      const lowValue = parseInt(lowChar, 16);
      if (isNaN(lowValue)) {
        return null;
      }
      bytes.push({
        type: "highMask",
        value: lowValue,
        mask: 0x0f,
      });
      hasWildcards = true;
    } else if (isLowWild) {
      // Low nibble wildcard: X?
      const highValue = parseInt(highChar, 16);
      if (isNaN(highValue)) {
        return null;
      }
      bytes.push({
        type: "lowMask",
        value: highValue << 4,
        mask: 0xf0,
      });
      hasWildcards = true;
    } else {
      // Exact match
      const value = parseInt(token, 16);
      if (isNaN(value)) {
        return null;
      }
      bytes.push({
        type: "exact",
        value,
        mask: 0xff,
      });
    }
  }

  return {
    bytes,
    hasWildcards,
    displayPattern: tokens.join(" "),
  };
}

/**
 * Search options for wildcard search
 */
export interface WildcardSearchOptions {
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
export interface WildcardSearchResult {
  /** All matches found */
  matches: SearchMatch[];
  /** Time taken to search in milliseconds */
  searchTime: number;
  /** Whether the search wrapped around */
  wrapped: boolean;
}

/**
 * Check if pattern matches at offset
 */
function matchesAt(data: Uint8Array, pattern: PatternByte[], offset: number): boolean {
  if (offset < 0 || offset + pattern.length > data.length) {
    return false;
  }

  for (let i = 0; i < pattern.length; i++) {
    const pb = pattern[i];
    const dataByte = data[offset + i];

    switch (pb.type) {
      case "exact":
        if (dataByte !== pb.value) {
          return false;
        }
        break;
      case "any":
        // Any byte matches
        break;
      case "highMask":
        // Match low nibble
        if ((dataByte & 0x0f) !== pb.value) {
          return false;
        }
        break;
      case "lowMask":
        // Match high nibble
        if ((dataByte & 0xf0) !== pb.value) {
          return false;
        }
        break;
    }
  }

  return true;
}

/**
 * Search for a wildcard pattern in binary data
 *
 * @param data - Binary data to search in
 * @param pattern - Wildcard pattern string
 * @param options - Search options
 * @returns Search results with matches
 */
export function searchWildcard(
  data: Uint8Array,
  pattern: string,
  options: WildcardSearchOptions = {}
): WildcardSearchResult {
  const startTime = performance.now();

  const parsed = parseWildcardPattern(pattern);
  if (!parsed || parsed.bytes.length === 0) {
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

  const patternBytes = parsed.bytes;
  const matches: SearchMatch[] = [];
  let wrapped = false;

  if (direction === "forward") {
    // Forward search from startOffset to end
    for (let i = startOffset; i <= data.length - patternBytes.length; i++) {
      if (matchesAt(data, patternBytes, i)) {
        matches.push({ offset: i, length: patternBytes.length });
        if (matches.length >= maxResults) {
          break;
        }
      }
    }

    // If wrapping and haven't found enough results, search from beginning
    if (wrap && matches.length < maxResults && startOffset > 0) {
      wrapped = true;
      for (let i = 0; i < startOffset && i <= data.length - patternBytes.length; i++) {
        if (matchesAt(data, patternBytes, i)) {
          matches.push({ offset: i, length: patternBytes.length });
          if (matches.length >= maxResults) {
            break;
          }
        }
      }
    }
  } else {
    // Backward search
    const searchStart = Math.min(startOffset, data.length - patternBytes.length);
    for (let i = searchStart; i >= 0; i--) {
      if (matchesAt(data, patternBytes, i)) {
        matches.push({ offset: i, length: patternBytes.length });
        if (matches.length >= maxResults) {
          break;
        }
      }
    }

    // If wrapping and haven't found enough results, search from end
    if (wrap && matches.length < maxResults && startOffset < data.length - patternBytes.length) {
      wrapped = true;
      for (let i = data.length - patternBytes.length; i > startOffset; i--) {
        if (matchesAt(data, patternBytes, i)) {
          matches.push({ offset: i, length: patternBytes.length });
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
 * Find all occurrences of a wildcard pattern
 *
 * @param data - Binary data to search in
 * @param pattern - Wildcard pattern string
 * @param maxResults - Maximum results
 * @returns All matches
 */
export function findAllWildcard(
  data: Uint8Array,
  pattern: string,
  maxResults: number = 10000
): SearchMatch[] {
  const result = searchWildcard(data, pattern, { maxResults });
  return result.matches;
}

/**
 * Find the next occurrence of a wildcard pattern from a given offset
 *
 * @param data - Binary data to search in
 * @param pattern - Wildcard pattern string
 * @param fromOffset - Starting offset for search
 * @param wrap - Whether to wrap around at end
 * @returns First match found or null
 */
export function findNextWildcard(
  data: Uint8Array,
  pattern: string,
  fromOffset: number = 0,
  wrap: boolean = true
): SearchMatch | null {
  const result = searchWildcard(data, pattern, {
    startOffset: fromOffset,
    maxResults: 1,
    direction: "forward",
    wrap,
  });
  return result.matches[0] || null;
}

/**
 * Find the previous occurrence of a wildcard pattern from a given offset
 *
 * @param data - Binary data to search in
 * @param pattern - Wildcard pattern string
 * @param fromOffset - Starting offset for search
 * @param wrap - Whether to wrap around at beginning
 * @returns First match found or null
 */
export function findPreviousWildcard(
  data: Uint8Array,
  pattern: string,
  fromOffset: number,
  wrap: boolean = true
): SearchMatch | null {
  const result = searchWildcard(data, pattern, {
    startOffset: fromOffset,
    maxResults: 1,
    direction: "backward",
    wrap,
  });
  return result.matches[0] || null;
}

/**
 * Validate a wildcard pattern string
 *
 * @param pattern - Pattern to validate
 * @returns True if valid, false otherwise
 */
export function isValidWildcardPattern(pattern: string): boolean {
  return parseWildcardPattern(pattern) !== null;
}

/**
 * Get pattern length in bytes
 *
 * @param pattern - Wildcard pattern string
 * @returns Length in bytes or 0 if invalid
 */
export function getPatternLength(pattern: string): number {
  const parsed = parseWildcardPattern(pattern);
  return parsed ? parsed.bytes.length : 0;
}
