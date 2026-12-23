/**
 * ASCII/Text Pattern Search
 *
 * Search for text strings in binary data.
 * Supports case-sensitive and case-insensitive search.
 *
 * @module lib/binary-editor/search/textSearch
 */

import type { SearchMatch } from "@/tools/binary-editor/lib/types";

/**
 * Search options for text search
 */
export interface TextSearchOptions {
  /** Case-sensitive search (default: false) */
  caseSensitive?: boolean;
  /** Match whole word only (default: false) */
  wholeWord?: boolean;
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
export interface TextSearchResult {
  /** All matches found */
  matches: SearchMatch[];
  /** Time taken to search in milliseconds */
  searchTime: number;
  /** Whether the search wrapped around */
  wrapped: boolean;
}

/**
 * Convert a string to bytes (ASCII encoding)
 *
 * @param text - Text to convert
 * @returns Byte array
 */
export function textToBytes(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    bytes[i] = text.charCodeAt(i) & 0xff;
  }
  return bytes;
}

/**
 * Check if a byte represents a word boundary character
 * (space, tab, newline, punctuation, or non-printable)
 */
function isWordBoundary(byte: number): boolean {
  // Non-printable characters (0x00-0x1F, 0x7F)
  if (byte < 0x21 || byte === 0x7f) {
    return true;
  }

  // Printable punctuation that acts as word boundary
  const punctuation = [
    0x20, // space
    0x21, // !
    0x22, // "
    0x23, // #
    0x24, // $
    0x25, // %
    0x26, // &
    0x27, // '
    0x28, // (
    0x29, // )
    0x2a, // *
    0x2b, // +
    0x2c, // ,
    0x2d, // -
    0x2e, // .
    0x2f, // /
    0x3a, // :
    0x3b, // ;
    0x3c, // <
    0x3d, // =
    0x3e, // >
    0x3f, // ?
    0x40, // @
    0x5b, // [
    0x5c, // \
    0x5d, // ]
    0x5e, // ^
    0x60, // `
    0x7b, // {
    0x7c, // |
    0x7d, // }
    0x7e, // ~
  ];

  return punctuation.includes(byte);
}

/**
 * Search for text in binary data
 *
 * @param data - Binary data to search in
 * @param text - Text pattern to find
 * @param options - Search options
 * @returns Search results with matches
 */
export function searchText(
  data: Uint8Array,
  text: string,
  options: TextSearchOptions = {}
): TextSearchResult {
  const startTime = performance.now();

  if (!text || text.length === 0) {
    return {
      matches: [],
      searchTime: performance.now() - startTime,
      wrapped: false,
    };
  }

  const {
    caseSensitive = false,
    wholeWord = false,
    startOffset = 0,
    maxResults = Infinity,
    direction = "forward",
    wrap = false,
  } = options;

  // Convert pattern to bytes
  let pattern = textToBytes(text);
  let patternLower: Uint8Array | null = null;

  // For case-insensitive search, we need lowercase pattern
  if (!caseSensitive) {
    patternLower = textToBytes(text.toLowerCase());
    pattern = patternLower;
  }

  const matches: SearchMatch[] = [];
  let wrapped = false;

  /**
   * Check if pattern matches at offset
   */
  const matchesAt = (offset: number): boolean => {
    if (offset < 0 || offset + pattern.length > data.length) {
      return false;
    }

    for (let i = 0; i < pattern.length; i++) {
      let dataByte = data[offset + i];
      const patternByte = pattern[i];

      // For case-insensitive, convert data byte to lowercase
      if (!caseSensitive) {
        // Convert uppercase ASCII to lowercase
        if (dataByte >= 0x41 && dataByte <= 0x5a) {
          dataByte = dataByte + 0x20;
        }
      }

      if (dataByte !== patternByte) {
        return false;
      }
    }

    // Check whole word boundaries if required
    if (wholeWord) {
      // Check character before match
      if (offset > 0 && !isWordBoundary(data[offset - 1])) {
        return false;
      }

      // Check character after match
      const afterOffset = offset + pattern.length;
      if (afterOffset < data.length && !isWordBoundary(data[afterOffset])) {
        return false;
      }
    }

    return true;
  };

  if (direction === "forward") {
    // Forward search from startOffset to end
    for (let i = startOffset; i <= data.length - pattern.length; i++) {
      if (matchesAt(i)) {
        matches.push({ offset: i, length: pattern.length });
        if (matches.length >= maxResults) {
          break;
        }
      }
    }

    // If wrapping and haven't found enough results, search from beginning
    if (wrap && matches.length < maxResults && startOffset > 0) {
      wrapped = true;
      for (let i = 0; i < startOffset && i <= data.length - pattern.length; i++) {
        if (matchesAt(i)) {
          matches.push({ offset: i, length: pattern.length });
          if (matches.length >= maxResults) {
            break;
          }
        }
      }
    }
  } else {
    // Backward search from startOffset to beginning
    const searchStart = Math.min(startOffset, data.length - pattern.length);
    for (let i = searchStart; i >= 0; i--) {
      if (matchesAt(i)) {
        matches.push({ offset: i, length: pattern.length });
        if (matches.length >= maxResults) {
          break;
        }
      }
    }

    // If wrapping and haven't found enough results, search from end
    if (wrap && matches.length < maxResults && startOffset < data.length - pattern.length) {
      wrapped = true;
      for (let i = data.length - pattern.length; i > startOffset; i--) {
        if (matchesAt(i)) {
          matches.push({ offset: i, length: pattern.length });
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
