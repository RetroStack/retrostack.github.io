/**
 * Binary Editor - C/C++ Array Import
 *
 * Parses C/C++ source code to extract byte array data.
 * Supports various array declaration formats.
 *
 * Supported formats:
 * - unsigned char data[] = { 0x00, 0x01, ... };
 * - const uint8_t data[] = { 0x00, 0x01, ... };
 * - static char data[] = { '\x00', '\x01', ... };
 * - Hex (0xFF), decimal (255), octal (0377), char ('\xFF') literals
 * - uint16_t/uint32_t arrays, unpacked by the declared type; an
 *   "Element byte order: big-endian" comment (as the exporter writes)
 *   selects the byte order, little-endian otherwise
 *
 * @module lib/binary-editor/import/cArray
 */

import { MAX_FILE_SIZE, dataTooLargeMessage } from "@/tools/binary-editor/lib/storage/keys";
import type { EndianMode } from "@/tools/binary-editor/lib/types";

/**
 * C Array parse result
 */
export interface CArrayParseResult {
  /** Parsed binary data */
  data: Uint8Array;
  /** Array name if found */
  arrayName?: string;
  /** Data type if detected */
  dataType?: string;
  /** Any warnings during parsing */
  warnings: string[];
}

/**
 * C Array parse error
 */
export class CArrayParseError extends Error {
  /** What is wrong, without the "C Array parse error:" every message opens with. */
  readonly detail: string;

  constructor(message: string) {
    super(`C Array parse error: ${message}`);
    this.name = "CArrayParseError";
    this.detail = message;
  }
}

/**
 * Parse a single numeric value from C syntax. A negative literal comes back
 * negative: what it is stored as depends on the element's width, which the
 * caller knows.
 */
function parseValue(token: string): number {
  const trimmed = token.trim();

  // Character literal: '\xFF', '\x00', 'A', '\n', etc.
  if (/^'[^']*'$/.test(trimmed)) {
    const inner = trimmed.slice(1, -1);

    // Hex escape: '\xFF'
    if (/^\\x[0-9a-fA-F]{1,2}$/.test(inner)) {
      return parseInt(inner.slice(2), 16);
    }

    // Octal escape: '\377'
    if (/^\\[0-7]{1,3}$/.test(inner)) {
      return parseInt(inner.slice(1), 8);
    }

    // Common escapes
    if (inner === "\\n") return 10;
    if (inner === "\\r") return 13;
    if (inner === "\\t") return 9;
    if (inner === "\\0") return 0;
    if (inner === "\\\\") return 92;
    if (inner === "\\'") return 39;
    if (inner === '\\"') return 34;

    // Single character
    if (inner.length === 1) {
      return inner.charCodeAt(0);
    }

    throw new CArrayParseError(`Invalid character literal: ${trimmed}`);
  }

  // A number: perhaps a sign, the digits, perhaps an integer suffix (0x12u, 10UL).
  const digits = trimmed.replace(/^[+-]/, "").replace(/[uUlL]+$/, "");
  let magnitude: number;
  if (/^0[xX][0-9a-fA-F]+$/.test(digits)) {
    magnitude = parseInt(digits, 16);
  } else if (/^0[0-7]+$/.test(digits)) {
    magnitude = parseInt(digits, 8);
  } else if (/^0[bB][01]+$/.test(digits)) {
    magnitude = parseInt(digits.slice(2), 2);
  } else if (/^\d+$/.test(digits)) {
    magnitude = parseInt(digits, 10);
  } else {
    throw new CArrayParseError(`Cannot parse value: ${trimmed}`);
  }
  return trimmed.startsWith("-") ? -magnitude : magnitude;
}

/**
 * Bytes per element for a declared element type (1 for anything unknown)
 */
function elementSizeOf(dataType: string | undefined): number {
  switch (dataType?.toLowerCase()) {
    case "uint16_t":
    case "int16_t":
    case "uint16":
    case "int16":
      return 2;
    case "uint32_t":
    case "int32_t":
    case "uint32":
    case "int32":
      return 4;
    default:
      return 1;
  }
}

/**
 * Byte order declared by the exporter's "Element byte order" comment
 */
function declaredByteOrder(content: string): EndianMode {
  const match = content.match(/byte order:\s*(little|big)/i);
  return match?.[1].toLowerCase() === "big" ? "big" : "little";
}

