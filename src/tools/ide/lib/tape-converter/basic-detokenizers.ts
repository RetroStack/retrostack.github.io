/**
 * BASIC program detokenizers for nine dialects.
 *
 * Each detokenizer:
 *   - detect(data): checks if what a tape decoded to holds a program of its dialect
 *   - detokenize(data): converts tokenized bytes to readable listing text
 *
 * Supported dialects:
 *   1. TRS-80 Level II BASIC
 *   2. ZX Spectrum BASIC
 *   3. Commodore BASIC 2.0 (C64, VIC-20)
 *   4. Applesoft BASIC (Apple II)
 *   5. MSX BASIC
 *   6. BBC BASIC
 *   7. Color BASIC (CoCo)
 *   8. Dragon BASIC
 *   9. BASICODE (plain ASCII, no tokens)
 *
 * (Atari BASIC and TI BASIC were listed here and have never been in the table below.)
 *
 * What a tape decodes to is not a bare program: a machine writes a header of
 * its own before one, and some cut it into blocks. Each dialect steps over
 * its machine's: see `trs80Start`, `msxStart` and `bbcTapeFile`.
 *
 * Table sources (none of these tables has a ROM oracle in the repo, unlike the TRS-80 one):
 *   - BBC BASIC II tokens: mdfs.net/Docs/Comp/BBCBasic/Tokens (matches the Acorn ROM).
 *   - MSX-BASIC tokens: MSX2 Technical Handbook §2, table 2.20 ("List of intermediate
 *     codes"); numeric constants and the real-number layout per the Math-Pack appendix.
 */

import type { BasicDetokenizer } from "./types";

import { TRS80_LEVEL2_KEYWORD_BY_TOKEN } from "@/tools/ide/lib/core/basic/dialects/trs80-level2-tokens";
import { crc16 } from "@/tools/ide/lib/core/emulator/disk/crc";
// ─── Token tables ─────────────────────────────────────────────────

// Derived from the ROM-extracted table, so the tokenizer and detokenizer cannot drift.
const TRS80_TOKENS: Record<number, string> = Object.fromEntries(
  TRS80_LEVEL2_KEYWORD_BY_TOKEN,
);

const C64_TOKENS: Record<number, string> = {
  0x80: "END", 0x81: "FOR", 0x82: "NEXT", 0x83: "DATA", 0x84: "INPUT#",
  0x85: "INPUT", 0x86: "DIM", 0x87: "READ", 0x88: "LET", 0x89: "GOTO",
  0x8A: "RUN", 0x8B: "IF", 0x8C: "RESTORE", 0x8D: "GOSUB", 0x8E: "RETURN",
  0x8F: "REM", 0x90: "STOP", 0x91: "ON", 0x92: "WAIT", 0x93: "LOAD",
  0x94: "SAVE", 0x95: "VERIFY", 0x96: "DEF", 0x97: "POKE", 0x98: "PRINT#",
  0x99: "PRINT", 0x9A: "CONT", 0x9B: "LIST", 0x9C: "CLR", 0x9D: "CMD",
  0x9E: "SYS", 0x9F: "OPEN", 0xA0: "CLOSE", 0xA1: "GET", 0xA2: "NEW",
  0xA3: "TAB(", 0xA4: "TO", 0xA5: "FN", 0xA6: "SPC(", 0xA7: "THEN",
  0xA8: "NOT", 0xA9: "STEP", 0xAA: "+", 0xAB: "-", 0xAC: "*",
  0xAD: "/", 0xAE: "^", 0xAF: "AND", 0xB0: "OR", 0xB1: ">",
  0xB2: "=", 0xB3: "<", 0xB4: "SGN", 0xB5: "INT", 0xB6: "ABS",
  0xB7: "USR", 0xB8: "FRE", 0xB9: "POS", 0xBA: "SQR", 0xBB: "RND",
  0xBC: "LOG", 0xBD: "EXP", 0xBE: "COS", 0xBF: "SIN", 0xC0: "TAN",
  0xC1: "ATN", 0xC2: "PEEK", 0xC3: "LEN", 0xC4: "STR$", 0xC5: "VAL",
  0xC6: "ASC", 0xC7: "CHR$", 0xC8: "LEFT$", 0xC9: "RIGHT$", 0xCA: "MID$",
  0xCB: "GO",
};

const APPLESOFT_TOKENS: Record<number, string> = {
  0x80: "END", 0x81: "FOR", 0x82: "NEXT", 0x83: "DATA", 0x84: "INPUT",
  0x85: "DEL", 0x86: "DIM", 0x87: "READ", 0x88: "GR", 0x89: "TEXT",
  0x8A: "PR#", 0x8B: "IN#", 0x8C: "CALL", 0x8D: "PLOT", 0x8E: "HLIN",
  0x8F: "VLIN", 0x90: "HGR2", 0x91: "HGR", 0x92: "HCOLOR=", 0x93: "HPLOT",
  0x94: "DRAW", 0x95: "XDRAW", 0x96: "HTAB", 0x97: "HOME", 0x98: "ROT=",
  0x99: "SCALE=", 0x9A: "SHLOAD", 0x9B: "TRACE", 0x9C: "NOTRACE", 0x9D: "NORMAL",
  0x9E: "INVERSE", 0x9F: "FLASH", 0xA0: "COLOR=", 0xA1: "POP", 0xA2: "VTAB",
  0xA3: "HIMEM:", 0xA4: "LOMEM:", 0xA5: "ONERR", 0xA6: "RESUME", 0xA7: "RECALL",
  0xA8: "STORE", 0xA9: "SPEED=", 0xAA: "LET", 0xAB: "GOTO", 0xAC: "RUN",
  0xAD: "IF", 0xAE: "RESTORE", 0xAF: "&", 0xB0: "GOSUB", 0xB1: "RETURN",
  0xB2: "REM", 0xB3: "STOP", 0xB4: "ON", 0xB5: "WAIT", 0xB6: "LOAD",
  0xB7: "SAVE", 0xB8: "DEF", 0xB9: "POKE", 0xBA: "PRINT", 0xBB: "CONT",
  0xBC: "LIST", 0xBD: "CLEAR", 0xBE: "GET", 0xBF: "NEW", 0xC0: "TAB(",
  0xC1: "TO", 0xC2: "FN", 0xC3: "SPC(", 0xC4: "THEN", 0xC5: "AT",
  0xC6: "NOT", 0xC7: "STEP", 0xC8: "+", 0xC9: "-", 0xCA: "*",
  0xCB: "/", 0xCC: "^", 0xCD: "AND", 0xCE: "OR", 0xCF: ">",
  0xD0: "=", 0xD1: "<", 0xD2: "SGN", 0xD3: "INT", 0xD4: "ABS",
  0xD5: "USR", 0xD6: "FRE", 0xD7: "SCRN(", 0xD8: "PDL", 0xD9: "POS",
  0xDA: "SQR", 0xDB: "RND", 0xDC: "LOG", 0xDD: "EXP", 0xDE: "COS",
  0xDF: "SIN", 0xE0: "TAN", 0xE1: "ATN", 0xE2: "PEEK", 0xE3: "LEN",
  0xE4: "STR$", 0xE5: "VAL", 0xE6: "ASC", 0xE7: "CHR$", 0xE8: "LEFT$",
  0xE9: "RIGHT$", 0xEA: "MID$",
};

