/**
 * Stepping a BASIC program a line at a time.
 *
 * The step watches the cell the interpreter keeps the current line in. That
 * cell holds the line's number; it was taken to hold the line's address and
 * compared with the addresses the compiler gave the lines, so nothing ever
 * matched: each step ran a million instructions and stopped on "line -1".
 */
import { basicStepCommand } from "@/tools/ide/lib/basic-step";
import { getDialect } from "@/tools/ide/lib/core/basic/dialects";
import { BasicLineBreakpoints, runToNextBasicLine } from "@/tools/ide/lib/core/debugger/basic-line-step";
import { Trs80TestHarness } from "@/tools/ide/testing/trs80-harness";
import { romsPresent } from "@/tools/ide/testing/roms";

const HAS_ROMS = romsPresent("trs80-level2-basic.rom");

/*
 * The BASIC Debug panel's gutter toggled breakpoints that nothing sent to
 * the machine and nothing checked. A run stops when the interpreter's
 * current-line cell comes to hold a line that has one.
 */
describe("BASIC line breakpoints", () => {
  /** The lines the run stopped on, given what the cell held after each instruction. */
  function stops(breaks: BasicLineBreakpoints, cell: number[]): number[] {
    return cell.map((line) => breaks.arrivedOn(line)).filter((line): line is number => line !== null);
  }

  it("stop a run on arriving at the line, once for as long as the line runs", () => {
    const breaks = new BasicLineBreakpoints();
    breaks.set([20]);

    expect(stops(breaks, [0xffff, 10, 10, 20, 20, 20, 30])).toEqual([20]);
  });

  it("stop it again each time the program comes back to the line", () => {
    const breaks = new BasicLineBreakpoints();
    breaks.set([20]);

    expect(stops(breaks, [10, 20, 30, 10, 20, 30])).toEqual([20, 20]);
  });

  it("do not stop a run on the line it is resumed from, or on one that was given a breakpoint while it ran", () => {
    const breaks = new BasicLineBreakpoints();
    // Paused on 20, and 20 is given a breakpoint: the run goes on from it.
    breaks.set([20], 20);

    expect(stops(breaks, [20, 20, 30, 20])).toEqual([20]);
  });

  it("let every line through when there are none, and say so", () => {
    const breaks = new BasicLineBreakpoints();
    expect(breaks.armed).toBe(false);
    breaks.set([20]);
    expect(breaks.armed).toBe(true);
    breaks.set([]);

    expect(breaks.armed).toBe(false);
    expect(stops(breaks, [10, 20, 30])).toEqual([]);
  });
});

describe("running to the next line", () => {
  /** An interpreter whose current-line cell takes these values, an instruction each. */
  function interpreter(cell: number[]) {
    let at = 0;
    return {
      step: () => void (at = Math.min(at + 1, cell.length - 1)),
      currentLine: () => cell[at],
      steps: () => at,
    };
  }
  const LINES = new Set([10, 20, 30]);

  it("stops as soon as the cell holds another line of the program", () => {
    const basic = interpreter([10, 10, 10, 20, 20, 30]);

    expect(runToNextBasicLine({ ...basic, lines: LINES })).toBe(20);
    expect(basic.steps()).toBe(3);
  });

  it("starts a program from direct mode, where the cell holds FFFF", () => {
    expect(runToNextBasicLine({ ...interpreter([0xffff, 0xffff, 10]), lines: LINES })).toBe(10);
  });

  it("runs through a value that is no line of the program", () => {
    // Half of the cell written, or a line the source map does not have.
    expect(runToNextBasicLine({ ...interpreter([10, 0x0a14, 15, 20]), lines: LINES })).toBe(20);
  });

  it("gives up on a line that goes to itself, and says which line it is on", () => {
    const basic = interpreter([10]);
    let steps = 0;

    expect(runToNextBasicLine({ step: () => void steps++, currentLine: basic.currentLine, lines: LINES, limit: 500 })).toBe(10);
    expect(steps).toBe(500);
  });

  it("answers -1 when it ends where no line is running", () => {
    expect(runToNextBasicLine({ ...interpreter([10, 0xffff]), lines: LINES, limit: 50 })).toBe(-1);
  });

  it("stops for a breakpoint or a halt, after the instruction that reached it", () => {
    const basic = interpreter([10, 10, 10, 10, 20]);

    expect(runToNextBasicLine({ ...basic, lines: LINES, interrupted: () => basic.steps() === 2 })).toBe(10);
    expect(basic.steps()).toBe(2);
  });
});

describe("the command a step sends", () => {
  it("names the dialect's current-line cell and the program's line numbers", () => {
    const sourceMap = [
      { basicLineNumber: 10, editorLine: 1, memoryAddress: 0x42e9, memorySize: 8 },
      { basicLineNumber: 20, editorLine: 2, memoryAddress: 0x42f1, memorySize: 7 },
    ];

    expect(basicStepCommand("trs80-l2", sourceMap)).toEqual({ type: "stepBasicLine", lineNumberAddress: 0x40a2, lineNumbers: [10, 20] });
    expect(basicStepCommand("c64-v2", sourceMap)).toMatchObject({ lineNumberAddress: 0x39 });
    expect(basicStepCommand(null, sourceMap)).toBeNull();
    expect(basicStepCommand("trs80-l2", null)).toBeNull();
  });
});

(!HAS_ROMS ? describe.skip : describe)("on the Level II ROM", () => {
  const cell = getDialect("trs80-l2")!.currentLineNumberAddress;

  /** A two-line program that never ends, running. */
  function looping() {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.loadBasicProgram(["10 A=A+1", "20 GOTO 10"]);
    trs.runMs(200);
    const bus = trs.machine.bus;
    const step = {
      step: () => trs.machine.step(),
      currentLine: () => bus.readByteRaw(cell) | (bus.readByteRaw(cell + 1) << 8),
      lines: new Set([10, 20]),
    };
    return { trs, step };
  }

  it("keeps the number of the line it is running in the dialect's cell", () => {
    const { trs, step } = looping();
    const seen = new Set<number>();
    for (let i = 0; i < 20_000; i++) {
      trs.machine.step();
      seen.add(step.currentLine());
    }

    expect([...seen].sort((a, b) => a - b)).toEqual([10, 20]);
  });

  it("steps from one line to the next, and round again", () => {
    const { step } = looping();
    const first = runToNextBasicLine(step);
    const other = first === 10 ? 20 : 10;

    expect([first, runToNextBasicLine(step), runToNextBasicLine(step), runToNextBasicLine(step)]).toEqual([first, other, first, other]);
    expect([10, 20]).toContain(first);
  });

  it("is back at FFFF, and on no line, once the program has ended", () => {
    const trs = new Trs80TestHarness();
    trs.boot();
    trs.loadBasicProgram(["10 A=1"]);
    trs.runMs(300);

    expect(trs.machine.bus.readByteRaw(cell) | (trs.machine.bus.readByteRaw(cell + 1) << 8)).toBe(0xffff);
  });
});
