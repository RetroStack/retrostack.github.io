/**
 * Assembler types — lexer, parser, code generator interfaces.
 */

import type { CpuType } from "./machine-config";
export type { CpuType } from "./machine-config";

export type TokenType =
  | "label"
  | "mnemonic"
  | "register"
  | "number"
  | "string"
  | "directive"
  | "operator"
  | "comma"
  | "lparen"
  | "rparen"
  | "lbracket"
  | "rbracket"
  | "colon"
  | "newline"
  | "comment"
  | "identifier"
  | "hash"
  | "dollar"
  | "plus"
  | "minus"
  | "star"
  | "eof";

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  col: number;
}

export type OperandType =
  | "register"
  | "register-pair"
  | "immediate"
  | "address"
  | "indirect"
  | "indexed"
  | "condition"
  | "expression"
  | "string";

export interface Operand {
  /**
   * For an indirect operand whose contents are a plain address rather than a register —
   * `(0x1234)`, `($8004)` — the numeric or symbolic value inside the parentheses.
   *
   * `value` stays the formatted string (`"(0X1234)"`) because the 6502 addressing-mode
   * detector and the converter both match on it. Without `inner`, the Z80 table's
   * `typeof value === "number"` guards for LD A,(nn) / IN A,(n) / OUT (n),A could never
   * be satisfied from parsed source, so those forms were unassemblable.
   */
  inner?: string | number;
  /**
   * For an indirect operand that is a register and something added to it —
   * `(IX+5)`, `(IY-SPR_X)` — what is added, sign included: a number where it
   * is written as one, otherwise the expression for codegen to resolve.
   */
  displacement?: string | number;
  type: OperandType;
  value: string | number;
  tokens: Token[];
}

/**
 * A directive argument, tagged so a string literal is distinguishable from an expression.
 * Without the tag, `DB "A"` and `DB "A-B"` were misclassified by a heuristic that guessed
 * from the text (length > 1, and "looks like an expression"), emitting a zero byte for a
 * one-character string and treating a hyphenated one as arithmetic.
 */
export type DirectiveArg =
  | { kind: "string"; value: string }
  /** `problem` is why the argument cannot be an expression at all: the directive is an error that says it. */
  | { kind: "expr"; value: string | number; problem?: string };

export interface ASTNode {
  type: "label" | "instruction" | "directive" | "comment" | "blank";
  label?: string;
  mnemonic?: string;
  operands?: Operand[];
  directive?: string;
  directiveArgs?: DirectiveArg[];
  line: number;
  comment?: string;
}

export interface SourceMapEntry {
  /** Source line number (1-based) */
  line: number;
  /** Address in output binary */
  address: number;
  /** Number of bytes generated */
  size: number;
}

export interface AssemblerError {
  message: string;
  line: number;
  col?: number;
  severity: "error" | "warning";
}

/** A stretch of assembled bytes, and the address it was assembled for. */
export interface ProgramSegment {
  address: number;
  bytes: Uint8Array;
}

export interface AssemblerResult {
  /** true if assembly succeeded with no errors */
  success: boolean;
  /** Every assembled byte, in the order the source wrote them */
  binary: Uint8Array;
  /** Where the program starts: the address of its first segment (its first ORG, or zero) */
  origin: number;
  /** The bytes by where they go: one segment for each ORG that code follows, in source order */
  segments: ProgramSegment[];
  /** Source line → address mapping */
  sourceMap: SourceMapEntry[];
  /** Symbol table: label → address */
  symbols: Map<string, number>;
  /** Errors and warnings */
  errors: AssemblerError[];
  /** Which CPU this was assembled for */
  cpu: CpuType;
  /** Assembly listing (address + bytes + source per line) */
  listing?: string;
}

export type SyntaxVariant =
  | "z80-zilog"
  | "z80-edtasm"
  | "z80-tdl"
  | "z80-modern"
  | "z80-sjasm"
  | "z80-tasm"
  | "i8080-intel"
  | "i8085-intel"
  | "m6502-standard"
  | "m6502-ca65"
  | "m6502-dasm"
  | "m6502-merlin"
  | "m6800-motorola"
  | "m6800-as";

export interface SyntaxProfile {
  /** Variant name */
  variant: SyntaxVariant;
  /** Human-readable label for UI display (e.g. "Zilog", "Modern") */
  label: string;
  /** CPU this syntax targets */
  cpu: CpuType;
  /** Comment prefix characters (e.g. [";"] for Z80, [";"] for 6502) */
  commentPrefixes: string[];
  /** Directive prefix (e.g. "." for .ORG or none for ORG) */
  directivePrefix: string;
  /** Hex number formats: { prefix?: string, suffix?: string } */
  hexFormats: { prefix?: string; suffix?: string }[];
  /** Binary number formats */
  binFormats: { prefix?: string; suffix?: string }[];
  /** Label requires colon suffix? */
  labelRequiresColon: boolean;
  /** Indirect addressing syntax: "parens" for (HL), "brackets" for [HL] */
  indirectSyntax: "parens" | "brackets";
  /** Byte order for 16-bit values (default: "little") */
  endianness?: "little" | "big";
  /** Known register names for this CPU/syntax (uppercase).
   *  When set, the parser tags matching identifiers as "register"
   *  and all others as "expression" (potential label/symbol). */
  registerNames: string[];
}
