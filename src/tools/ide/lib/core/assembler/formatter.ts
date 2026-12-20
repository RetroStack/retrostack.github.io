/**
 * Assembly source code formatter.
 *
 * Aligns labels, mnemonics, operands, and comments to consistent columns.
 * Default column layout:
 *   Column 0:  Labels
 *   Column 8:  Mnemonics
 *   Column 16: Operands
 *   Column 40: Comments
 *
 * It moves the space between fields and nothing else. The operands are kept
 * as written, a string above all: the fields used to be cut at every run of
 * spaces and joined with one, so `DEFM "A  B"` came back a byte shorter.
 * Where it cannot tell whether a quote opens a string it takes it that one
 * does, and leaves the rest of the line alone.
 */

export interface FormatOptions {
  mnemonicCol: number;
  operandCol: number;
  commentCol: number;
  uppercase: boolean;
}

const DEFAULT_OPTIONS: FormatOptions = {
  mnemonicCol: 8,
  operandCol: 16,
  commentCol: 40,
  uppercase: false,
};

/**
 * The first place at or after `from` where `stop` is true of a character
 * outside a string, or the text's length.
 *
 * A `"` opens a string and so does a `'`, with one exception: a `'` straight
 * after a letter or digit, with no other `'` after it, is the one in `AF'`.
 * With another after it, it may be a string's, and is taken for one.
 */
function scan(text: string, from: number, stop: (ch: string) => boolean): number {
  let quote: string | null = null;
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"') {
      quote = ch;
    } else if (ch === "'") {
      const afterName = i > 0 && /\w/.test(text[i - 1]);
      if (!afterName || text.includes("'", i + 1)) quote = ch;
    } else if (stop(ch)) {
      return i;
    }
  }
  return text.length;
}

const isSpace = (ch: string) => ch === " " || ch === "\t";

/** `text` ending at `col`, or one space past its end when it is already there: fields never touch. */
function padTo(text: string, col: number): string {
  return text === "" ? " ".repeat(col) : text.padEnd(Math.max(col, text.length + 1));
}

export function formatAssembly(source: string, options?: Partial<FormatOptions>): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const result: string[] = [];

  for (const line of source.split("\n")) {
    const trimmed = line.trim();

    // Empty lines, and pure comment lines (start with ; or *)
    if (trimmed === "" || trimmed.startsWith(";") || trimmed.startsWith("*")) {
      result.push(trimmed);
      continue;
    }

    // The trailing comment, then the code before it.
    const commentAt = scan(trimmed, 0, (ch) => ch === ";");
    const comment = trimmed.slice(commentAt);
    const code = trimmed.slice(0, commentAt).trimEnd();

    // The code's fields: each ends at the first space outside a string, and
    // the operands are whatever is left, as written.
    let rest = code;
    const takeField = (): string => {
      const end = scan(rest, 0, isSpace);
      const field = rest.slice(0, end);
      rest = rest.slice(end).trimStart();
      return field;
    };

    // A label ends with a colon, or starts in the first column.
    const first = rest.slice(0, scan(rest, 0, isSpace));
    const label = first.endsWith(":") || (line[0] !== " " && line[0] !== "\t") ? takeField() : "";
    const mnemonic = opts.uppercase ? takeField().toUpperCase() : takeField();
    const operands = rest;

    let formatted = label;
    if (mnemonic) formatted = padTo(formatted, opts.mnemonicCol) + mnemonic;
    if (operands) formatted = padTo(formatted, opts.operandCol) + operands;
    if (comment) formatted = padTo(formatted, opts.commentCol) + comment;

    result.push(formatted);
  }

  return result.join("\n");
}
