/**
 * AST Emitter — converts ASTNode[] back to formatted assembly text.
 *
 * Given a target SyntaxProfile, renders each AST node (label, instruction,
 * directive, comment) into a properly formatted source line. Handles hex
 * format conversion, directive prefix/name mapping, label style, comment
 * prefix, and indirect addressing syntax.
 */

import { redefines, redefiningDirective } from "@/tools/ide/lib/core/assembler/parser";
import type { ASTNode, Operand, SyntaxProfile, SyntaxVariant, DirectiveArg } from "@/tools/ide/lib/types/assembler";

// ---------------------------------------------------------------------------
// Directive name mappings per target variant
// ---------------------------------------------------------------------------

/** Canonical directive names → target-specific names */
const DIRECTIVE_NAMES: Partial<Record<SyntaxVariant, Record<string, string>>> = {
  "z80-zilog":      { DB: "DB", DW: "DW", DS: "DS", DEFB: "DB", DEFW: "DW", DEFS: "DS", BYTE: "DB", WORD: "DW", FILL: "DS", FCB: "DB", FDB: "DW", RMB: "DS" },
  "z80-modern":     { DB: "DB", DW: "DW", DS: "DS", DEFB: "DB", DEFW: "DW", DEFS: "DS", BYTE: "DB", WORD: "DW", FILL: "DS", FCB: "DB", FDB: "DW", RMB: "DS" },
  "z80-edtasm":     { DB: "DEFB", DW: "DEFW", DS: "DEFS", DEFB: "DEFB", DEFW: "DEFW", DEFS: "DEFS", BYTE: "DEFB", WORD: "DEFW", FILL: "DEFS", FCB: "DEFB", FDB: "DEFW", RMB: "DEFS" },
  "z80-tdl":        { DB: "DEFB", DW: "DEFW", DS: "DEFS", DEFB: "DEFB", DEFW: "DEFW", DEFS: "DEFS", BYTE: "DEFB", WORD: "DEFW", FILL: "DEFS", FCB: "DEFB", FDB: "DEFW", RMB: "DEFS" },
  "i8080-intel":    { DB: "DB", DW: "DW", DS: "DS", DEFB: "DB", DEFW: "DW", DEFS: "DS", BYTE: "DB", WORD: "DW", FILL: "DS", FCB: "DB", FDB: "DW", RMB: "DS" },
  "i8085-intel":    { DB: "DB", DW: "DW", DS: "DS", DEFB: "DB", DEFW: "DW", DEFS: "DS", BYTE: "DB", WORD: "DW", FILL: "DS", FCB: "DB", FDB: "DW", RMB: "DS" },
  "m6502-standard": { DB: "BYTE", DW: "WORD", DS: "FILL", DEFB: "BYTE", DEFW: "WORD", DEFS: "FILL", BYTE: "BYTE", WORD: "WORD", FILL: "FILL", FCB: "BYTE", FDB: "WORD", RMB: "FILL" },
  "m6502-ca65":     { DB: "BYTE", DW: "WORD", DS: "RES", DEFB: "BYTE", DEFW: "WORD", DEFS: "RES", BYTE: "BYTE", WORD: "WORD", FILL: "RES", FCB: "BYTE", FDB: "WORD", RMB: "RES" },
  "m6502-dasm":     { DB: "BYTE", DW: "WORD", DS: "DS", DEFB: "BYTE", DEFW: "WORD", DEFS: "DS", BYTE: "BYTE", WORD: "WORD", FILL: "DS", FCB: "BYTE", FDB: "WORD", RMB: "DS" },
  "m6502-merlin":   { DB: "DFB", DW: "DW", DS: "DS", DEFB: "DFB", DEFW: "DW", DEFS: "DS", BYTE: "DFB", WORD: "DW", FILL: "DS", FCB: "DFB", FDB: "DW", RMB: "DS" },
  "m6800-motorola": { DB: "FCB", DW: "FDB", DS: "RMB", DEFB: "FCB", DEFW: "FDB", DEFS: "RMB", BYTE: "FCB", WORD: "FDB", FILL: "RMB", FCB: "FCB", FDB: "FDB", RMB: "RMB" },
  "m6800-as":       { DB: "FCB", DW: "FDB", DS: "RMB", DEFB: "FCB", DEFW: "FDB", DEFS: "RMB", BYTE: "FCB", WORD: "FDB", FILL: "RMB", FCB: "FCB", FDB: "FDB", RMB: "RMB" },
  "z80-sjasm":      { DB: "DB", DW: "DW", DS: "DS", DEFB: "DB", DEFW: "DW", DEFS: "DS", BYTE: "DB", WORD: "DW", FILL: "DS", FCB: "DB", FDB: "DW", RMB: "DS" },
  "z80-tasm":       { DB: "BYTE", DW: "WORD", DS: "FILL", DEFB: "BYTE", DEFW: "WORD", DEFS: "FILL", BYTE: "BYTE", WORD: "WORD", FILL: "FILL", FCB: "BYTE", FDB: "WORD", RMB: "FILL" },
};

