/**
 * Stepping a BASIC program one line.
 *
 * A Microsoft BASIC keeps the number of the line it is running in a cell of
 * its own, CURLIN: 40A2H on a TRS-80 Level II, $39 on a C64, with FFFFH there
 * while nothing runs. A step runs the machine until the cell holds another
 * line of the program.
 *
 * The cell was taken to hold the line's address and compared with the
 * addresses the compiler gave the lines, which no line number equals: every
 * step ran a million instructions and stopped on "line -1".
 *
 * @module tools/ide/lib/core/debugger/basic-line-step
 */

export interface BasicLineStep {
  /** Run one instruction. */
  step(): void;
  /** The word in the interpreter's current-line cell. */
  currentLine(): number;
  /** The program's line numbers. */
  lines: ReadonlySet<number>;
  /** Whatever else ends the step after an instruction: a halt, a breakpoint. */
  interrupted?(): boolean;
  /** How many instructions to give it: a line that goes to itself never leaves. */
  limit?: number;
}

/** Run to the next line of the program. Answers the line it stopped on, or -1 when it is on none of them. */
export function runToNextBasicLine({ step, currentLine, lines, interrupted, limit = 1_000_000 }: BasicLineStep): number {
  const from = currentLine();
  for (let left = limit; left > 0; left--) {
    step();
    const now = currentLine();
    if (now !== from && lines.has(now)) return now;
    if (interrupted?.()) break;
  }
  const at = currentLine();
  return lines.has(at) ? at : -1;
}
