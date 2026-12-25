/**
 * Character ROM Editor - Text/Code Import
 *
 * Parses byte values from pasted text (C/C++, JavaScript, Assembly, etc.)
 * Supports hex (0x00, $00), decimal, and binary (0b00000000) formats.
 */

import { bytesPerCharacter } from "@/core/lib/rom/types";
import { formatCount } from "@/core/lib/utils/formatting";
import {
  Character,
  CharacterSetConfig,
  ByteOrder,
  createDefaultConfig,
} from "@/tools/character-editor/lib/types";
import { parseCharacterRom } from "@/core/lib/rom/codec";

/**
 * Text import options
 */
export interface TextImportOptions {
  charWidth: number;
  charHeight: number;
  padding: "left" | "right";
  bitDirection: "msb" | "lsb";
  byteOrder?: ByteOrder;
}

/**
 * Detected format of the parsed text
 */
export type DetectedFormat = "hex" | "decimal" | "binary" | "mixed";

/**
 * Result of parsing text to bytes
 */
export interface TextParseResult {
  /** Parsed byte values */
  bytes: Uint8Array;
  /** Parsed characters */
  characters: Character[];
  /** Configuration used for parsing */
  config: CharacterSetConfig;
  /** Detected number format */
  detectedFormat: DetectedFormat;
  /** Number of invalid values found (out of range) */
  invalidCount: number;
  /** Error message if parsing failed completely */
  error?: string;
}

/**
 * Get default text import options
 */
export function getDefaultTextImportOptions(): TextImportOptions {
  return {
    charWidth: 8,
    charHeight: 8,
    padding: "right",
    bitDirection: "msb",
    byteOrder: "big",
  };
}

/**
 * Parse a single byte token and return its value
 * Returns null if the token is not a valid byte value
 */
function parseByteToken(token: string): number | null {
  let value: number;

  if (token.startsWith("0x") || token.startsWith("0X")) {
    // Hex with 0x prefix: at most two digits, never truncated
    const digits = token.slice(2);
    if (digits.length > 2) return null;
    value = parseInt(digits, 16);
  } else if (token.startsWith("$")) {
    // Assembly-style hex with $ prefix
    const digits = token.slice(1);
    if (digits.length > 2) return null;
    value = parseInt(digits, 16);
  } else if (token.startsWith("0b") || token.startsWith("0B")) {
    // Binary with 0b prefix: at most eight digits
    const digits = token.slice(2);
    if (digits.length > 8) return null;
    value = parseInt(digits, 2);
  } else {
    // Decimal; a negative value is the two's complement byte, as in the
    // binary editor's importers
    value = parseInt(token, 10);
    if (value < -128) return null;
    if (value < 0) value += 256;
  }

  // Validate byte range (0-255)
  if (isNaN(value) || value < 0 || value > 255) {
    return null;
  }

  return value;
}

/**
 * Detect the format of a token
 */
function detectTokenFormat(token: string): DetectedFormat | null {
  if (token.startsWith("0x") || token.startsWith("0X") || token.startsWith("$")) {
    return "hex";
  } else if (token.startsWith("0b") || token.startsWith("0B")) {
    return "binary";
  } else if (/^-?\d+$/.test(token)) {
    return "decimal";
  }
  return null;
}

/**
 * Narrow pasted text down to the part that actually contains byte values.
 *
 * Without this the tokenizer read numbers out of comments and declarations,
 * which meant this application could not re-import its own C header export:
 * "Total characters: 128" contributed a byte, "Bytes per character: 8"
 * contributed another, and every "\/* Char N *\/" marker contributed one more -
 * shifting the entire ROM.
 *
 * The binary editor's C array importer has always stripped comments this way;
 * this brings the character editor's text importer in line.
 */
function extractScannableRegion(text: string): string {
  // C block comments, then C++ line comments.
  const withoutComments = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

  // If there is an initializer block, the data is inside it - anything outside
  // is a declaration, a size, or prose.
  const braced = withoutComments.match(/\{([\s\S]*)\}/);
  if (braced) {
    return braced[1];
  }

  // No braces: assembly-style input, where a semicolon starts a comment.
  return withoutComments.replace(/;.*$/gm, "");
}

/**
 * Parse text input to extract byte values
 * Supports multiple formats: hex (0x00, $00), decimal, binary (0b00000000)
 */