const SPECTRUM_TOKENS: Record<number, string> = {
  0xA5: "RND", 0xA6: "INKEY$", 0xA7: "PI", 0xA8: "FN", 0xA9: "POINT",
  0xAA: "SCREEN$", 0xAB: "ATTR", 0xAC: "AT", 0xAD: "TAB", 0xAE: "VAL$",
  0xAF: "CODE", 0xB0: "VAL", 0xB1: "LEN", 0xB2: "SIN", 0xB3: "COS",
  0xB4: "TAN", 0xB5: "ASN", 0xB6: "ACS", 0xB7: "ATN", 0xB8: "LN",
  0xB9: "EXP", 0xBA: "INT", 0xBB: "SQR", 0xBC: "SGN", 0xBD: "ABS",
  0xBE: "PEEK", 0xBF: "IN", 0xC0: "USR", 0xC1: "STR$", 0xC2: "CHR$",
  0xC3: "NOT", 0xC4: "BIN", 0xC5: "OR", 0xC6: "AND", 0xC7: "<=",
  0xC8: ">=", 0xC9: "<>", 0xCA: "LINE", 0xCB: "THEN", 0xCC: "TO",
  0xCD: "STEP", 0xCE: "DEF FN", 0xCF: "CAT", 0xD0: "FORMAT", 0xD1: "MOVE",
  0xD2: "ERASE", 0xD3: "OPEN #", 0xD4: "CLOSE #", 0xD5: "MERGE", 0xD6: "VERIFY",
  0xD7: "BEEP", 0xD8: "CIRCLE", 0xD9: "INK", 0xDA: "PAPER", 0xDB: "FLASH",
  0xDC: "BRIGHT", 0xDD: "INVERSE", 0xDE: "OVER", 0xDF: "OUT", 0xE0: "LPRINT",
  0xE1: "LLIST", 0xE2: "STOP", 0xE3: "READ", 0xE4: "DATA", 0xE5: "RESTORE",
  0xE6: "NEW", 0xE7: "BORDER", 0xE8: "CONTINUE", 0xE9: "DIM", 0xEA: "REM",
  0xEB: "FOR", 0xEC: "GO TO", 0xED: "GO SUB", 0xEE: "INPUT", 0xEF: "LOAD",
  0xF0: "LIST", 0xF1: "LET", 0xF2: "PAUSE", 0xF3: "NEXT", 0xF4: "POKE",
  0xF5: "PRINT", 0xF6: "PLOT", 0xF7: "RUN", 0xF8: "SAVE", 0xF9: "RANDOMIZE",
  0xFA: "IF", 0xFB: "CLS", 0xFC: "DRAW", 0xFD: "CLEAR", 0xFE: "RETURN",
  0xFF: "COPY",
};

/**
 * BBC BASIC II. 0x8F–0x93 are the function (read) forms of PTR/PAGE/TIME/LOMEM/HIMEM and
 * 0xCF–0xD3 the statement (write) forms; 0x8D introduces a three-byte encoded line number
 * (see decodeBbcLineNumber); 0xCE is EDIT (BASIC IV, unassigned in II).
 */
