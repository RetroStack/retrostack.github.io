import { spawnSync } from "child_process";
import path from "path";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import type { CompilerError } from "@/tools/gal/lib/compiler/types";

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