/** All known comment prefix characters across all profiles */
const ALL_COMMENT_PREFIXES = [";", "*", "//"];

// ---------------------------------------------------------------------------
// ASTEmitter
// ---------------------------------------------------------------------------

export class ASTEmitter {
  private profile: SyntaxProfile;

  constructor(profile: SyntaxProfile) {
    this.profile = profile;
  }

  emit(nodes: ASTNode[]): string {
    const lines: string[] = [];
    for (const node of nodes) {
      lines.push(this.emitNode(node));
    }
    return lines.join("\n");
  }

  private emitNode(node: ASTNode): string {
    switch (node.type) {
      case "comment":
        return this.emitComment(node);
      case "label":
        return this.emitLabelOnly(node);
      case "instruction":
        return this.emitInstruction(node);
      case "directive":
        return this.emitDirective(node);
      case "blank":
        return "";
      default:
        return "";
    }
  }

  // -------------------------------------------------------------------------
  // Comment
  // -------------------------------------------------------------------------

  private emitComment(node: ASTNode): string {
    const text = this.stripCommentPrefix(node.comment ?? "");
    const comment = `${this.profile.commentPrefixes[0]} ${text}`;
    // An instruction that could not be converted is left as a comment. Its
    // label stays where it was: a jump to it would otherwise name nothing.
    return node.label ? `${this.formatLabel(node.label)} ${comment}` : comment;
  }

  private stripCommentPrefix(comment: string): string {
    let stripped = comment;
    for (const prefix of ALL_COMMENT_PREFIXES) {
      if (stripped.startsWith(prefix)) {
        stripped = stripped.slice(prefix.length);
        break;
      }
    }
    // Trim leading space after prefix
    if (stripped.startsWith(" ")) stripped = stripped.slice(1);
    return stripped;
  }

  private formatInlineComment(comment: string | undefined): string {
    if (!comment) return "";
    const text = this.stripCommentPrefix(comment);
    return `  ${this.profile.commentPrefixes[0]} ${text}`;
  }

  // -------------------------------------------------------------------------
  // Label
  // -------------------------------------------------------------------------

  private emitLabelOnly(node: ASTNode): string {
    const label = this.formatLabel(node.label ?? "");
    const comment = this.formatInlineComment(node.comment);
    return `${label}${comment}`;
  }

  private formatLabel(label: string): string {
    if (!label) return "";
    return this.profile.labelRequiresColon ? `${label}:` : label;
  }

  // -------------------------------------------------------------------------
  // Instruction
  // -------------------------------------------------------------------------

  private emitInstruction(node: ASTNode): string {
    const parts: string[] = [];

    // Label prefix
    if (node.label) {
      parts.push(this.formatLabel(node.label));
      parts.push("\t");
    } else {
      parts.push("\t");
    }

    // Mnemonic
    parts.push(node.mnemonic ?? "");

    // Operands
    if (node.operands && node.operands.length > 0) {
      parts.push(" ");
      parts.push(node.operands.map(op => this.formatOperand(op)).join(","));
    }

    // Inline comment
    parts.push(this.formatInlineComment(node.comment));

    return parts.join("");
  }