export const BBC_TOKENS: Record<number, string> = {
  0x80: "AND", 0x81: "DIV", 0x82: "EOR", 0x83: "MOD", 0x84: "OR",
  0x85: "ERROR", 0x86: "LINE", 0x87: "OFF", 0x88: "STEP", 0x89: "SPC",
  0x8A: "TAB(", 0x8B: "ELSE", 0x8C: "THEN", 0x8E: "OPENIN", 0x8F: "PTR",
  0x90: "PAGE", 0x91: "TIME", 0x92: "LOMEM", 0x93: "HIMEM", 0x94: "ABS",
  0x95: "ACS", 0x96: "ADVAL", 0x97: "ASC", 0x98: "ASN", 0x99: "ATN",
  0x9A: "BGET", 0x9B: "COS", 0x9C: "COUNT", 0x9D: "DEG", 0x9E: "ERL",
  0x9F: "ERR", 0xA0: "EVAL", 0xA1: "EXP", 0xA2: "EXT", 0xA3: "FALSE",
  0xA4: "FN", 0xA5: "GET", 0xA6: "INKEY", 0xA7: "INSTR(", 0xA8: "INT",
  0xA9: "LEN", 0xAA: "LN", 0xAB: "LOG", 0xAC: "NOT", 0xAD: "OPENUP",
  0xAE: "OPENOUT", 0xAF: "PI", 0xB0: "POINT(", 0xB1: "POS", 0xB2: "RAD",
  0xB3: "RND", 0xB4: "SGN", 0xB5: "SIN", 0xB6: "SQR", 0xB7: "TAN",
  0xB8: "TO", 0xB9: "TRUE", 0xBA: "USR", 0xBB: "VAL", 0xBC: "VPOS",
  0xBD: "CHR$", 0xBE: "GET$", 0xBF: "INKEY$", 0xC0: "LEFT$(", 0xC1: "MID$(",
  0xC2: "RIGHT$(", 0xC3: "STR$", 0xC4: "STRING$(", 0xC5: "EOF", 0xC6: "AUTO",
  0xC7: "DELETE", 0xC8: "LOAD", 0xC9: "LIST", 0xCA: "NEW", 0xCB: "OLD",
  0xCC: "RENUMBER", 0xCD: "SAVE", 0xCE: "EDIT", 0xCF: "PTR", 0xD0: "PAGE",
  0xD1: "TIME", 0xD2: "LOMEM", 0xD3: "HIMEM", 0xD4: "SOUND", 0xD5: "BPUT",
  0xD6: "CALL", 0xD7: "CHAIN", 0xD8: "CLEAR", 0xD9: "CLOSE", 0xDA: "CLG",
  0xDB: "CLS", 0xDC: "DATA", 0xDD: "DEF", 0xDE: "DIM", 0xDF: "DRAW",
  0xE0: "END", 0xE1: "ENDPROC", 0xE2: "ENVELOPE", 0xE3: "FOR", 0xE4: "GOSUB",
  0xE5: "GOTO", 0xE6: "GCOL", 0xE7: "IF", 0xE8: "INPUT", 0xE9: "LET",
  0xEA: "LOCAL", 0xEB: "MODE", 0xEC: "MOVE", 0xED: "NEXT", 0xEE: "ON",
  0xEF: "VDU", 0xF0: "PLOT", 0xF1: "PRINT", 0xF2: "PROC", 0xF3: "READ",
  0xF4: "REM", 0xF5: "REPEAT", 0xF6: "REPORT", 0xF7: "RESTORE", 0xF8: "RETURN",
  0xF9: "RUN", 0xFA: "STOP", 0xFB: "COLOUR", 0xFC: "TRACE", 0xFD: "UNTIL",
  0xFE: "WIDTH", 0xFF: "OSCLI",
};

/** MSX-BASIC single-byte tokens. 0xE6 is the apostrophe marker that follows `:REM`. */
export const MSX_TOKENS: Record<number, string> = {
  0x81: "END", 0x82: "FOR", 0x83: "NEXT", 0x84: "DATA", 0x85: "INPUT",
  0x86: "DIM", 0x87: "READ", 0x88: "LET", 0x89: "GOTO", 0x8A: "RUN",
  0x8B: "IF", 0x8C: "RESTORE", 0x8D: "GOSUB", 0x8E: "RETURN", 0x8F: "REM",
  0x90: "STOP", 0x91: "PRINT", 0x92: "CLEAR", 0x93: "LIST", 0x94: "NEW",
  0x95: "ON", 0x96: "WAIT", 0x97: "DEF", 0x98: "POKE", 0x99: "CONT",
  0x9A: "CSAVE", 0x9B: "CLOAD", 0x9C: "OUT", 0x9D: "LPRINT", 0x9E: "LLIST",
  0x9F: "CLS", 0xA0: "WIDTH", 0xA1: "ELSE", 0xA2: "TRON", 0xA3: "TROFF",
  0xA4: "SWAP", 0xA5: "ERASE", 0xA6: "ERROR", 0xA7: "RESUME", 0xA8: "DELETE",
  0xA9: "AUTO", 0xAA: "RENUM", 0xAB: "DEFSTR", 0xAC: "DEFINT", 0xAD: "DEFSNG",
  0xAE: "DEFDBL", 0xAF: "LINE", 0xB0: "OPEN", 0xB1: "FIELD", 0xB2: "GET",
  0xB3: "PUT", 0xB4: "CLOSE", 0xB5: "LOAD", 0xB6: "MERGE", 0xB7: "FILES",
  0xB8: "LSET", 0xB9: "RSET", 0xBA: "SAVE", 0xBB: "LFILES", 0xBC: "CIRCLE",
  0xBD: "COLOR", 0xBE: "DRAW", 0xBF: "PAINT", 0xC0: "BEEP", 0xC1: "PLAY",
  0xC2: "PSET", 0xC3: "PRESET", 0xC4: "SOUND", 0xC5: "SCREEN", 0xC6: "VPOKE",
  0xC7: "SPRITE", 0xC8: "VDP", 0xC9: "BASE", 0xCA: "CALL", 0xCB: "TIME",
  0xCC: "KEY", 0xCD: "MAX", 0xCE: "MOTOR", 0xCF: "BLOAD", 0xD0: "BSAVE",
  0xD1: "DSKO$", 0xD2: "SET", 0xD3: "NAME", 0xD4: "KILL", 0xD5: "IPL",
  0xD6: "COPY", 0xD7: "CMD", 0xD8: "LOCATE", 0xD9: "TO", 0xDA: "THEN",
  0xDB: "TAB(", 0xDC: "STEP", 0xDD: "USR", 0xDE: "FN", 0xDF: "SPC(",
  0xE0: "NOT", 0xE1: "ERL", 0xE2: "ERR", 0xE3: "STRING$", 0xE4: "USING",
  0xE5: "INSTR", 0xE6: "'", 0xE7: "VARPTR", 0xE8: "CSRLIN", 0xE9: "ATTR$",
  0xEA: "DSKI$", 0xEB: "OFF", 0xEC: "INKEY$", 0xED: "POINT", 0xEE: ">",
  0xEF: "=", 0xF0: "<", 0xF1: "+", 0xF2: "-", 0xF3: "*",
  0xF4: "/", 0xF5: "^", 0xF6: "AND", 0xF7: "OR", 0xF8: "XOR",
  0xF9: "EQV", 0xFA: "IMP", 0xFB: "MOD", 0xFC: "\\",
};

