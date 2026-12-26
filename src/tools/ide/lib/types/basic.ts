/**
 * BASIC dialect and compilation types.
 *
 * Each retro machine has its own BASIC dialect with different token values,
 * memory layouts, and system pointer locations. The BasicDialect interface
 * abstracts these differences so the tokenizer works generically.
 */

/** System pointer — a memory address the BASIC runtime expects to be patched */
export interface BasicSystemPointer {
  /** RAM address to write (e.g. 0x40A4 for TRS-80 program start) */
  address: number;
  /** Human-readable description */
  description: string;
  /** What this pointer represents */
  role: "program-start" | "program-end" | "variable-start" | "variable-end" | "string-space";
}

/** A BASIC dialect definition for a specific machine's BASIC interpreter */
export interface BasicDialect {
  /** Unique dialect ID (e.g. "trs80-l2", "trs80-l1", "c64-v2") */
  id: string;
  /** Human-readable name (e.g. "TRS-80 Level II BASIC") */
  name: string;
  /**
   * Whether keywords are tokenized into single-byte tokens.
   * - true: Level II, C64 BASIC — keywords replaced with token bytes
   * - false: Level I — programs stored as plain ASCII in linked-list format
   */
  tokenize: boolean;

  /** Keyword → token byte mapping (only used when tokenize=true) */
  tokenMap: Map<string, number>;
  /** Token byte → keyword mapping (for listing/display) */
  untokenMap: Map<number, string>;

  /** All BASIC keywords (for syntax highlighting, even when not tokenized) */
  keywords: string[];
  /** Built-in functions (ABS, CHR$, etc.) */
  functions: string[];

  /** Where tokenized programs start in memory */
  programStartAddress: number;
  /** System pointers to patch after loading a program */
  systemPointers: BasicSystemPointer[];

  /** Valid line number range */
  lineNumberRange: { min: number; max: number };

  /**
   * Address in RAM where the BASIC interpreter keeps the number of the line
   * it is running (CURLIN). Used for BASIC-level stepping in the debugger.
   */
  currentLineNumberAddress: number;

  /** The two cells the interpreter keeps the bounds of its simple variables in: each holds an address. */
  variableTablePointers: { startAddress: number; endAddress: number };

  /** How the entries between those bounds are laid out. Without one the variables are not read. */
  variableTableLayout?: VariableTableLayout;

  /** Abbreviation expansions (e.g. "?" → "PRINT") — optional */
  abbreviations?: Map<string, string>;

  /**
   * Keywords the machine's ROM stores as more than their token. Level II
   * puts a colon before ELSE, and stores an apostrophe as a colon, REM and a
   * token of its own.
   */
  storedAs?: Map<string, number[]>;

  /**
   * Characters outside ASCII that the machine's own keyboard has, and the
   * code each is stored as. Any other character outside ASCII is none of the
   * machine's.
   */
  characters?: Map<string, number>;

  /**
   * The machine has one case of letter, and the codes ASCII gives to small
   * letters are graphics on it: a letter inside quotes or in a DATA statement
   * is stored as its capital too. Elsewhere a letter always is.
   */
  capitalsOnly?: boolean;
}

/** A single line in the BASIC source map */
export interface BasicSourceMapEntry {
  /** BASIC line number (e.g. 10, 20, 30) */
  basicLineNumber: number;
  /** 1-based line in the editor */
  editorLine: number;
  /** Memory address where this tokenized line starts */
  memoryAddress: number;
  /** Total byte count of this tokenized line (including header and terminator) */
  memorySize: number;
}

/** Error from BASIC compilation */
export interface BasicError {
  message: string;
  /** 1-based editor line number */
  line: number;
  /** BASIC line number, if applicable */
  basicLineNumber?: number;
  /** 1-based column, when the compiler can localise the error within the line */
  col?: number;
  severity: "error" | "warning";
}

/** Result of BASIC compilation/tokenization */
export interface BasicCompileResult {
  success: boolean;
  /** The tokenized program binary */
  binary: Uint8Array;
  /** Address to load the binary at */
  loadAddress: number;
  /** Source map: BASIC lines → memory addresses */
  sourceMap: BasicSourceMapEntry[];
  /** Compilation errors */
  errors: BasicError[];
  /**
   * System pointer patches to apply after loading the binary.
   * Each patch writes a 16-bit LE value at the given address.
   */
  systemPatches: { address: number; value: number }[];
}

/** A BASIC variable read from the interpreter's variable table */
/** The variable tables `readBasicVariables` can read. */
export type VariableTableLayout = "trs80-level2" | "c64-v2";

export interface BasicVariable {
  name: string;
  type: "number" | "string" | "integer" | "array";
  /** Address in memory of this variable's value, as VARPTR gives it */
  address: number;
  /** Formatted value for display */
  value: string | number;
}
