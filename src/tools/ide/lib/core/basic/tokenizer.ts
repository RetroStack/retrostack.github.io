/**
 * BASIC tokenizer — converts BASIC source text into machine-specific
 * tokenized binary format for injection into emulator memory.
 *
 * Supports two modes controlled by BasicDialect.tokenize:
 *   - true:  Keywords are replaced with single-byte tokens (Level II, C64)
 *   - false: Body stored as plain ASCII (Level I Tiny BASIC)
 *
 * Both modes produce the same linked-list structure:
 *   [next-ptr 2B LE] [line-number 2B LE] [body bytes] [0x00 terminator]
 * Program ends with 0x00 0x00 (null next-pointer).
 */

import type { BasicDialect, BasicCompileResult, BasicSourceMapEntry, BasicError } from "@/tools/ide/lib/types/basic";

/**
 * Tokenize a BASIC source program.
 *
 * @param source  Raw BASIC source text
 * @param dialect The BASIC dialect to tokenize for
 * @returns Compilation result with binary, source map, errors, and system patches
 */
export function tokenize(source: string, dialect: BasicDialect): BasicCompileResult {
  const errors: BasicError[] = [];
  const sourceMap: BasicSourceMapEntry[] = [];
  const output: number[] = [];

  // Parse source into lines
  const rawLines = source.split(/\r?\n/);
  const parsedLines: { lineNum: number; body: string; editorLine: number }[] = [];

  let lastLineNum = -1;

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i].trimEnd();
    if (raw.length === 0) continue; // skip blank lines

    const editorLine = i + 1; // 1-based

    // Parse line number
    const match = raw.match(/^\s*(\d+)\s?(.*)/);
    if (!match) {
      errors.push({
        message: "Line must start with a line number",
        line: editorLine,
        severity: "error",
      });
      continue;
    }

    const lineNum = parseInt(match[1], 10);
    const body = match[2];

    // Validate line number range
    if (lineNum < dialect.lineNumberRange.min || lineNum > dialect.lineNumberRange.max) {
      errors.push({
        message: `Line number ${lineNum} is out of range (${dialect.lineNumberRange.min}-${dialect.lineNumberRange.max})`,
        line: editorLine,
        basicLineNumber: lineNum,
        severity: "error",
      });
      continue;
    }

    // Check ascending order
    if (lineNum <= lastLineNum) {
      errors.push({
        message: `Line number ${lineNum} must be greater than previous line ${lastLineNum}`,
        line: editorLine,
        basicLineNumber: lineNum,
        severity: "error",
      });
      continue;
    }

    lastLineNum = lineNum;
    parsedLines.push({ lineNum, body, editorLine });
  }

  if (errors.length > 0) {
    return {
      success: false,
      binary: new Uint8Array(0),
      loadAddress: dialect.programStartAddress,
      sourceMap: [],
      errors,
      systemPatches: [],
    };
  }

  // Build sorted keyword list for greedy matching (longest first)
  const sortedKeywords = dialect.tokenize
    ? [...dialect.tokenMap.keys()].sort((a, b) => b.length - a.length)
    : [];

  // Phase 1: Tokenize each line (with placeholder next-pointers)
  const lineOffsets: number[] = []; // byte offset of each line's start in output

  for (const { lineNum, body: written, editorLine } of parsedLines) {
    const lineStart = output.length;
    lineOffsets.push(lineStart);

    // The line with the machine's own characters as the codes it has for
    // them: a C64's up arrow is where ASCII has its caret. Still a character
    // to a character, so a place in one is the same place in the other.
    const body = dialect.characters ? written.replace(/[^\x00-\x7e]/g, (ch) => (dialect.characters!.has(ch) ? String.fromCharCode(dialect.characters!.get(ch)!) : ch)) : written;

    /**
     * Say so where a character is none of the machine's. Each used to go in
     * as the low byte of its code: an é as E9H, which is a token, and a
     * curly quote as 1CH, which opens no string. Where the line is a
     * statement that is an error. In a string or a remark the byte is only
     * what is shown, and it is a warning.
     */
    const told = new Set<string>();
    const note = (pos: number, inText: boolean) => {
      const code = written.charCodeAt(pos);
      if (code <= 0x7e || (code >= 0xdc00 && code <= 0xdfff)) return;
      const character = String.fromCodePoint(written.codePointAt(pos)!);
      if (dialect.characters?.has(character) || told.has(character)) return;
      told.add(character);
      const curly = character === "\u201c" || character === "\u201d";
      errors.push({
        message:
          `"${character}" is not a character ${dialect.name} has.` +
          (inText ? ` It is stored as ${(code & 0xff).toString(16).toUpperCase().padStart(2, "0")}H.` : curly ? ' A string is opened and closed with a straight quote (").' : ""),
        line: editorLine,
        basicLineNumber: lineNum,
        col: rawLines[editorLine - 1].trimEnd().length - written.length + pos + 1,
        severity: inText ? "warning" : "error",
      });
    };

    // Next-line pointer placeholder (will be back-patched)
    output.push(0x00, 0x00);

    // Line number (16-bit LE)
    output.push(lineNum & 0xff, (lineNum >> 8) & 0xff);

    // Tokenize body
    if (dialect.tokenize) {
      tokenizeLine(body, dialect, sortedKeywords, output, note);
    } else {
      // ASCII mode: store body bytes as-is. What is in quotes, or after REM, is text.
      let inText = false;
      let quoted = false;
      for (let j = 0; j < body.length; j++) {
        if (body[j] === '"') quoted = !quoted;
        else if (!quoted && /^REM/i.test(body.slice(j, j + 3))) inText = true;
        note(j, inText || quoted);
        output.push(body.charCodeAt(j) & 0xff);
      }
    }

    // Line terminator
    output.push(0x00);

    // Source map entry
    sourceMap.push({
      basicLineNumber: lineNum,
      editorLine,
      memoryAddress: dialect.programStartAddress + lineStart,
      memorySize: output.length - lineStart,
    });
  }

  // A character that is no part of a statement: the line is not what was meant, and nothing is stored.
  if (errors.some((error) => error.severity === "error")) {
    return { success: false, binary: new Uint8Array(0), loadAddress: dialect.programStartAddress, sourceMap: [], errors, systemPatches: [] };
  }

  // End-of-program marker: null next-pointer
  output.push(0x00, 0x00);

  // Phase 2: Back-patch next-line pointers
  const loadAddr = dialect.programStartAddress;
  for (let i = 0; i < lineOffsets.length; i++) {
    const thisOffset = lineOffsets[i];
    // Next line starts right after this line's terminating 0x00
    // For the last line, next-ptr points to the end-of-program marker
    let nextAddr: number;
    if (i + 1 < lineOffsets.length) {
      nextAddr = loadAddr + lineOffsets[i + 1];
    } else {
      // Point to the 0x00 0x00 end marker
      nextAddr = loadAddr + output.length - 2;
    }
    output[thisOffset] = nextAddr & 0xff;
    output[thisOffset + 1] = (nextAddr >> 8) & 0xff;
  }

  // Phase 3: Generate system pointer patches
  const endOfProgram = loadAddr + output.length;
  const systemPatches: { address: number; value: number }[] = [];
  for (const ptr of dialect.systemPointers) {
    switch (ptr.role) {
      case "program-start":
        systemPatches.push({ address: ptr.address, value: loadAddr });
        break;
      case "program-end":
      case "variable-start":
        systemPatches.push({ address: ptr.address, value: endOfProgram });
        break;
      case "variable-end":
        systemPatches.push({ address: ptr.address, value: endOfProgram });
        break;
      case "string-space":
        // String space typically at top of memory — don't patch
        break;
    }
  }

  return {
    success: true,
    binary: new Uint8Array(output),
    loadAddress: loadAddr,
    sourceMap,
    // Warnings only, by now.
    errors,
    systemPatches,
  };
}