/** MSX-BASIC functions: two-byte tokens introduced by 0xFF. */
export const MSX_EXTENDED_TOKENS: Record<number, string> = {
  0x81: "LEFT$", 0x82: "RIGHT$", 0x83: "MID$", 0x84: "SGN", 0x85: "INT",
  0x86: "ABS", 0x87: "SQR", 0x88: "RND", 0x89: "SIN", 0x8A: "LOG",
  0x8B: "EXP", 0x8C: "COS", 0x8D: "TAN", 0x8E: "ATN", 0x8F: "FRE",
  0x90: "INP", 0x91: "POS", 0x92: "LEN", 0x93: "STR$", 0x94: "VAL",
  0x95: "ASC", 0x96: "CHR$", 0x97: "PEEK", 0x98: "VPEEK", 0x99: "SPACE$",
  0x9A: "OCT$", 0x9B: "HEX$", 0x9C: "LPOS", 0x9D: "BIN$", 0x9E: "CINT",
  0x9F: "CSNG", 0xA0: "CDBL", 0xA1: "FIX", 0xA2: "STICK", 0xA3: "STRIG",
  0xA4: "PDL", 0xA5: "PAD", 0xA6: "DSKF", 0xA7: "FPOS", 0xA8: "CVI",
  0xA9: "CVS", 0xAA: "CVD", 0xAB: "EOF", 0xAC: "LOC", 0xAD: "LOF",
  0xAE: "MKI$", 0xAF: "MKS$", 0xB0: "MKD$",
};

/** Token names in order, as a table from `first` up. */
function tokenTable(first: number, names: string): Record<number, string> {
  return Object.fromEntries(names.split(" ").map((name, index) => [first + index, name]));
}

// The CoCo's and the Dragon's tables, in the order MAME's imgtool lists them
// (src/tools/imgtool/filtbas.cpp). Statements are one byte from 80; functions
// are FF and a second byte from 80. The two machines share the words and not
// the order: the Dragon has LET at 8E and DEF at 98, and its operators come
// after its graphics statements.

/** Color BASIC, then Extended (from B5), Disk (from CE) and the CoCo 3's (from E2). */
const COCO_TOKENS = tokenTable(0x80,
  "FOR GO REM ' ELSE IF DATA PRINT ON INPUT END NEXT DIM READ RUN RESTORE " +
  "RETURN STOP POKE CONT LIST CLEAR NEW CLOAD CSAVE OPEN CLOSE LLIST SET RESET CLS MOTOR " +
  "SOUND AUDIO EXEC SKIPF TAB( TO SUB THEN NOT STEP OFF + - * / ^ " +
  "AND OR > = < DEL EDIT TRON TROFF DEF LET LINE PCLS PSET PRESET SCREEN " +
  "PCLEAR COLOR CIRCLE PAINT GET PUT DRAW PCOPY PMODE PLAY DLOAD RENUM FN USING DIR DRIVE " +
  "FIELD FILES KILL LOAD LSET MERGE RENAME RSET SAVE WRITE VERIFY UNLOAD DSKINI BACKUP COPY DSKI$ " +
  "DSKO$ DOS WIDTH PALETTE HSCREEN LPOKE HCLS HCOLOR HPAINT HCIRCLE HLINE HGET HPUT HBUFF HPRINT ERR " +
  "BRK LOCATE HSTAT HSET HRESET HDRAW CMP RGB ATTR");

const COCO_FUNCTIONS = tokenTable(0x80,
  "SGN INT ABS USR RND SIN PEEK LEN STR$ VAL ASC CHR$ EOF JOYSTK LEFT$ RIGHT$ " +
  "MID$ POINT INKEY$ MEM ATN COS TAN EXP FIX LOG POS SQR HEX$ VARPTR INSTR TIMER " +
  "PPOINT STRING$ CVN FREE LOC LOF MKN$ AS LPEEK BUTTON HPOINT ERNO ERLIN");

const DRAGON_TOKENS = tokenTable(0x80,
  "FOR GO REM ' ELSE IF DATA PRINT ON INPUT END NEXT DIM READ LET RUN " +
  "RESTORE RETURN STOP POKE CONT LIST CLEAR NEW DEF CLOAD CSAVE OPEN CLOSE LLIST SET RESET " +
  "CLS MOTOR SOUND AUDIO EXEC SKIPF DEL EDIT TRON TROFF LINE PCLS PSET PRESET SCREEN PCLEAR " +
  "COLOR CIRCLE PAINT GET PUT DRAW PCOPY PMODE PLAY DLOAD RENUM TAB( TO SUB FN THEN " +
  "NOT STEP OFF + - * / ^ AND OR > = < USING AUTO BACKUP " +
  "BEEP BOOT CHAIN COPY CREATE DIR DRIVE DSKINIT FREAD FWRITE ERROR KILL LOAD MERGE PROTECT WAIT " +
  "RENAME SAVE SREAD SWRITE VERIFY FROM FLREAD SWAP");

const DRAGON_FUNCTIONS = tokenTable(0x80,
  "SGN INT ABS POS RND SQR LOG EXP SIN COS TAN ATN PEEK LEN STR$ VAL " +
  "ASC CHR$ EOF JOYSTK FIX HEX$ LEFT$ RIGHT$ MID$ POINT INKEY$ MEM VARPTR INSTR TIMER PPOINT " +
  "STRING$ USR LOF FREE ERL ERR HIMEM LOC FRE$");

/** "=" on each machine: the one token every program has, and where the two tables part. */
const COCO_EQUALS = 0xb3;
const DRAGON_EQUALS = 0xcb;

/** Whether this starts like a 6809 program: a next-line address in RAM and a line number, both high byte first. */
function isColorBasicProgram(data: Uint8Array): boolean {
  if (data.length < 6) return false;
  const nextLine = (data[0] << 8) | data[1];
  const lineNum = (data[2] << 8) | data[3];
  return nextLine > 0 && nextLine < 0x8000 && lineNum < 64000;
}

/**
 * Whether a 6809 program is a Dragon's and not a CoCo's. Nothing in the
 * program says; its equals signs do. A Dragon's is CB, which on a CoCo is
 * RENUM; a CoCo's is B3, which on a Dragon is GET. Whichever there is more of,
 * outside quotes and remarks, is the equals sign.
 */
