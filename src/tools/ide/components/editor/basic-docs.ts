/**
 * BASIC keyword documentation for hover tooltips and completion details.
 */

export interface BasicKeywordDoc {
  syntax: string;
  description: string;
  example?: string;
}

export const BASIC_KEYWORD_DOCS: Record<string, BasicKeywordDoc> = {
  // --- Statements ---
  PRINT: {
    syntax: "PRINT [expression] [; | ,] ...",
    description: "Output text or values to the screen. Semicolons suppress spacing, commas tab to next column.",
    example: '10 PRINT "HELLO";A',
  },
  INPUT: {
    syntax: 'INPUT ["prompt";] variable [, variable ...]',
    description: "Read input from the keyboard into variables. Optional prompt string displayed before cursor.",
    example: '10 INPUT "NAME";A$',
  },
  LET: {
    syntax: "LET variable = expression",
    description: "Assign a value to a variable. The LET keyword is optional — A=5 works the same as LET A=5.",
    example: "10 LET A=42",
  },
  IF: {
    syntax: "IF condition THEN statement [ELSE statement]",
    description: "Conditional execution. If the condition is true (non-zero), executes the THEN clause.",
    example: '10 IF A>10 THEN PRINT "BIG"',
  },
  THEN: { syntax: "IF condition THEN ...", description: "Part of the IF/THEN conditional — follows the condition." },
  ELSE: { syntax: "IF condition THEN ... ELSE ...", description: "Alternative branch when IF condition is false." },
  GOTO: {
    syntax: "GOTO line-number",
    description: "Unconditional jump to the specified line number.",
    example: "10 GOTO 100",
  },
  GOSUB: {
    syntax: "GOSUB line-number",
    description: "Call a subroutine at the given line number. Execution returns to the line after GOSUB when RETURN is reached.",
    example: "10 GOSUB 1000",
  },
  RETURN: {
    syntax: "RETURN",
    description: "Return from a subroutine called by GOSUB. Execution continues at the statement after the most recent GOSUB.",
  },
  FOR: {
    syntax: "FOR variable = start TO end [STEP increment]",
    description: "Begin a counted loop. The loop body executes from start to end, incrementing by STEP (default 1).",
    example: "10 FOR I=1 TO 10 STEP 2",
  },
  NEXT: {
    syntax: "NEXT [variable]",
    description: "End of a FOR loop. Increments the loop variable and branches back to FOR if not finished.",
    example: "30 NEXT I",
  },
  TO: { syntax: "FOR var = start TO end", description: "Specifies the end value in a FOR loop." },
  STEP: { syntax: "FOR var = start TO end STEP n", description: "Specifies the increment in a FOR loop. Default is 1." },
  REM: {
    syntax: "REM [comment text]",
    description: "Remark — everything after REM on the line is ignored. Used for comments.",
    example: "10 REM This is a comment",
  },
  DIM: {
    syntax: "DIM variable(size [, size ...])",
    description: "Declare an array with the specified dimensions. Arrays are zero-indexed.",
    example: "10 DIM A(100), B$(20)",
  },
  DATA: {
    syntax: "DATA value [, value ...]",
    description: "Store constant values to be read by READ statements.",
    example: "10 DATA 1, 2, 3, \"HELLO\"",
  },
  READ: {
    syntax: "READ variable [, variable ...]",
    description: "Read the next value(s) from DATA statements into variables.",
    example: "20 READ A, B, C",
  },
  RESTORE: {
    syntax: "RESTORE [line-number]",
    description: "Reset the DATA pointer to the beginning, or to a specific DATA line.",
  },
  END: { syntax: "END", description: "Terminate program execution." },
  STOP: { syntax: "STOP", description: "Halt execution with a 'BREAK' message. Can be resumed with CONT." },
  CONT: { syntax: "CONT", description: "Continue execution after a STOP or Ctrl+C break." },
  RUN: {
    syntax: "RUN [line-number]",
    description: "Start program execution, optionally from a specific line. Clears all variables.",
  },
  LIST: {
    syntax: "LIST [start[-end]]",
    description: "Display program lines. Optional range to show specific lines.",
    example: "LIST 10-50",
  },
  NEW: { syntax: "NEW", description: "Erase the current program from memory and clear all variables." },
  CLEAR: {
    syntax: "CLEAR [string-space]",
    description: "Clear all variables and optionally set string space size.",
  },
  CLS: { syntax: "CLS", description: "Clear the screen." },
  POKE: {
    syntax: "POKE address, value",
    description: "Write a byte value (0-255) to a memory address.",
    example: "10 POKE 15360, 42",
  },
  ON: {
    syntax: "ON expression GOTO line [, line ...] | ON expression GOSUB line [, line ...]",
    description: "Computed GOTO or GOSUB — branch to the Nth line number in the list.",
    example: "10 ON X GOTO 100, 200, 300",
  },
  DEF: {
    syntax: "DEF FN name(var) = expression",
    description: "Define a user function.",
    example: "10 DEF FN SQ(X) = X*X",
  },
  LPRINT: {
    syntax: "LPRINT [expression] [; | ,] ...",
    description: "Same as PRINT but output goes to the line printer.",
  },
  CLOAD: { syntax: "CLOAD [\"filename\"]", description: "Load a program from cassette tape." },
  CSAVE: { syntax: "CSAVE [\"filename\"]", description: "Save the current program to cassette tape." },
  TRON: { syntax: "TRON", description: "Enable trace mode — displays line numbers as they execute." },
  TROFF: { syntax: "TROFF", description: "Disable trace mode." },
  SET: {
    syntax: "SET(x, y)",
    description: "Turn on a block graphics pixel at position (x, y). TRS-80 coordinates: x=0-127, y=0-47.",
    example: "10 SET(64, 24)",
  },
  RESET: {
    syntax: "RESET(x, y)",
    description: "Turn off a block graphics pixel at position (x, y).",
  },
  RANDOM: { syntax: "RANDOM", description: "Re-seed the random number generator from a hardware timer." },

  // --- Functions ---
  ABS: { syntax: "ABS(n)", description: "Returns the absolute value of n.", example: "PRINT ABS(-5)" },
  ASC: { syntax: "ASC(string$)", description: "Returns the ASCII code of the first character of string$." },
  ATN: { syntax: "ATN(n)", description: "Returns the arctangent of n in radians." },
  "CHR$": { syntax: "CHR$(n)", description: "Returns the character with ASCII code n.", example: 'PRINT CHR$(65)' },
  COS: { syntax: "COS(n)", description: "Returns the cosine of n (in radians)." },
  EXP: { syntax: "EXP(n)", description: "Returns e raised to the power n." },
  FIX: { syntax: "FIX(n)", description: "Truncates n to an integer (toward zero)." },
  FRE: { syntax: "FRE(n)", description: "Returns the number of free bytes in memory." },
  "INKEY$": { syntax: "INKEY$", description: "Returns the currently pressed key, or empty string if none. Non-blocking." },
  INP: { syntax: "INP(port)", description: "Read a byte from the specified I/O port." },
  INT: { syntax: "INT(n)", description: "Returns the largest integer less than or equal to n.", example: "PRINT INT(3.7)" },
  "LEFT$": { syntax: "LEFT$(string$, n)", description: "Returns the leftmost n characters of string$." },
  LEN: { syntax: "LEN(string$)", description: "Returns the length of string$ in characters." },
  LOG: { syntax: "LOG(n)", description: "Returns the natural logarithm of n." },
  MEM: { syntax: "MEM", description: "Returns the number of free memory bytes available for BASIC programs." },
  "MID$": { syntax: "MID$(string$, start [, length])", description: "Returns a substring starting at position start." },
  PEEK: { syntax: "PEEK(address)", description: "Returns the byte value at the specified memory address.", example: "PRINT PEEK(16384)" },
  POINT: { syntax: "POINT(x, y)", description: "Returns -1 if the block graphics pixel at (x,y) is set, 0 otherwise." },
  POS: { syntax: "POS(n)", description: "Returns the current cursor column position (0-63)." },
  "RIGHT$": { syntax: "RIGHT$(string$, n)", description: "Returns the rightmost n characters of string$." },
  RND: { syntax: "RND(n)", description: "Returns a random number. RND(0) returns the last value, RND(n) with n>0 returns a new random number 0-1." },
  SGN: { syntax: "SGN(n)", description: "Returns -1 if n<0, 0 if n=0, 1 if n>0." },
  SIN: { syntax: "SIN(n)", description: "Returns the sine of n (in radians)." },
  SQR: { syntax: "SQR(n)", description: "Returns the square root of n." },
  "STR$": { syntax: "STR$(n)", description: "Converts number n to its string representation." },
  "STRING$": { syntax: "STRING$(n, char)", description: "Returns a string of n copies of the specified character." },
  TAN: { syntax: "TAN(n)", description: "Returns the tangent of n (in radians)." },
  USR: { syntax: "USR(n)", description: "Call a machine language subroutine and return its result." },
  VAL: { syntax: "VAL(string$)", description: "Converts a string to its numeric value.", example: 'PRINT VAL("42")' },
  "TAB(": { syntax: "TAB(n)", description: "Used in PRINT to move cursor to column n." },
  INSTR: { syntax: "INSTR([start,] string1$, string2$)", description: "Returns the position of string2$ within string1$." },
  "TIME$": { syntax: "TIME$", description: "Returns or sets the current time string (HH:MM:SS)." },
  VARPTR: { syntax: "VARPTR(variable)", description: "Returns the memory address where a variable is stored." },
  OUT: { syntax: "OUT port, value", description: "Write a byte value to the specified I/O port." },
  AND: { syntax: "expr1 AND expr2", description: "Bitwise AND operator." },
  OR: { syntax: "expr1 OR expr2", description: "Bitwise OR operator." },
  NOT: { syntax: "NOT expr", description: "Bitwise NOT operator (complement)." },
};