/**
 * Tokenize the body of a single BASIC line (keyword replacement mode).
 * Handles:
 *   - Keyword matching (greedy, longest first)
 *   - String literals (quoted, pass through as-is)
 *   - REM: rest of line passes through as ASCII
 *   - DATA: its items pass through as ASCII, up to a colon outside quotes
 *   - Numbers and variable names: pass through as ASCII, a small letter as its capital
 *   - Abbreviation expansion (e.g. ? → PRINT token)
 */
function tokenizeLine(
  body: string,
  dialect: BasicDialect,
  sortedKeywords: string[],
  output: number[],
  /** Told of every character stored as it stands, and whether it is text: in a string, a DATA statement or a remark. */
  note: (pos: number, inText: boolean) => void,
): void {
  let pos = 0;
  // In capitals, a letter at a time: toUpperCase makes SS of a ß, and every
  // keyword after one was looked for a character out.
  const upper = body.replace(/[a-z]/g, (letter) => letter.toUpperCase());
  let inRem = false;
  let inData = false;
  /** A small letter's capital. A name is in capitals to the ROM, which stores it so when it is typed in. */
  const capital = (code: number) => (code >= 0x61 && code <= 0x7a ? code - 0x20 : code);
  /** A character of a string or of DATA: as written, unless the machine has no small letters. */
  const text = (at: number) => (dialect.capitalsOnly ? capital(body.charCodeAt(at) & 0xff) : body.charCodeAt(at) & 0xff);

  while (pos < body.length) {
    // After REM, everything is literal ASCII
    if (inRem) {
      note(pos, true);
      output.push(body.charCodeAt(pos) & 0xff);
      pos++;
      continue;
    }

    // A DATA statement's items are text for READ, not BASIC: ON and TO are
    // words there. Crunched, READ handed the program a token's byte for each.
    // The statement ends at a colon that is not inside quotes.
    if (inData) {
      let quoted = false;
      while (pos < body.length && (quoted || body[pos] !== ":")) {
        if (body[pos] === '"') quoted = !quoted;
        note(pos, true);
        output.push(text(pos));
        pos++;
      }
      inData = false;
      continue;
    }

    // String literal: pass through as-is until closing quote
    if (body[pos] === '"') {
      output.push(0x22); // opening quote
      pos++;
      while (pos < body.length && body[pos] !== '"') {
        note(pos, true);
        output.push(text(pos));
        pos++;
      }
      if (pos < body.length) {
        output.push(0x22); // closing quote
        pos++;
      }
      continue;
    }

    // Check abbreviations
    if (dialect.abbreviations) {
      const ch = body[pos];
      const expanded = dialect.abbreviations.get(ch);
      if (expanded) {
        const token = dialect.tokenMap.get(expanded);
        if (token !== undefined) {
          output.push(token);
          pos++;
          // Check if this was REM abbreviation
          if (expanded === "REM") inRem = true;
          continue;
        }
      }
    }

    // Try keyword match (greedy, longest first, case-insensitive)
    let matched = false;
    for (const kw of sortedKeywords) {
      if (upper.startsWith(kw, pos)) {
        // Don't match if the keyword is immediately followed by a letter
        // (e.g., "FOREST" should not match "FOR"). A digit after it is no
        // part of a name: GOTO100 and THEN20 are a keyword and a line number,
        // which is how listings were typed to save memory.
        // Exception: operators like +, -, *, /, ^, <, >, = are always matched
        const afterKw = pos + kw.length;
        if (kw.length > 1 && /[A-Z]$/.test(kw) && afterKw < upper.length && /[A-Z]/.test(upper[afterKw])) {
          continue; // Skip — would match inside a longer identifier
        }

        const token = dialect.tokenMap.get(kw);
        if (token !== undefined) {
          output.push(...(dialect.storedAs?.get(kw) ?? [token]));
          pos += kw.length;
          matched = true;
          if (kw === "REM" || kw === "'") inRem = true;
          if (kw === "DATA") inData = true;
          break;
        }
      }
    }
    if (matched) continue;

    // Default: pass through as ASCII, a small letter as its capital
    note(pos, false);
    output.push(capital(body.charCodeAt(pos) & 0xff));
    pos++;
  }
}
