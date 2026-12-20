/**
 * Binary Editor - Assembly Data Import
 *
 * Parses assembly source code to extract byte data from directives.
 * Supports various assembler syntaxes and data directive formats.
 *
 * Supported directives:
 * - .byte, .db, db (Intel/generic)
 * - dc.b, dc.w (Motorola 68k)
 * - defb, defw (Z80)
 * - .ascii, .asciz, .string (string data)
 * - .word, dw, .dw (16-bit words, converted to bytes)
 *
 * @module lib/binary-editor/import/assembly
 */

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
  constructor(
    message: string,
    public line?: number
  ) {
    super(line !== undefined ? `Assembly parse error at line ${line}: ${message}` : `Assembly parse error: ${message}`);
    this.name = "AssemblyParseError";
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

  // Decimal
  if (/^-?\d+$/.test(trimmed)) {
    const value = parseInt(trimmed, 10);
    if (value < 0) {
      return (value + 256) & 0xff;
    }
    return value;
  }

  throw new AssemblyParseError(`Cannot parse value: ${trimmed}`);
}

/**
 * Parse a string literal
 */
function parseStringLiteral(token: string): number[] {
  const bytes: number[] = [];

  // The string runs from the first quote to the next quote of either kind,
  // which is what the expression here always matched. It also had two ways
  // to take every backslash, and tried them all when no quote closed the
  // string: twice the time for each backslash more.
  const isQuote = (char: string) => char === '"' || char === "'";
  let open = 0;
  while (open < token.length && !isQuote(token[open])) open++;
  let close = open + 1;
  while (close < token.length && !isQuote(token[close])) close++;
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

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // Remove comments (various styles)
    line = line.replace(/;.*$/, ""); // Semicolon comment
    line = line.replace(/\/\/.*$/, ""); // C++ style
    line = line.replace(/#.*$/, ""); // Hash comment (some assemblers)
    line = line.replace(/^\s*\*.*$/, ""); // Motorola: a line starting with * is a comment
    line = line.replace(/\s\*.*$/, ""); // Motorola: so is a * after the operands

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

    // Check for byte directives
    for (const pattern of BYTE_DIRECTIVES) {
      if (pattern.test(line)) {
        const operands = line.replace(pattern, "");
        try {
          bytes.push(...parseDirectiveValues(operands));
        } catch (e) {
          if (e instanceof AssemblyParseError) {
            warnings.push(`Line ${i + 1}: ${e.message}`);
          } else {
            throw e;
          }
        }
        break;
      }
    }

    // Check for word directives
    for (const pattern of WORD_DIRECTIVES) {
      if (pattern.test(line)) {
        const operands = line.replace(pattern, "");
        // Detect Motorola 68k vs Intel byte order
        const isBigEndian = /dc\.w/i.test(line);
        try {
          bytes.push(...parseWordValues(operands, isBigEndian));
        } catch (e) {
          if (e instanceof AssemblyParseError) {
            warnings.push(`Line ${i + 1}: ${e.message}`);
          } else {
            throw e;
          }
        }
        break;
      }
    }

    // Check for string directives
    for (const pattern of STRING_DIRECTIVES) {
      if (pattern.test(line)) {
        const operands = line.replace(pattern, "");
        try {
          bytes.push(...parseStringLiteral(operands));
          // .asciz adds null terminator
          if (/\.asciz/i.test(line)) {
            bytes.push(0);
          }
        } catch (e) {
          if (e instanceof AssemblyParseError) {
            warnings.push(`Line ${i + 1}: ${e.message}`);
          } else {
            throw e;
          }
        }
        break;
      }
    }
  }

  if (bytes.length === 0) {
    throw new AssemblyParseError("No data directives found in content");
  }

  if (bytes.length > 16 * 1024 * 1024) {
    throw new AssemblyParseError(
      `Data too large: ${bytes.length} bytes exceeds 16MB limit`
    );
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