  // -------------------------------------------------------------------------
  // Directive
  // -------------------------------------------------------------------------

  private emitDirective(node: ASTNode): string {
    const parts: string[] = [];

    // Label prefix
    if (node.label) {
      parts.push(this.formatLabel(node.label));
      parts.push("\t");
    } else {
      parts.push("\t");
    }

    // Directive name with target prefix and name mapping
    const dirName = this.mapDirectiveName(node.directive ?? "");
    parts.push(`${this.profile.directivePrefix}${dirName}`);

    // Directive arguments
    if (node.directiveArgs && node.directiveArgs.length > 0) {
      parts.push(" ");
      parts.push(node.directiveArgs.map(arg => this.formatDirectiveArg(arg)).join(","));
    }

    // Inline comment
    parts.push(this.formatInlineComment(node.comment));

    return parts.join("");
  }

  private mapDirectiveName(name: string): string {
    const upper = name.toUpperCase();
    // A value a name may be given again is SET to Intel and DEFL to a Z80, where SET is an instruction.
    if (redefines(upper)) return redefiningDirective(this.profile.cpu) ?? upper;
    const mapping = DIRECTIVE_NAMES[this.profile.variant];
    if (mapping && upper in mapping) {
      return mapping[upper];
    }
    // Pass through unchanged for directives not in the mapping (ORG, EQU, END, etc.)
    return upper;
  }

  private formatDirectiveArg(arg: DirectiveArg): string {
    // A tagged string literal is re-quoted verbatim; guessing from the text (as this used
    // to) turned a one-character string into a number and a hyphenated one into arithmetic.
    if (arg.kind === "string") {
      // Written so that the lexer reads the same string back: it takes \n,
      // \r, \t and \0, and a backslash before any other character as that
      // character. Only the double quote was escaped: a newline in the
      // string broke the line in two, and a backslash at its end made an
      // escape of the closing quote.
      const escapes: Record<string, string> = { "\\": "\\\\", '"': '\\"', "\n": "\\n", "\r": "\\r", "\t": "\\t", "\0": "\\0" };
      return `"${arg.value.replace(/[\\"\n\r\t\0]/g, (ch) => escapes[ch])}"`;
    }
    if (typeof arg.value === "number") {
      return this.formatNumber(arg.value);
    }
    const numVal = parseFloat(arg.value);
    if (!isNaN(numVal) && isFinite(numVal) && String(numVal) === arg.value) {
      return this.formatNumber(numVal);
    }
    return arg.value;
  }

  // -------------------------------------------------------------------------
  // Operand formatting
  // -------------------------------------------------------------------------

  formatOperand(op: Operand): string {
    switch (op.type) {
      case "register":
        return String(op.value);

      case "register-pair":
        return String(op.value);

      case "immediate":
        return this.formatImmediate(op);

      case "address":
        if (typeof op.value === "number") {
          return this.formatNumber(op.value);
        }
        return String(op.value);

      case "indirect":
        return this.formatIndirectOperand(op);

      case "indexed":
        return this.formatIndirectOperand(op);

      case "condition":
        return String(op.value);

      case "expression":
        return this.formatExpression(op);

      case "string":
        return `"${op.value}"`;

      default:
        return String(op.value);
    }
  }

  private formatImmediate(op: Operand): string {
    // For 6502/6800 style, immediates use # prefix
    const cpu = this.profile.cpu;
    const prefix = (cpu === "m6502" || cpu === "m6510" || cpu === "m6800") ? "#" : "";

    if (typeof op.value === "number") {
      return `${prefix}${this.formatNumber(op.value)}`;
    }
    // Expression/label
    return `${prefix}${op.value}`;
  }

  private formatExpression(op: Operand): string {
    // A bare symbol used as an address. It used to be prefixed with "#" for 6502/6800,
    // which was the converter's copy of the same conflation the parser had: `LDA MSG,X`
    // converted to `LDA #MSG,X`. Symbolic immediates arrive as `immediate` and are
    // handled by formatImmediate, which adds the "#".
    return String(op.value);
  }

