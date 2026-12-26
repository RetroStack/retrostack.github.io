/**
 * TRS-80 Level I BASIC dialect definition.
 *
 * Level I BASIC is based on Li-Chen Wang's Tiny BASIC.
 * Key difference from Level II: programs are NOT tokenized.
 * Lines are stored as plain ASCII in a linked-list format:
 *   [next-ptr 2B LE] [line-number 2B LE] [ASCII text of line body] [0x00]
 * Program ends with a null next-pointer (0x00 0x00).
 *
 * Level I has a much smaller keyword set (~26 keywords) and supports
 * only integer arithmetic (no floating point).
 */

import type { BasicDialect } from "@/tools/ide/lib/types/basic";

/** Level I BASIC keywords (for syntax highlighting — these are NOT tokenized) */
const KEYWORDS = [
  "CLS", "END", "FOR", "GOSUB", "GOTO", "IF", "INPUT", "LET",
  "LIST", "LOAD", "NEW", "NEXT", "PRINT", "REM", "RETURN",
  "RUN", "SAVE", "SET", "RESET", "STEP", "STOP", "THEN", "TO",
];

/** Level I BASIC functions */
const FUNCTIONS = [
  "ABS", "CHR$", "INT", "MEM", "POINT", "RND", "TAB", "USR",
];

export const trs80Level1Dialect: BasicDialect = {
  id: "trs80-l1",
  name: "TRS-80 Level I BASIC",

  tokenize: false,             // Programs stored as plain ASCII
  tokenMap: new Map(),         // Empty — no tokenization
  untokenMap: new Map(),       // Empty

  keywords: KEYWORDS,
  functions: FUNCTIONS,

  programStartAddress: 0x4200, // After Level I system area

  systemPointers: [
    { address: 0x40a4, description: "Start of BASIC program", role: "program-start" },
    { address: 0x40c8, description: "End of BASIC program", role: "program-end" },
  ],

  lineNumberRange: { min: 1, max: 32767 }, // Level I uses 16-bit signed line numbers

  currentLineNumberAddress: 0x40a2,

  // No variableTableLayout: Level I keeps A to Z in cells of their own, not in
  // a table between two pointers, so the debugger does not read them.
  variableTablePointers: {
    startAddress: 0x40c8,
    endAddress: 0x40ca,
  },

  abbreviations: new Map([
    ["?", "PRINT"],
  ]),
};
