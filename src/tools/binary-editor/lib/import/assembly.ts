/**
 * Binary Editor - Assembly Data Import
 *
 * Parses assembly source code to extract byte data from directives.
 * Supports various assembler syntaxes and data directive formats.
 *
 * Supported directives:
 * - .byte, .db, db (Intel/generic)
 * - dc.b, dc.w (Motorola 68k), fcb, fdb (Motorola 6800/6809): words high byte first
 * - defb, defw (Z80)
 * - .ascii, .asciz, .string (string data)
 * - .word, dw, .dw (16-bit words, converted to bytes)
 *
 * @module lib/binary-editor/import/assembly
 */

import { MAX_FILE_SIZE, dataTooLargeMessage } from "@/tools/binary-editor/lib/storage/keys";

/**
 * Assembly parse result
 */
export interface AssemblyParseResult {
  /** Parsed binary data */
  data: Uint8Array;
  /** Label name if found */
  label?: string;
  /** Any warnings during parsing */
  warnings: string[];
}

/**
 * Assembly parse error
 */
export class AssemblyParseError extends Error {
  /** What is wrong, without the "Assembly parse error:" every message opens with. */
  readonly detail: string;

  constructor(
    message: string,
    public line?: number
  ) {
    super(line !== undefined ? `Assembly parse error at line ${line}: ${message}` : `Assembly parse error: ${message}`);
    this.name = "AssemblyParseError";
    this.detail = message;
  }
}

/**
 * Byte directive patterns (case-insensitive)
 */
const BYTE_DIRECTIVES = [
  /^\s*\.?byte\s+/i,
  /^\s*\.?db\s+/i,
  /^\s*defb\s+/i,
  /^\s*dc\.b\s+/i,
  /^\s*fcb\s+/i, // Motorola 6800/6809
];

/**
 * Word directive patterns (case-insensitive)
 */
const WORD_DIRECTIVES = [
  /^\s*\.?word\s+/i,
  /^\s*\.?dw\s+/i,
  /^\s*defw\s+/i,
  /^\s*dc\.w\s+/i,
  /^\s*fdb\s+/i, // Motorola 6800/6809
];

/**
 * String directive patterns (case-insensitive)
 */
const STRING_DIRECTIVES = [
  /^\s*\.ascii\s+/i,
  /^\s*\.asciz\s+/i,
  /^\s*\.string\s+/i,
  /^\s*\.text\s+/i,
];

/**
 * Label pattern
 */
const LABEL_PATTERN = /^(\w+):\s*/;

const DATA_DIRECTIVES = [...BYTE_DIRECTIVES, ...WORD_DIRECTIVES, ...STRING_DIRECTIVES];
const isDataDirective = (line: string) => DATA_DIRECTIVES.some((pattern) => pattern.test(line));

/** The word directives of the big-endian assemblers: the 68k's `dc.w`, and `fdb` of the 6800 and 6809. */
const BIG_ENDIAN_WORD = /^\s*(?:dc\.w|fdb)\s/i;

/** A line that holds no bytes for any assembler: a symbol's definition, or an origin. */
const NO_DATA_LINE = /^\s*(?:\w+\s*=|\w+\s+(?:equ|set)\b|\.(?:equ|set)\b|\.?org\b)/i;

/** How many skipped lines are named one by one; the rest are counted. */
const MAX_SKIPPED_NAMED = 20;

/**
 * The line without its comment: a `;`, a `#`, `//`, or Motorola's `*` at the
 * start of the line or after the operands. A mark inside a string is part of
 * the string, by the same reading of quotes as `parseDirectiveValues`. The cut
 * used to be made at the first mark wherever it stood, so `.ascii "a;b"` lost
 * its closing quote.
 */
function stripComment(line: string): string {
  if (/^\s*\*/.test(line)) return "";

  let quote = "";
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === ";" || char === "#" || (char === "/" && line[i + 1] === "/") || (char === "*" && /\s/.test(line[i - 1] ?? ""))) {
      return line.slice(0, i);
    }
  }
  return line;
}

/**
 * Parse a single numeric value from assembly syntax
 */