  private formatIndirectOperand(op: Operand): string {
    const val = String(op.value);

    // The operand value from the parser is already in a form like "(HL)", "(0x4000)", "[HL]", "(addr),Y"
    // We need to reformat it for the target syntax

    // Check for 6502-style indirect indexed: (zp),Y or (zp,X)
    const indirIndexedMatch = val.match(/^\((.+)\),\s*([XY])$/i);
    if (indirIndexedMatch) {
      const inner = this.reformatIndirectInner(indirIndexedMatch[1]);
      return `(${inner}),${indirIndexedMatch[2].toUpperCase()}`;
    }

    const indexedIndirMatch = val.match(/^\((.+),\s*([XY])\)$/i);
    if (indexedIndirMatch) {
      const inner = this.reformatIndirectInner(indexedIndirMatch[1]);
      return `(${inner},${indexedIndirMatch[2].toUpperCase()})`;
    }

    // Check for bracket syntax [content]
    const bracketMatch = val.match(/^\[(.+)\]$/);
    if (bracketMatch) {
      const inner = this.reformatIndirectInner(bracketMatch[1]);
      return this.wrapIndirect(inner);
    }

    // Check for paren syntax (content)
    const parenMatch = val.match(/^\((.+)\)$/);
    if (parenMatch) {
      const inner = this.reformatIndirectInner(parenMatch[1]);
      return this.wrapIndirect(inner);
    }

    // Fallback — return as-is
    return val;
  }

  private reformatIndirectInner(content: string): string {
    const trimmed = content.trim();

    // Check for indexed: IX+d, IY+d, IX-d, IY-d
    const ixMatch = trimmed.match(/^(I[XY])\s*([+-]\s*\d+)?$/i);
    if (ixMatch) {
      const reg = ixMatch[1].toUpperCase();
      const disp = ixMatch[2] ? ixMatch[2].replace(/\s/g, "") : "";
      return `${reg}${disp}`;
    }

    // Try to parse as a number
    const numVal = this.tryParseNumber(trimmed);
    if (numVal !== null) {
      return this.formatNumber(numVal);
    }

    // Register name or label — pass through
    return trimmed.toUpperCase();
  }

  private wrapIndirect(content: string): string {
    if (this.profile.indirectSyntax === "brackets") {
      return `[${content}]`;
    }
    return `(${content})`;
  }

  // -------------------------------------------------------------------------
  // Number formatting
  // -------------------------------------------------------------------------

  formatNumber(value: number): string {
    if (value < 0) {
      return String(value);
    }

    const fmt = this.profile.hexFormats[0];
    if (!fmt) {
      return value.toString();
    }

    // Determine if value should be rendered as hex or decimal
    // Use hex for values > 9 or values that are "address-like"
    if (value <= 9) {
      return value.toString();
    }

    // Determine width based on value
    const is16bit = value > 0xFF;
    const width = is16bit ? 4 : 2;
    const hexStr = value.toString(16).toUpperCase().padStart(width, "0");

    if (fmt.suffix) {
      // H-suffix format: ensure starts with digit (e.g., 0FFH not FFH)
      const needsLeadingZero = hexStr[0] >= "A" && hexStr[0] <= "F";
      const prefix = needsLeadingZero ? "0" : "";
      return `${prefix}${hexStr}${fmt.suffix}`;
    }

    if (fmt.prefix) {
      return `${fmt.prefix}${hexStr}`;
    }

    return value.toString();
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  private tryParseNumber(str: string): number | null {
    // $FF
    if (str.startsWith("$")) {
      const n = parseInt(str.slice(1), 16);
      return isNaN(n) ? null : n;
    }
    // 0xFF
    if (str.startsWith("0x") || str.startsWith("0X")) {
      const n = parseInt(str.slice(2), 16);
      return isNaN(n) ? null : n;
    }
    // FFh / FFH
    if (/^[0-9][0-9A-Fa-f]*[hH]$/.test(str)) {
      const n = parseInt(str.slice(0, -1), 16);
      return isNaN(n) ? null : n;
    }
    // Pure decimal
    if (/^\d+$/.test(str)) {
      return parseInt(str, 10);
    }
    return null;
  }
}
