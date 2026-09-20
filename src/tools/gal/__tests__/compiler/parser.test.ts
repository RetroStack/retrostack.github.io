import { spawnSync } from "child_process";
import path from "path";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import type { CompilerError } from "@/tools/gal/lib/compiler/types";

/**
 * The parser recovery cases each compile a whole equation set and walk the
 * diagnostics. Alone the suite runs in about 12 s; under whole-repo contention
 * it exceeds Jest's 5 s per-test default. Raising the ceiling rather than
 * thinning the fixtures - the error positions are the point of the suite.
 */
jest.setTimeout(30_000);

/**
 * Every case compiles in a child process with a hard timeout. The bug these
 * tests pin was a parser that never advanced past a malformed output pin:
 * in-process, that is a synchronous infinite loop Jest cannot time out, so
 * "the compiler returned at all" is part of every assertion here.
 */

const TSX_CLI = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
const RUNNER = path.join(__dirname, "helpers", "compile-in-child.ts");
const TIMEOUT_MS = 5000;

type ChildResult = { success: true } | { success: false; errors: CompilerError[] };

function compileInChild(source: string): ChildResult {
  const run = spawnSync(process.execPath, [TSX_CLI, RUNNER], {
    input: source,
    encoding: "utf8",
    timeout: TIMEOUT_MS,
    cwd: process.cwd(),
  });
  if (run.error || run.signal) {
    throw new Error(
      `compiler did not return within ${TIMEOUT_MS} ms (${run.error?.message ?? run.signal}) — ` +
        `the parser is not making progress`
    );
  }
  if (run.status !== 0) {
    throw new Error(`compiler process failed: ${run.stderr}`);
  }
  return JSON.parse(run.stdout) as ChildResult;
}

/** The GAL16V8 pin declaration from the first bundled example, minus its equations. */
const HEADER = EXAMPLES[0].code.split("\n").slice(0, 5).join("\n");

function program(...equationLines: string[]): string {
  return `${HEADER}\n\n${equationLines.join("\n")}\n\nDESCRIPTION:\n`;
}

function errorsOf(result: ChildResult): CompilerError[] {
  return result.success ? [] : result.errors;
}

describe("parseEquations recovery", () => {
  it.each([
    ["GND", "a reserved power pin"],
    ["VCC", "a reserved power pin"],
    ["NC", "the no-connect keyword"],
    ["=", "a stray operator"],
    ["+", "a stray operator"],
    [".T", "a suffix with no pin"],
    ["NOPIN", "an undeclared pin"],
    ["/NOPIN", "an undeclared negated pin"],
  ])("does not hang on '%s' as an equation left-hand side (%s)", (lhs) => {
    const result = compileInChild(program(` ${lhs} = A`));

    expect(result.success).toBe(false);
    const codes = errorsOf(result).map((e) => e.code);
    expect(codes).toContain(11);
    // The equation sits on the line after the header and one blank line.
    expect(errorsOf(result).find((e) => e.code === 11)?.line).toBe(7);
  });

  it("reports each bad left-hand side once and keeps parsing the following lines", () => {
    const result = compileInChild(program(" QQ = A", " W = A * B", " RR = B"));

    const errors = errorsOf(result);
    expect(errors.map((e) => e.code)).toEqual([11, 11]);
    expect(errors.map((e) => e.line)).toEqual([7, 9]);
  });

  it("still reports a missing '=' as error 14", () => {
    const result = compileInChild(program(" W A * B"));

    expect(errorsOf(result).map((e) => e.code)).toEqual([14]);
  });

  it("compiles the bundled example it borrows its header from", () => {
    expect(compileInChild(EXAMPLES[0].code)).toEqual({ success: true });
  });
});

/**
 * Where an error says it is.
 *
 * Every one of these reported a line the reader could not act on. Monaco places
 * its squiggle from `error.line`/`error.column`, so a wrong line is not just
 * cosmetic — the marker lands somewhere else in the file, or off the end of it.
 */
describe("error positions", () => {
  it("reports a misplaced GND on the line it is written, not at its pin number", () => {
    // Pin 10 should be GND. Name it something else and the pin declaration on
    // line 4 is what is wrong.
    const source = EXAMPLES[0].code.replace("J  GND", "J  L");
    const errors = errorsOf(compileInChild(source));

    expect(errors.map((e) => e.code)).toEqual([8]);
    // Line 4, not "line 10" — which is the pin number this used to pass through.
    expect(errors[0].line).toBe(4);
  });

  it("reports a missing clock on the equation that needs one", () => {
    const example = EXAMPLES.find((e) => e.galType === "GAL20RA10")!;
    const lines = example.code.split("\n");
    const clockLine = lines.findIndex((l) => l.startsWith("Y1.CLK"));
    const registeredLine = lines.findIndex((l) => l.startsWith("Y1.R"));

    // Drop the clock definition for Y1, keeping everything else.
    lines.splice(clockLine, 1);
    const errors = errorsOf(compileInChild(lines.join("\n")));

    expect(errors.map((e) => e.code)).toEqual([41]);
    expect(errors[0].message).toContain("pin 23");
    // `registeredLine` is a 0-based index into the *original* lines, and the
    // removed clock line comes after it, so it is still the right 1-based line.
    expect(errors[0].line).toBe(registeredLine + 1);
    expect(errors[0].line).toBeGreaterThan(0);
  });

  it("does not print the line twice", () => {
    // Message 1 used to carry its own "Line 1:" prefix while every renderer
    // prepends `error.line`, giving "Line 4: Line 1: type of GAL expected".
    const errors = errorsOf(compileInChild("NOTAGAL\nsig\n"));

    expect(errors[0].code).toBe(1);
    expect(errors[0].message).not.toMatch(/^Line/);
  });
});

/**
 * How many errors one mistake is worth.
 *
 * The pin-declaration loop runs once per pin on the device, and its fallback
 * branch neither consumed a token nor stopped, so a single problem was reported
 * over and over — 23 times for a file containing nothing but a GAL type.
 */
describe("error volume", () => {
  it("reports a truncated file once, as end of file", () => {
    const errors = errorsOf(compileInChild("GAL16V8\n"));

    expect(errors.map((e) => e.code)).toEqual([2]);
  });

  it("reports one bad pin name once, not once per remaining pin", () => {
    const source = EXAMPLES[0].code.replace("B  C   D", "B  ?   D");
    const errors = errorsOf(compileInChild(source));

    // The lexer rejects '?' before the parser ever sees it; either way the
    // point is that one bad character does not scale with the pin count.
    expect(errors.length).toBeLessThanOrEqual(2);
  });
});

/**
 * A first line that is not a GAL type.
 *
 * Lexer errors end the pipeline before `parseGalType` runs, so gibberish on line
 * 1 produced a list of "Unexpected character" notes and never said the one thing
 * that mattered: line 1 has to name the device.
 */
describe("missing GAL type", () => {
  it("says a GAL type was expected even when line 1 does not tokenize", () => {
    const errors = errorsOf(compileInChild("!!!! @@@@\nsig\n"));

    expect(errors.map((e) => e.code)).toContain(1);
    expect(errors[0].code).toBe(1);
    expect(errors[0].line).toBe(1);
  });

  it("stays quiet about the GAL type when line 1 declares one", () => {
    // An illegal character further down must report only itself.
    const source = EXAMPLES[0].code.replace(" W = A * B * C", " W = A ?? B");
    const errors = errorsOf(compileInChild(source));

    expect(errors.map((e) => e.code)).not.toContain(1);
  });
});