function isDragonProgram(data: Uint8Array): boolean {
  let coco = 0;
  let dragon = 0;
  let pos = 0;
  while (pos + 4 <= data.length && (data[pos] | data[pos + 1]) !== 0) {
    pos += 4;
    let inQuote = false;
    let inRem = false;
    for (; pos < data.length && data[pos] !== 0x00; pos++) {
      const byte = data[pos];
      if (inRem) continue;
      if (byte === 0x22) inQuote = !inQuote;
      else if (inQuote) continue;
      else if (byte === 0xff) pos++; // a function: its second byte is no statement
      else if (byte === 0x82 || byte === 0x83) inRem = true; // REM and ', the same on both
      else if (byte === COCO_EQUALS) coco++;
      else if (byte === DRAGON_EQUALS) dragon++;
    }
    pos++;
  }
  return dragon > coco;
}

// ─── Microsoft BASIC structure decoder (shared by TRS-80, C64, Applesoft, CoCo, MSX) ──

/** Dialect extensions to the shared Microsoft BASIC line structure. */
export interface MsBasicOptions {
  /** Two-byte tokens introduced by 0xFF (MSX, CoCo and Dragon functions). */
  extendedTokens?: Record<number, string>;
  /** Decode the 0x0B–0x1F embedded numeric constants (MSX / GW-BASIC style). */
  numericLiterals?: boolean;
  /** Token that marks `'` after `:REM` (0xE6 on MSX, 0xFB on Level II); the `:REM` is folded into the `'`. */
  apostropheToken?: number;
  /** ELSE's token, where the ROM puts a colon before it that its LIST leaves out (0x95 on Level II). */
  elseToken?: number;
}

/**
 * Decode a Math-Pack real: sign in bit 7 and excess-64 exponent in bits 0–6 of the first
 * byte, then BCD mantissa digits, value = 0.d1d2… × 10^exponent.
 */
function decodeMsxReal(bytes: Uint8Array): string {
  if (bytes[0] === 0) return "0";
  const negative = (bytes[0] & 0x80) !== 0;
  const exponent = (bytes[0] & 0x7f) - 64;
  let digits = "";
  for (let i = 1; i < bytes.length; i++) {
    digits += (bytes[i] >> 4).toString() + (bytes[i] & 0x0f).toString();
  }
  let text: string;
  if (exponent <= 0) {
    text = "0." + "0".repeat(-exponent) + digits;
  } else if (exponent >= digits.length) {
    text = digits + "0".repeat(exponent - digits.length);
  } else {
    text = digits.slice(0, exponent) + "." + digits.slice(exponent);
  }
  if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
  return (negative ? "-" : "") + text;
}

/** Decode one embedded numeric constant; `size` counts the prefix byte. */
function decodeMsxNumber(data: Uint8Array, pos: number): { text: string; size: number } | null {
  const prefix = data[pos];
  const word = () => data[pos + 1] | (data[pos + 2] << 8);
  if (prefix >= 0x11 && prefix <= 0x1a) return { text: String(prefix - 0x11), size: 1 };
  switch (prefix) {
    case 0x0b: return { text: "&O" + word().toString(8), size: 3 };
    case 0x0c: return { text: "&H" + word().toString(16).toUpperCase(), size: 3 };
    case 0x0d: // line pointer (a program that has been RUN) — render the address it holds
    case 0x0e: // line number
    case 0x1c: // two-byte integer
      return { text: String(word()), size: 3 };
    case 0x0f: return { text: String(data[pos + 1]), size: 2 };
    case 0x1d: return { text: decodeMsxReal(data.subarray(pos + 1, pos + 5)), size: 5 };
    case 0x1f: return { text: decodeMsxReal(data.subarray(pos + 1, pos + 9)), size: 9 };
    default: return null;
  }
}

export function decodeMsBasic(
  data: Uint8Array,
  tokens: Record<number, string>,
  startOffset: number,
  littleEndianLineNum: boolean,
  options: MsBasicOptions = {},
): string {
  const lines: string[] = [];
  let pos = startOffset;

  while (pos + 4 <= data.length) {
    // Next line pointer (2 bytes) — 0x0000 = end of program
    const nextLine = data[pos] | (data[pos + 1] << 8);
    if (nextLine === 0) break;

    // Line number (2 bytes). Both arms of this read it low byte first, so a
    // 6809 program's line 10 was listed as 2560.
    const lineNum = littleEndianLineNum
      ? (data[pos + 2] | (data[pos + 3] << 8))
      : ((data[pos + 2] << 8) | data[pos + 3]);

    pos += 4;
    let line = `${lineNum} `;
    let inQuote = false;
    let inRem = false;

    while (pos < data.length && data[pos] !== 0x00) {
      const byte = data[pos];

      if (byte === options.apostropheToken && line.endsWith(":REM")) {
        line = line.slice(0, -4) + "'";
        inRem = true;
        pos++;
        continue;
      }

      if (inRem || inQuote) {
        line += byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : `?`;
        if (byte === 0x22 && inQuote) inQuote = false;
      } else if (byte === 0x22) {
        line += '"';
        inQuote = true;
      } else if (byte === 0xff && options.extendedTokens && options.extendedTokens[data[pos + 1]]) {
        line += options.extendedTokens[data[pos + 1]];
        pos += 2;
        continue;
      } else if (options.numericLiterals && byte >= 0x0b && byte <= 0x1f) {
        const num = decodeMsxNumber(data, pos);
        if (num) {
          line += num.text;
          pos += num.size;
          continue;
        }
        line += `{${byte.toString(16).padStart(2, "0")}}`;
      } else if (byte >= 0x80 && tokens[byte]) {
        const keyword = tokens[byte];
        if (byte === options.elseToken && line.endsWith(":")) line = line.slice(0, -1);
        line += keyword;
        if (keyword === "REM" || keyword === "'") inRem = true;
      } else if (byte >= 0x20 && byte <= 0x7e) {
        line += String.fromCharCode(byte);
      } else {
        line += `{${byte.toString(16).padStart(2, "0")}}`;
      }
      pos++;
    }
    pos++; // skip 0x00 terminator

    lines.push(line);
    inRem = false;
  }

  return lines.join("\n");
}

