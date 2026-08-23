/**
 * Assembly source code formatter.
 *
 * Aligns labels, mnemonics, operands, and comments to consistent columns.
 * Default column layout:
 *   Column 0:  Labels
 *   Column 8:  Mnemonics
 *   Column 16: Operands
 *   Column 40: Comments
 */

export interface FormatOptions {
  labelCol: number;
  mnemonicCol: number;
  operandCol: number;
  commentCol: number;
  uppercase: boolean;
}

const DEFAULT_OPTIONS: FormatOptions = {
  labelCol: 0,
  mnemonicCol: 8,
  operandCol: 16,
  commentCol: 40,
  uppercase: false,
};

export function formatAssembly(source: string, options?: Partial<FormatOptions>): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const lines = source.split("\n");
  const result: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();

    // Empty lines
    if (trimmed === "") {
      result.push("");
      continue;
    }

    // Pure comment lines (start with ; or *)
    if (trimmed.startsWith(";") || trimmed.startsWith("*")) {
      result.push(trimmed);
      continue;
    }

    // Parse line into components
    let label = "";
    let mnemonic = "";
    let operands = "";
    let comment = "";

    // Extract trailing comment
    let commentIdx = -1;
    let inString = false;
    for (let i = 0; i < trimmed.length; i++) {
      if (trimmed[i] === '"' || trimmed[i] === "'") inString = !inString;
      if (!inString && trimmed[i] === ";") { commentIdx = i; break; }
    }
    let codePart = trimmed;
    if (commentIdx >= 0) {
      comment = trimmed.substring(commentIdx).trim();
      codePart = trimmed.substring(0, commentIdx).trim();
    }

    // Parse code part
    const tokens = codePart.split(/\s+/);
    let tokenIdx = 0;

    // Check for label (ends with : or is at column 0 in original)
    if (tokens[0] && (tokens[0].endsWith(":") || (line[0] !== " " && line[0] !== "\t"))) {
      label = tokens[0];
      tokenIdx = 1;
    }

    // Mnemonic
    if (tokenIdx < tokens.length) {
      mnemonic = tokens[tokenIdx];
      if (opts.uppercase) mnemonic = mnemonic.toUpperCase();
      tokenIdx++;
    }

    // Operands (everything remaining)
    if (tokenIdx < tokens.length) {
      operands = tokens.slice(tokenIdx).join(" ");
    }

    // Build formatted line
    let formatted = "";
    if (label) {
      formatted = label;
    }

    if (mnemonic) {
      // Pad to mnemonic column
      while (formatted.length < opts.mnemonicCol) formatted += " ";
      formatted += mnemonic;
    }

    if (operands) {
      while (formatted.length < opts.operandCol) formatted += " ";
      formatted += operands;
    }

    if (comment) {
      while (formatted.length < opts.commentCol) formatted += " ";
      formatted += comment;
    }

    result.push(formatted);
  }

  return result.join("\n");
}