function parseValue(token: string): number {
  const trimmed = token.trim();

  // Hex: $FF, 0FFh, 0xFF, &FF
  if (/^\$[0-9a-fA-F]+$/.test(trimmed)) {
    return parseInt(trimmed.slice(1), 16);
  }
  if (/^0[xX][0-9a-fA-F]+$/.test(trimmed)) {
    return parseInt(trimmed, 16);
  }
  if (/^[0-9a-fA-F]+[hH]$/.test(trimmed)) {
    return parseInt(trimmed.slice(0, -1), 16);
  }
  if (/^&[0-9a-fA-F]+$/.test(trimmed)) {
    return parseInt(trimmed.slice(1), 16);
  }

  // Binary: %10101010, 0b10101010
  if (/^%[01]+$/.test(trimmed)) {
    return parseInt(trimmed.slice(1), 2);
  }
  if (/^0[bB][01]+$/.test(trimmed)) {
    return parseInt(trimmed.slice(2), 2);
  }

  // Octal: @377, 0377
  if (/^@[0-7]+$/.test(trimmed)) {
    return parseInt(trimmed.slice(1), 8);
  }
  if (/^0[0-7]+$/.test(trimmed) && !/^0x/i.test(trimmed)) {
    return parseInt(trimmed, 8);
  }

  // Character: 'A', "A"
  if (/^'.'$/.test(trimmed) || /^"."$/.test(trimmed)) {
    return trimmed.charCodeAt(1);
  }

  // Decimal. A negative number stays one: the directive says how wide it is, and as a
  // byte made here `.word -1` came out as 00FF.
  if (/^-?\d+$/.test(trimmed)) {
    return parseInt(trimmed, 10);
  }

  throw new AssemblyParseError(`Cannot parse value: ${trimmed}`);
}

/**
 * Parse a string literal
 */
function parseStringLiteral(token: string): number[] {
  const bytes: number[] = [];

  // The string runs from its first quote to the next quote of the same kind,
  // which is where the line was split into tokens: closing it at either kind
  // cut "it's" down to "it" and moved every later byte one place back. (The
  // expression this replaced also had two ways to take every backslash, and
  // tried them all when no quote closed the string.)
  const isQuote = (char: string) => char === '"' || char === "'";
  let open = 0;
  while (open < token.length && !isQuote(token[open])) open++;
  let close = open + 1;
  while (close < token.length && token[close] !== token[open]) close++;
  if (close >= token.length) {
    throw new AssemblyParseError(`Invalid string literal: ${token}`);
  }

  const str = token.slice(open + 1, close);
  for (let i = 0; i < str.length; i++) {
    if (str[i] === "\\") {
      i++;
      if (i >= str.length) break;
      switch (str[i]) {
        case "n":
          bytes.push(10);
          break;
        case "r":
          bytes.push(13);
          break;
        case "t":
          bytes.push(9);
          break;
        case "0":
          bytes.push(0);
          break;
        case "\\":
          bytes.push(92);
          break;
        case "'":
          bytes.push(39);
          break;
        case '"':
          bytes.push(34);
          break;
        default:
          bytes.push(str.charCodeAt(i));
      }
    } else {
      bytes.push(str.charCodeAt(i));
    }
  }

  return bytes;
}

/**
 * Parse values from a directive line
 */