// ─── ZX Spectrum BASIC decoder ──

function decodeSpectrumBasic(data: Uint8Array): string {
  const lines: string[] = [];
  let pos = 0;

  while (pos + 4 <= data.length) {
    // Line number (big-endian)
    const lineNum = (data[pos] << 8) | data[pos + 1];
    if (lineNum >= 10000 && pos > 0) break; // Likely past BASIC area

    const lineLen = data[pos + 2] | (data[pos + 3] << 8);
    pos += 4;

    if (lineLen === 0 || pos + lineLen > data.length) break;

    let line = `${lineNum} `;
    const lineEnd = pos + lineLen;

    while (pos < lineEnd) {
      const byte = data[pos];

      if (byte === 0x0e) {
        // Hidden 5-byte number representation — skip
        pos += 6;
        continue;
      } else if (byte === 0x0d) {
        // End of line
        pos++;
        break;
      } else if (byte >= 0xa5 && SPECTRUM_TOKENS[byte]) {
        line += " " + SPECTRUM_TOKENS[byte] + " ";
      } else if (byte >= 0x20 && byte <= 0x7f) {
        line += String.fromCharCode(byte);
      } else {
        // Control codes / block graphics
        line += `{${byte.toString(16).padStart(2, "0")}}`;
      }
      pos++;
    }

    lines.push(line.trimEnd());
  }

  return lines.join("\n");
}

// ─── BBC BASIC decoder ──

/**
 * The three bytes after token 0x8D hold a line number (GOTO/GOSUB/RESTORE targets): the
 * first byte carries the top two bits of each of the other two, XORed with 0x54 so every
 * byte stays printable. `GOTO 10` is `8D 54 4A 40`.
 */
function decodeBbcLineNumber(b1: number, b2: number, b3: number): number {
  const lo = ((b1 << 2) & 0xc0) ^ b2;
  const hi = ((b1 << 4) & 0xc0) ^ b3;
  return ((hi << 8) | lo) & 0xffff;
}

/**
 * Each line is CR, line number (big-endian), a length byte counting the whole line
 * including those four bytes, then the tokenised body. `0D FF` ends the program.
 */
export function decodeBbcBasic(data: Uint8Array): string {
  const lines: string[] = [];
  let pos = 0;

  while (pos + 1 < data.length) {
    if (data[pos] !== 0x0d) break; // Lines start with CR
    if (data[pos + 1] === 0xff) break; // End marker
    if (pos + 4 > data.length) break;

    const lineNum = (data[pos + 1] << 8) | data[pos + 2];
    // The length counts these four header bytes, so anything under four is
    // not a line. It would also put the next line at or before this one, and
    // the same bytes would be listed until memory ran out.
    if (data[pos + 3] < 4) break;
    const lineEnd = pos + data[pos + 3];
    pos += 4;

    let line = `${lineNum} `;
    let inQuote = false;
    let inRem = false;

    while (pos < lineEnd && pos < data.length) {
      const byte = data[pos];
      if (inRem || inQuote) {
        if (byte >= 0x20 && byte <= 0x7e) line += String.fromCharCode(byte);
        if (byte === 0x22 && inQuote) inQuote = false;
      } else if (byte === 0x22) {
        line += '"';
        inQuote = true;
      } else if (byte === 0x8d && pos + 3 < data.length) {
        line += decodeBbcLineNumber(data[pos + 1], data[pos + 2], data[pos + 3]);
        pos += 4;
        continue;
      } else if (byte >= 0x80 && BBC_TOKENS[byte]) {
        line += BBC_TOKENS[byte];
        if (byte === 0xf4) inRem = true; // REM
      } else if (byte >= 0x20 && byte <= 0x7e) {
        line += String.fromCharCode(byte);
      }
      pos++;
    }

    pos = lineEnd;
    lines.push(line);
  }

  return lines.join("\n");
}

// ─── What is a Microsoft BASIC program ──

/**
 * How far a Microsoft BASIC program runs from `start`: how many whole lines
 * stand there one after another, and where the last of them ends.
 *
 * A line is the address of the next line, its number, its text and a 00.
 * The numbers go up, and each line's address of the next is the line
 * before's and this line's own length on, wherever in memory the program
 * was. Bytes that are no program break one of those within a line or two.
 * The first line has no line before it to be measured against, so it is
 * asked where it says it sits: no machine keeps a program in its first
 * kilobyte, which is its zero page, its stack and its own variables.
 *
 * Without this, the first four bytes were looked at and nothing else, and
 * three of the listers took almost any four: HELLO was "Commodore BASIC".
 */
const LOWEST_PROGRAM = 0x0400;

function msBasicExtent(data: Uint8Array, start: number, littleEndian: boolean, numericLiterals = false): { lines: number; end: number } {
  const word = (at: number) => (littleEndian ? data[at] | (data[at + 1] << 8) : (data[at] << 8) | data[at + 1]);
  /** The 00 that ends the line whose text begins at `from`, or -1. A number held in the line as bytes may have zeros of its own. */
  const lineEnd = (from: number) => {
    let inQuote = false;
    for (let at = from; at < data.length; at++) {
      const byte = data[at];
      if (byte === 0x00) return at;
      if (byte === 0x22) inQuote = !inQuote;
      else if (numericLiterals && !inQuote && byte >= 0x0b && byte <= 0x1f) at += (decodeMsxNumber(data, at)?.size ?? 1) - 1;
    }
    return -1;
  };

  let pos = start;
  let lines = 0;
  let lastNumber = -1;
  let lastNext = -1;
  while (pos + 4 <= data.length) {
    const next = word(pos);
    if (next === 0) break; // the end of the program
    const number = word(pos + 2);
    const end = lineEnd(pos + 4);
    if (number <= lastNumber || end < 0) break;
    const length = end + 1 - pos;
    if (lastNext >= 0 ? next - lastNext !== length : next - length < LOWEST_PROGRAM) break;
    lines++;
    lastNumber = number;
    lastNext = next;
    pos = end + 1;
  }
  return { lines, end: pos };
}

