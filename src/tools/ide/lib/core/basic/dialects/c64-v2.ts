/**
 * Commodore 64 BASIC V2 dialect definition.
 *
 * BASIC V2 is Microsoft BASIC adapted for the C64.
 * Keywords are tokenized into single bytes (0x80-0xCB range).
 * Programs start at $0801 with the standard linked-list format.
 */

import type { BasicDialect } from "@/tools/ide/lib/types/basic";

const TOKEN_TABLE: [string, number][] = [
  // Statements
  ["END",     0x80],
  ["FOR",     0x81],
  ["NEXT",    0x82],
  ["DATA",    0x83],
  ["INPUT#",  0x84],
  ["INPUT",   0x85],
  ["DIM",     0x86],
  ["READ",    0x87],
  ["LET",     0x88],
  ["GOTO",    0x89],
  ["RUN",     0x8a],
  ["IF",      0x8b],
  ["RESTORE", 0x8c],
  ["GOSUB",   0x8d],
  ["RETURN",  0x8e],
  ["REM",     0x8f],
  ["STOP",    0x90],
  ["ON",      0x91],
  ["WAIT",    0x92],
  ["LOAD",    0x93],
  ["SAVE",    0x94],
  ["VERIFY",  0x95],
  ["DEF",     0x96],
  ["POKE",    0x97],
  ["PRINT#",  0x98],
  ["PRINT",   0x99],
  ["CONT",    0x9a],
  ["LIST",    0x9b],
  ["CLR",     0x9c],
  ["CMD",     0x9d],
  ["SYS",     0x9e],
  ["OPEN",    0x9f],
  ["CLOSE",   0xa0],
  ["GET",     0xa1],
  ["NEW",     0xa2],

  // Operators/keywords
  ["TAB(",    0xa3],
  ["TO",      0xa4],
  ["FN",      0xa5],
  ["SPC(",    0xa6],
  ["THEN",    0xa7],
  ["NOT",     0xa8],
  ["STEP",    0xa9],
  ["+",       0xaa],
  ["-",       0xab],
  ["*",       0xac],
  ["/",       0xad],
  ["^",       0xae],
  ["AND",     0xaf],
  ["OR",      0xb0],
  [">",       0xb1],
  ["=",       0xb2],
  ["<",       0xb3],

  // Functions
  ["SGN",     0xb4],
  ["INT",     0xb5],
  ["ABS",     0xb6],
  ["USR",     0xb7],
  ["FRE",     0xb8],
  ["POS",     0xb9],
  ["SQR",     0xba],
  ["RND",     0xbb],
  ["LOG",     0xbc],
  ["EXP",     0xbd],
  ["COS",     0xbe],
  ["SIN",     0xbf],
  ["TAN",     0xc0],
  ["ATN",     0xc1],
  ["PEEK",    0xc2],
  ["LEN",     0xc3],
  ["STR$",    0xc4],
  ["VAL",     0xc5],
  ["ASC",     0xc6],
  ["CHR$",    0xc7],
  ["LEFT$",   0xc8],
  ["RIGHT$",  0xc9],
  ["MID$",    0xca],
  ["GO",      0xcb],
];

const tokenMap = new Map<string, number>();
const untokenMap = new Map<number, string>();
for (const [kw, tok] of TOKEN_TABLE) {
  tokenMap.set(kw, tok);
  untokenMap.set(tok, kw);
}

const keywords = TOKEN_TABLE.filter(([, t]) => t <= 0xb3).map(([k]) => k);
const functions = TOKEN_TABLE.filter(([, t]) => t >= 0xb4).map(([k]) => k);

export const c64V2Dialect: BasicDialect = {
  id: "c64-v2",
  name: "Commodore 64 BASIC V2",

  tokenize: true,
  tokenMap,
  untokenMap,

  keywords,
  functions,

  programStartAddress: 0x0801,

  systemPointers: [
    { address: 0x002b, description: "Start of BASIC program", role: "program-start" },
    { address: 0x002d, description: "Start of variables", role: "program-end" },
    { address: 0x002f, description: "Start of arrays", role: "variable-start" },
    { address: 0x0031, description: "End of arrays", role: "variable-end" },
    { address: 0x0033, description: "Bottom of string storage", role: "string-space" },
  ],

  lineNumberRange: { min: 0, max: 63999 },

  currentLineNumberAddress: 0x0039, // CURLIN, $39/$3A: the line being run

  variableTablePointers: {
    startAddress: 0x002d, // VARTAB
    endAddress: 0x002f, // ARYTAB: the simple variables end where the arrays start
  },
  variableTableLayout: "c64-v2",

  abbreviations: new Map([
    ["?", "PRINT"],
  ]),

  // 61H to 7AH are graphics in the character set the machine starts in.
  capitalsOnly: true,

  // Keys the C64 has and ASCII has not: pi is a token, and the up arrow is
  // where ASCII has its caret, which is the power operator.
  characters: new Map([["π", 0xff], ["£", 0x5c], ["↑", 0x5e], ["←", 0x5f]]),
};