function parseDirectiveValues(operands: string): number[] {
  const bytes: number[] = [];

  // Split by commas, but respect quoted strings
  const tokens: string[] = [];
  let current = "";
  let inString = false;
  let stringChar = "";

  for (let i = 0; i < operands.length; i++) {
    const char = operands[i];

    if (!inString && (char === '"' || char === "'")) {
      inString = true;
      stringChar = char;
      current += char;
    } else if (inString && char === stringChar) {
      inString = false;
      current += char;
    } else if (!inString && char === ",") {
      if (current.trim()) {
        tokens.push(current.trim());
      }
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim()) {
    tokens.push(current.trim());
  }

  for (const token of tokens) {
    // Check for string literal
    if (/^["']/.test(token)) {
      bytes.push(...parseStringLiteral(token));
    } else {
      const value = parseValue(token);
      bytes.push(value & 0xff);
    }
  }

  return bytes;
}

/**
 * Parse word values (16-bit) from a directive line
 */
function parseWordValues(operands: string, bigEndian: boolean = false): number[] {
  const bytes: number[] = [];
  const tokens = operands.split(",").map((t) => t.trim()).filter((t) => t.length > 0);

  for (const token of tokens) {
    const value = parseValue(token);
    if (bigEndian) {
      bytes.push((value >> 8) & 0xff);
      bytes.push(value & 0xff);
    } else {
      bytes.push(value & 0xff);
      bytes.push((value >> 8) & 0xff);
    }
  }

  return bytes;
}

/**
 * Parse assembly source code into binary data
 *
 * @param content - Assembly source code
 * @returns Parse result with binary data and metadata
 * @throws AssemblyParseError if format is invalid
 */
export function parseAssembly(content: string): AssemblyParseResult {
  const warnings: string[] = [];
  const bytes: number[] = [];
  let label: string | undefined;

  const lines = content.split(/\r?\n/);

  let skipped = 0;

  for (let i = 0; i < lines.length; i++) {
    let line = stripComment(lines[i]);

    // Skip empty lines
    if (!line.trim()) continue;

    // Extract label if present
    const labelMatch = line.match(LABEL_PATTERN);
    if (labelMatch) {
      if (!label) {
        label = labelMatch[1];
      }
      line = line.slice(labelMatch[0].length);
    }

    // Skip if only whitespace after label
    if (!line.trim()) continue;

    // A label without a colon, as Motorola sources write it: `TABLE FCB $01`. The line
    // matched no directive with it in front, and was dropped without a word.
    if (!isDataDirective(line) && !NO_DATA_LINE.test(line)) {
      const bare = line.match(/^\s*(\w+)\s+/);
      if (bare && isDataDirective(line.slice(bare[0].length))) {
        label ??= bare[1];
        line = line.slice(bare[0].length);
      }
    }

    // The bytes of one directive; what it cannot read is a warning, not the end.
    const read = (parse: () => number[]) => {
      try {
        bytes.push(...parse());
      } catch (e) {
        if (e instanceof AssemblyParseError) {
          warnings.push(`Line ${i + 1}: ${e.detail}`);
        } else {
          throw e;
        }
      }
    };

    const byteDirective = BYTE_DIRECTIVES.find((pattern) => pattern.test(line));
    const wordDirective = WORD_DIRECTIVES.find((pattern) => pattern.test(line));
    const stringDirective = STRING_DIRECTIVES.find((pattern) => pattern.test(line));
    const directive = line;

    if (byteDirective) {
      read(() => parseDirectiveValues(directive.replace(byteDirective, "")));
    } else if (wordDirective) {
      // Motorola's word directives write the high byte first; the others the low.
      read(() => parseWordValues(directive.replace(wordDirective, ""), BIG_ENDIAN_WORD.test(directive)));
    } else if (stringDirective) {
      // .asciz adds null terminator
      read(() => [...parseStringLiteral(directive.replace(stringDirective, "")), ...(/\.asciz/i.test(directive) ? [0] : [])]);
    } else if (!NO_DATA_LINE.test(line)) {
      // Anything else holds no bytes for this importer. It was passed over in silence,
      // so a source that was half understood imported as if it were whole.
      skipped++;
      if (skipped <= MAX_SKIPPED_NAMED) warnings.push(`Line ${i + 1}: skipped, not a data directive: ${lines[i].trim()}`);
    }
  }

  if (skipped > MAX_SKIPPED_NAMED) {
    const more = skipped - MAX_SKIPPED_NAMED;
    warnings.push(`${more} more ${more === 1 ? "line was" : "lines were"} skipped for the same reason.`);
  }

  if (bytes.length === 0) {
    throw new AssemblyParseError("No data directives found in content");
  }

  if (bytes.length > MAX_FILE_SIZE) {
    throw new AssemblyParseError(dataTooLargeMessage(bytes.length));
  }

  return {
    data: new Uint8Array(bytes),
    label,
    warnings,
  };
}

/**
 * Check if content appears to be assembly data format
 *
 * @param content - Content to check
 * @returns True if content appears to be assembly
 */
export function isAssembly(content: string): boolean {
  // Check for common assembly patterns: a directive at the start of a line,
  // after its indent. The indent is matched as space within the line. As
  // `\s*` it also ran across line breaks, so every line of a run of blank
  // lines was tried against all the lines after it: a listing with 40,000
  // empty lines took minutes to be told from anything else.
  const patterns = [
    /^[^\S\r\n\u2028\u2029]*\.?byte\s+/im,
    /^[^\S\r\n\u2028\u2029]*\.?db\s+/im,
    /^[^\S\r\n\u2028\u2029]*defb\s+/im,
    /^[^\S\r\n\u2028\u2029]*dc\.b\s+/im,
    /^[^\S\r\n\u2028\u2029]*\.ascii\s+/im,
    /^[^\S\r\n\u2028\u2029]*\.word\s+/im,
    /^[^\S\r\n\u2028\u2029]*\.?dw\s+/im,
    /^[^\S\r\n\u2028\u2029]*\w+:[^\S\r\n\u2028\u2029]*$/im, // Label on its own line
  ];

  return patterns.some((p) => p.test(content));
}