/**
 * Whether the bytes of one line read as this dialect's BASIC: text, and
 * tokens the dialect has. Asked of a program of a single line, which has no
 * second line's address to prove it by.
 */
function readsAsBasic(line: Uint8Array, tokens: Record<number, string>, options: MsBasicOptions = {}): boolean {
  let inQuote = false;
  for (let at = 0; at < line.length; at++) {
    const byte = line[at];
    if (byte === 0x22) inQuote = !inQuote;
    else if (inQuote || (byte >= 0x20 && byte <= 0x7e)) continue;
    else if (byte === 0xff && options.extendedTokens?.[line[at + 1]]) at++;
    else if (options.numericLiterals && byte >= 0x0b && byte <= 0x1f) at += (decodeMsxNumber(line, at)?.size ?? 1) - 1;
    else if (!tokens[byte]) return false;
    // The rest of a remark is whatever was typed.
    else if (tokens[byte] === "REM" || tokens[byte] === "'") return true;
  }
  return true;
}

/**
 * The detect and detokenize of a Microsoft BASIC dialect. A program is one
 * whose chain of lines holds for a line at least, and it is listed as far as
 * the chain holds.
 */
function msBasicDialect(
  tokens: Record<number, string>,
  dialect: {
    littleEndian: boolean;
    /** Where the first line is, past whatever the tape puts before it. */
    start?: (data: Uint8Array) => number;
    options?: MsBasicOptions;
    /** What else must be so, of a program whose chain holds: the dialect's own mark, or where its lines sit in memory. */
    accepts?: (data: Uint8Array, start: number) => boolean;
  },
): Pick<BasicDetokenizer, "detect" | "detokenize"> {
  const extent = (data: Uint8Array) => {
    const start = dialect.start?.(data) ?? 0;
    return { start, ...msBasicExtent(data, start, dialect.littleEndian, dialect.options?.numericLiterals) };
  };
  return {
    detect: (data) => {
      const { start, lines, end } = extent(data);
      if (lines === 0 || !(dialect.accepts?.(data, start) ?? true)) return false;
      return lines > 1 || readsAsBasic(data.subarray(start + 4, end - 1), tokens, dialect.options);
    },
    detokenize: (data) => {
      const { start, end } = extent(data);
      return decodeMsBasic(data.subarray(0, end), tokens, start, dialect.littleEndian, dialect.options);
    },
  };
}

/**
 * Where a TRS-80 program starts in what its tape decoded to. CSAVE writes D3
 * three times and one byte of name before it (the Level II ROM at 2BF5H:
 * `LD A,0D3H`, a call that writes it, a call to 0261H that writes it twice
 * more, then the name's first character). A file that is the program alone
 * has the one D3. One was stepped over whichever it was, so a tape the
 * machine wrote was never listed.
 */
const trs80Start = (data: Uint8Array) => (data[1] === 0xd3 && data[2] === 0xd3 ? 4 : 1);

/** How many D3s open the header block an MSX's CSAVE writes, before six bytes of name. */
const MSX_HEADER_MARKS = 10;
/**
 * Where an MSX program starts: behind the header block of its tape (ten D3s
 * and the name, sixteen bytes), behind the one D3 of a file that is the
 * program alone, or at the first byte.
 */
function msxStart(data: Uint8Array): number {
  if (data[0] !== 0xd3) return 0;
  for (let i = 1; i < MSX_HEADER_MARKS; i++) if (data[i] !== 0xd3) return 1;
  return MSX_HEADER_MARKS + 6;
}

/** What follows a block's name and its zero in a BBC tape header: two addresses, the block's number and length, a flag and four spare bytes. */
const BBC_HEADER_REST = 4 + 4 + 2 + 2 + 1 + 4;

/**
 * The first file on a BBC Micro tape, from the blocks its filing system cut
 * it into; null where the bytes hold no block.
 *
 * A block is 2AH, a name of up to ten characters and a zero, the load and
 * execution addresses, the block's number, its length, a flag whose top bit
 * marks the file's last block, four spare bytes and the header's CRC; then
 * the data, of up to 256 bytes, and its CRC. A 2AH is a block's only where
 * the CRC of what follows it holds, so one that is data is passed over.
 * The data's own CRC is not held against it: a damaged program still lists.
 */
export function bbcTapeFile(stream: Uint8Array): Uint8Array | null {
  const file: number[] = [];
  let found = false;
  for (let i = 0; i < stream.length; i++) {
    if (stream[i] !== 0x2a) continue;
    let nameEnd = i + 1;
    while (nameEnd < stream.length && nameEnd - i <= 10 && stream[nameEnd] !== 0) nameEnd++;
    const crcAt = nameEnd + 1 + BBC_HEADER_REST;
    if (stream[nameEnd] !== 0 || crcAt + 2 > stream.length) continue;
    if (crc16(stream.subarray(i + 1, crcAt), 0) !== ((stream[crcAt] << 8) | stream[crcAt + 1])) continue;

    found = true;
    const length = stream[nameEnd + 11] | (stream[nameEnd + 12] << 8);
    const dataAt = crcAt + 2;
    for (let j = dataAt; j < Math.min(dataAt + length, stream.length); j++) file.push(stream[j]);
    // The file's last block: what follows is another file.
    if (stream[nameEnd + 13] & 0x80) break;
    // On to the byte after the data and its CRC; the loop steps once more.
    i = dataAt + length + (length > 0 ? 2 : 0) - 1;
  }
  return found ? new Uint8Array(file) : null;
}

/** A BBC program as the lister reads it: the file its tape's blocks make, or the bytes themselves where there are no blocks. */
const bbcProgram = (data: Uint8Array) => bbcTapeFile(data) ?? data;

/** The address of a program's second line, low byte first: where in memory the program was. */
const secondLineAt = (data: Uint8Array, start: number) => data[start] | (data[start + 1] << 8);

