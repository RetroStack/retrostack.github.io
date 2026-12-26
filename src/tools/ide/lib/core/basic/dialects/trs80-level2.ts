/**
 * TRS-80 Level II BASIC dialect definition.
 *
 * Level II BASIC is Microsoft BASIC for the TRS-80 Model 1/3/4.
 * Keywords are tokenized into single bytes (0x80-0xFF range).
 * Programs are stored as a linked list:
 *   [next-ptr 2B LE] [line-number 2B LE] [tokenized body] [0x00]
 * Program ends with a null next-pointer (0x00 0x00).
 */

import type { BasicDialect } from "@/tools/ide/lib/types/basic";

import { TRS80_LEVEL2_TOKEN_BY_KEYWORD } from "./trs80-level2-tokens";
/**
 * Complete TRS-80 Level II BASIC token table.
 * Source: TRS-80 Level II BASIC Reference Manual + ROM disassembly.
 *
 * Tokens 0x80-0xFB are keywords/operators/functions.
 * Order matters for greedy matching — longer keywords must be checked first.
 */
const TOKEN_TABLE: [string, number][] = [...TRS80_LEVEL2_TOKEN_BY_KEYWORD].map(
  ([kw, tok]) => [kw, tok],
);

// Build maps
const tokenMap = new Map<string, number>();
const untokenMap = new Map<number, string>();
for (const [kw, tok] of TOKEN_TABLE) {
  tokenMap.set(kw, tok);
  untokenMap.set(tok, kw);
}

// Sort keywords by length descending for greedy matching
const sortedKeywords = TOKEN_TABLE.map(([kw]) => kw).sort((a, b) => b.length - a.length);

// Separate into statement keywords and functions for syntax highlighting
// Boundaries follow the ROM layout: statements and operators run to 0xD6, functions
// from 0xD7 (SGN) to the end. These were tied to the old, shifted numbering.
const keywords = TOKEN_TABLE.filter(([, tok]) => tok <= 0xd6).map(([kw]) => kw);
const functions = TOKEN_TABLE.filter(([, tok]) => tok >= 0xd7).map(([kw]) => kw);

const abbreviations = new Map<string, string>([
  ["?", "PRINT"],
]);

/**
 * What the ROM's cruncher stores for these two, as it was seen to (the tests
 * type each into the ROM): an apostrophe is a colon, REM and its own token,
 * and ELSE has a colon put before it, one already there or not. LIST leaves
 * those colons out. An apostrophe used to be stored as a bare REM, which
 * after a statement is ?SN ERROR.
 */
const storedAs = new Map<string, number[]>([
  ["'", [0x3a, 0x93, 0xfb]],
  ["ELSE", [0x3a, 0x95]],
]);

export const trs80Level2Dialect: BasicDialect = {
  id: "trs80-l2",
  name: "TRS-80 Level II BASIC",

  tokenize: true,
  tokenMap,
  untokenMap,

  keywords,
  functions,

  programStartAddress: 0x42e9, // Default for 48KB system after Level II BASIC init

  systemPointers: [
    { address: 0x40a4, description: "Start of BASIC program", role: "program-start" },
    { address: 0x40f9, description: "Start of simple variables (end of program)", role: "program-end" },
    { address: 0x40fb, description: "Start of array variables", role: "variable-start" },
    { address: 0x40fd, description: "End of arrays / free memory", role: "variable-end" },
  ],

  lineNumberRange: { min: 0, max: 65529 },

  currentLineNumberAddress: 0x40a2, // the line being run; FFFFH while none is

  variableTablePointers: {
    startAddress: 0x40f9, // Start of simple variables
    endAddress: 0x40fb,   // End of simple variables / start of arrays
  },
  variableTableLayout: "trs80-level2",

  abbreviations,
  storedAs,
};

/** Sorted keywords for greedy tokenization (longest first) */
export const trs80Level2SortedKeywords = sortedKeywords;