export function parseTextToBytes(text: string): {
  bytes: number[];
  format: DetectedFormat;
  invalidCount: number;
  error?: string;
} {
  if (!text.trim()) {
    return {
      bytes: [],
      format: "hex",
      invalidCount: 0,
      error: "No input provided",
    };
  }

  const scanned = extractScannableRegion(text);

  // Match every literal in full:
  // - 0x or $ followed by hex digits
  // - 0b followed by binary digits
  // - standalone decimal numbers, optionally negative
  //
  // The literal is matched whole and judged by parseByteToken, so 0x1234 or
  // 0b101010101 is neither truncated to its first byte nor silently skipped:
  // it is rejected and counted, and the summary says so.
  const tokenPattern = /0x[0-9a-fA-F]+|\$[0-9a-fA-F]+|0b[01]+|-?\b\d+\b/g;

  const matches = scanned.match(tokenPattern);

  if (!matches || matches.length === 0) {
    return {
      bytes: [],
      format: "hex",
      invalidCount: 0,
      error: "No valid byte values found in input",
    };
  }

  const bytes: number[] = [];
  let invalidCount = 0;
  const formatCounts: Record<DetectedFormat, number> = {
    hex: 0,
    decimal: 0,
    binary: 0,
    mixed: 0,
  };

  for (const match of matches) {
    const value = parseByteToken(match);
    const format = detectTokenFormat(match);

    if (value !== null) {
      bytes.push(value);
      if (format) {
        formatCounts[format]++;
      }
    } else {
      invalidCount++;
    }
  }

  if (bytes.length === 0) {
    return {
      bytes: [],
      format: "hex",
      invalidCount,
      error: "No valid byte values found (all values were out of range 0-255)",
    };
  }

  // Determine dominant format
  let detectedFormat: DetectedFormat = "hex";
  const totalValid = formatCounts.hex + formatCounts.decimal + formatCounts.binary;

  if (formatCounts.hex > 0 && formatCounts.decimal === 0 && formatCounts.binary === 0) {
    detectedFormat = "hex";
  } else if (formatCounts.decimal > 0 && formatCounts.hex === 0 && formatCounts.binary === 0) {
    detectedFormat = "decimal";
  } else if (formatCounts.binary > 0 && formatCounts.hex === 0 && formatCounts.decimal === 0) {
    detectedFormat = "binary";
  } else if (totalValid > 0) {
    detectedFormat = "mixed";
  }

  return {
    bytes,
    format: detectedFormat,
    invalidCount,
  };
}

/**
 * Parse text input and convert to characters
 */
export function parseTextToCharacters(
  text: string,
  options: TextImportOptions
): TextParseResult {
  const parseResult = parseTextToBytes(text);

  if (parseResult.error || parseResult.bytes.length === 0) {
    return {
      bytes: new Uint8Array(0),
      characters: [],
      config: createDefaultConfig(),
      detectedFormat: parseResult.format,
      invalidCount: parseResult.invalidCount,
      error: parseResult.error,
    };
  }

  const bytes = new Uint8Array(parseResult.bytes);
  const config: CharacterSetConfig = {
    width: options.charWidth,
    height: options.charHeight,
    padding: options.padding,
    bitDirection: options.bitDirection,
    byteOrder: options.byteOrder,
  };

  const characters = parseCharacterRom(bytes, config);

  return {
    bytes,
    characters,
    config,
    detectedFormat: parseResult.format,
    invalidCount: parseResult.invalidCount,
  };
}

/**
 * Get a summary string for the parse result
 */
export function getParseResultSummary(result: TextParseResult): string {
  if (result.error) {
    return result.error;
  }

  const formatNames: Record<DetectedFormat, string> = {
    hex: "hexadecimal",
    decimal: "decimal",
    binary: "binary",
    mixed: "mixed formats",
  };

  let summary = `${formatCount(result.bytes.length, "byte")} detected (${formatNames[result.detectedFormat]})`;

  if (result.characters.length > 0) {
    summary += ` → ${formatCount(result.characters.length, "character")}`;
  } else if (result.bytes.length > 0) {
    // Bytes, and fewer than one character takes: the preview is empty, and this is why.
    summary += ` → no characters: one takes ${formatCount(bytesPerCharacter(result.config), "byte")} at ${result.config.width}x${result.config.height}`;
  }

  if (result.invalidCount > 0) {
    summary += ` (${formatCount(result.invalidCount, "invalid value")} skipped)`;
  }

  return summary;
}