// ─── Detokenizer registry ──

const detokenizers: BasicDetokenizer[] = [
  {
    id: "trs80-level2",
    name: "TRS-80 Level II BASIC",
    systemEncoding: "trs80-cas",
    // TRS-80 BASIC: behind the D3s and the name its tape opens with, MS BASIC structure.
    // As the ROM's LIST shows a program: without the colon it stores before
    // ELSE, or the colon and REM it stores before an apostrophe.
    ...msBasicDialect(TRS80_TOKENS, {
      littleEndian: true,
      start: trs80Start,
      options: { apostropheToken: 0xfb, elseToken: 0x95 },
      accepts: (data) => data[0] === 0xd3,
    }),
  },
  {
    id: "zx-spectrum",
    name: "ZX Spectrum BASIC",
    systemEncoding: "zx-spectrum",
    detect: (data) => {
      // Spectrum BASIC: first byte is flag (0xFF for data), lines are big-endian
      // Check for plausible line number at start
      if (data.length < 5) return false;
      // Skip flag byte if present
      const start = data[0] === 0xff ? 1 : 0;
      const lineNum = (data[start] << 8) | data[start + 1];
      return lineNum >= 1 && lineNum <= 9999;
    },
    detokenize: (data) => {
      const start = data[0] === 0xff ? 1 : 0;
      return decodeSpectrumBasic(data.slice(start));
    },
  },
  {
    id: "c64-basic",
    name: "Commodore BASIC 2.0",
    systemEncoding: "c64",
    // C64 BASIC: load address $0801, then MS BASIC structure. Some files skip
    // the load address, and are known by where their lines sit.
    ...msBasicDialect(C64_TOKENS, {
      littleEndian: true,
      start: (data) => (data[0] === 0x01 && data[1] === 0x08 ? 2 : 0),
      accepts: (data, start) => start === 2 || (secondLineAt(data, 0) > 0x0801 && secondLineAt(data, 0) < 0xa000),
    }),
  },
  {
    id: "applesoft",
    name: "Applesoft BASIC",
    systemEncoding: "apple2",
    // Applesoft programs start at $0801 typically, and carry no mark of their own.
    ...msBasicDialect(APPLESOFT_TOKENS, { littleEndian: true }),
  },
  {
    id: "msx-basic",
    name: "MSX BASIC",
    systemEncoding: "msx-1200",
    // MSX BASIC: behind its tape's header block or one D3, MS BASIC; or the
    // raw structure, known by where its lines sit.
    ...msBasicDialect(MSX_TOKENS, {
      littleEndian: true,
      start: msxStart,
      // The machine stores a colon before ELSE (A1H) and hides it on listing, as it does the :REM before an apostrophe.
      options: { extendedTokens: MSX_EXTENDED_TOKENS, numericLiterals: true, apostropheToken: 0xe6, elseToken: 0xa1 },
      accepts: (data, start) => start !== 0 || (secondLineAt(data, 0) > 0x8000 && secondLineAt(data, 0) < 0xf000),
    }),
  },
  {
    id: "bbc-basic",
    name: "BBC BASIC",
    systemEncoding: "bbc-micro",
    detect: (data) => {
      // BBC BASIC lines start with 0x0D
      const program = bbcProgram(data);
      return program.length >= 4 && program[0] === 0x0d;
    },
    detokenize: (data) => decodeBbcBasic(bbcProgram(data)),
  },
  // One tape encoding, two machines, and a table each: see `isDragonProgram`.
  {
    id: "coco-basic",
    name: "Color BASIC (CoCo)",
    systemEncoding: "dragon-coco",
    ...msBasicDialect(COCO_TOKENS, { littleEndian: false, options: { extendedTokens: COCO_FUNCTIONS }, accepts: (data) => isColorBasicProgram(data) && !isDragonProgram(data) }),
  },
  {
    id: "dragon-basic",
    name: "Dragon BASIC",
    systemEncoding: "dragon-coco",
    ...msBasicDialect(DRAGON_TOKENS, { littleEndian: false, options: { extendedTokens: DRAGON_FUNCTIONS }, accepts: (data) => isColorBasicProgram(data) && isDragonProgram(data) }),
  },
  {
    id: "basicode",
    name: "BASICODE",
    systemEncoding: "basicode",
    detect: (data) => {
      // BASICODE is plain ASCII, possibly with STX/ETX framing
      if (data.length < 5) return false;
      // Check if mostly printable ASCII
      let printable = 0;
      for (let i = 0; i < Math.min(data.length, 100); i++) {
        if ((data[i] >= 0x20 && data[i] <= 0x7e) || data[i] === 0x0a || data[i] === 0x0d) {
          printable++;
        }
      }
      if (printable <= Math.min(data.length, 100) * 0.8) return false;
      // And it is a program: its first line, after the STX a tape opens with, has a number. Any text used to do.
      return /^[\x02\s]*\d+\s*\S/.test(String.fromCharCode(...data.subarray(0, 32)));
    },
    detokenize: (data) => {
      // Plain ASCII — just decode as text
      const decoder = new TextDecoder("ascii");
      return decoder.decode(data).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    },
  },
];

/**
 * Try to detect and detokenize BASIC from decoded bytes.
 * Prioritizes the detokenizer matching the source encoding.
 */
export function detectAndDetokenize(
  data: Uint8Array,
  sourceEncodingId: string | null,
): { name: string; listing: string } | null {
  if (!data || data.length === 0) return null;

  // Try the matching system first
  if (sourceEncodingId) {
    const match = detokenizers.find(
      (d) => d.systemEncoding === sourceEncodingId && d.detect(data),
    );
    if (match) {
      try {
        const listing = match.detokenize(data);
        if (listing.length > 0) return { name: match.name, listing };
      } catch { /* fall through */ }
    }
  }

  // Try all detokenizers
  for (const d of detokenizers) {
    if (d.detect(data)) {
      try {
        const listing = d.detokenize(data);
        if (listing.length > 0) return { name: d.name, listing };
      } catch { /* continue */ }
    }
  }

  return null;
}