/**
 * Byte count declared by a `#define NAME_SIZE n` or `constexpr size_t NAME_SIZE = n;`
 */
function declaredByteSize(content: string): number | undefined {
  const match = content.match(/(?:#define\s+\w+_SIZE\s+|constexpr\s+size_t\s+\w+_SIZE\s*=\s*)(\d+)/);
  return match ? parseInt(match[1], 10) : undefined;
}

/*
 * The three scanners below each replace a regular expression, and return
 * what it returned. The expressions tried again from every position when no
 * match was there, so their cost was the square of what they could not
 * match: thousands of unclosed comments or braces, or one identifier of
 * 200 KB, held the page for a minute and more.
 */

/** Drop every closed block comment. An unclosed one is no comment, and stays. */
function stripBlockComments(content: string): string {
  let out = "";
  let from = 0;
  for (;;) {
    const open = content.indexOf("/*", from);
    const close = open === -1 ? -1 : content.indexOf("*/", open + 2);
    if (close === -1) return out + content.slice(from);
    out += content.slice(from, open);
    from = close + 2;
  }
}

const isSpace = (char: string | undefined) => char !== undefined && /\s/.test(char);
const isWord = (char: string | undefined) => char !== undefined && /\w/.test(char);
const isDigit = (char: string | undefined) => char !== undefined && char >= "0" && char <= "9";

/**
 * The first `type name[n] = { values }`, with the type the word before the
 * name. Found from each `[` outwards, so nothing is read twice.
 */
function findArrayDeclaration(text: string): { dataType: string; arrayName: string; values: string } | null {
  for (let bracket = text.indexOf("["); bracket !== -1; bracket = text.indexOf("[", bracket + 1)) {
    // Before it: a type, space, a name, and perhaps space.
    let at = bracket;
    while (isSpace(text[at - 1])) at--;
    const nameEnd = at;
    while (isWord(text[at - 1])) at--;
    const nameStart = at;
    if (nameStart === nameEnd) continue;
    while (isSpace(text[at - 1])) at--;
    const typeEnd = at;
    if (typeEnd === nameStart) continue;
    while (isWord(text[at - 1])) at--;
    if (at === typeEnd) continue;

    // After it: perhaps a size, then `] = {` and a list that is not empty.
    let to = bracket + 1;
    const skipSpace = () => {
      while (isSpace(text[to])) to++;
    };
    skipSpace();
    while (isDigit(text[to])) to++;
    skipSpace();
    if (text[to++] !== "]") continue;
    skipSpace();
    if (text[to++] !== "=") continue;
    skipSpace();
    if (text[to] !== "{") continue;
    const close = text.indexOf("}", to + 1);
    // Nothing closes this brace, so nothing closes a later one either.
    if (close === -1) return null;
    if (close === to + 1) continue;
    return { dataType: text.slice(at, typeEnd), arrayName: text.slice(nameStart, nameEnd), values: text.slice(to + 1, close) };
  }
  return null;
}

/** What the first `{ … }` that is not empty holds. */
function firstBracedList(text: string): string | null {
  for (let open = text.indexOf("{"); open !== -1; open = text.indexOf("{", open + 1)) {
    const close = text.indexOf("}", open + 1);
    if (close === -1) return null;
    if (close > open + 1) return text.slice(open + 1, close);
  }
  return null;
}

/**
 * Whether `keyword`, then space, is followed on the line the space ends on
 * by an empty-bracketed array being given a list: `const … [] = {`.
 *
 * As one expression (`\bconst\s+.*\[\s*\]\s*=\s*\{`) every `const` on a line
 * searched the rest of that line, which is the square of a line that
 * repeats it. Only the first on a line can find anything the others would.
 */
function keywordThenArray(content: string, keyword: string): boolean {
  const start = new RegExp(`\\b${keyword}\\s+`, "g");
  const lineBreak = /[\r\n\u2028\u2029]/g;
  const array = /\[\s*\]\s*=\s*\{/y;
  for (let found = start.exec(content); found; found = start.exec(content)) {
    lineBreak.lastIndex = start.lastIndex;
    const end = lineBreak.exec(content)?.index ?? content.length;
    // Only the rest of this line is searched for a `[`: looked for in the
    // whole file, a file with the keyword on every line and no bracket
    // anywhere was read to its end once for every line.
    const line = content.slice(start.lastIndex, end);
    for (let at = line.indexOf("["); at !== -1; at = line.indexOf("[", at + 1)) {
      array.lastIndex = start.lastIndex + at;
      if (array.test(content)) return true;
    }
    start.lastIndex = end;
  }
  return false;
}

/**
 * Extract array content from C source code
 */
function extractArrayContent(content: string): {
  values: string;
  arrayName?: string;
  dataType?: string;
} {
  // Remove C-style comments
  let cleaned = stripBlockComments(content);
  // Remove C++ comments
  cleaned = cleaned.replace(/\/\/.*$/gm, "");

  // [modifiers] type name[] = { ... };
  const declaration = findArrayDeclaration(cleaned);
  if (declaration) return declaration;

  // Try to find just the array content between braces
  const braced = firstBracedList(cleaned);
  if (braced !== null) {
    return { values: braced };
  }

  // Try to parse as comma-separated values
  if (/^[\s\d,xXa-fA-F'\\uUlL+-]+$/.test(cleaned)) {
    return { values: cleaned };
  }

  throw new CArrayParseError("Could not find array data in content");
}

/**
 * Parse C/C++ array source code into binary data
 *
 * @param content - C/C++ source code containing array declaration
 * @returns Parse result with binary data and metadata
 * @throws CArrayParseError if format is invalid
 */
export function parseCArray(content: string): CArrayParseResult {
  const warnings: string[] = [];

  if (!content.trim()) {
    throw new CArrayParseError("Empty content");
  }

  const { values, arrayName, dataType } = extractArrayContent(content);

  // Split by commas and parse each value
  const tokens = values.split(",").map((t) => t.trim()).filter((t) => t.length > 0);

  if (tokens.length === 0) {
    throw new CArrayParseError("No values found in array");
  }

  const elementSize = elementSizeOf(dataType);
  const endian = declaredByteOrder(content);
  const modulus = 2 ** (elementSize * 8);
  const maxValue = modulus - 1;
  const minValue = -(modulus / 2);
  const rangeName = elementSize === 1 ? "byte" : `${elementSize * 8}-bit`;

  const bytes: number[] = [];
  for (let i = 0; i < tokens.length; i++) {
    try {
      const value = parseValue(tokens[i]);
      if (value < minValue || value > maxValue) {
        warnings.push(`Value at index ${i} (${tokens[i]}) out of ${rangeName} range, truncating`);
      }
      // As the element stores it: a negative value is its two's complement at
      // the element's width, so -1 in an int16_t is FF FF and not FF 00.
      const stored = ((value % modulus) + modulus) % modulus;
      for (let b = 0; b < elementSize; b++) {
        const shift = endian === "little" ? b * 8 : (elementSize - 1 - b) * 8;
        bytes.push(Math.floor(stored / 2 ** shift) & 0xff);
      }
    } catch (e) {
      if (e instanceof CArrayParseError) {
        throw new CArrayParseError(`At index ${i}: ${e.detail}`);
      }
      throw e;
    }
  }

  // A declared byte size short of the last element by less than one element
  // is the exporter's zero padding, not data.
  const declaredSize = declaredByteSize(content);
  if (declaredSize !== undefined && declaredSize < bytes.length && bytes.length - declaredSize < elementSize) {
    bytes.length = declaredSize;
  }

  if (bytes.length > MAX_FILE_SIZE) {
    throw new CArrayParseError(dataTooLargeMessage(bytes.length));
  }

  return {
    data: new Uint8Array(bytes),
    arrayName,
    dataType,
    warnings,
  };
}

/**
 * Check if content appears to be C/C++ array format
 *
 * @param content - Content to check
 * @returns True if content appears to be C array
 */
export function isCArray(content: string): boolean {
  // Check for common C array patterns
  const patterns = [
    /\b(uint8_t|char|unsigned\s+char)\s+\w+\s*\[\s*\]\s*=\s*\{/,
    /\{\s*0x[0-9a-fA-F]{1,2}\s*,/,
    /\{\s*'\\x[0-9a-fA-F]{1,2}'\s*,/,
  ];

  return patterns.some((p) => p.test(content)) || keywordThenArray(content, "const") || keywordThenArray(content, "static");
}
