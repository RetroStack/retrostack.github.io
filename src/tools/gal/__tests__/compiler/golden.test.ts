/**
 * Golden JEDEC output for the compiler.
 *
 * Every case compiles `fixtures/<slug>.pld` and checks the formatted JEDEC
 * text byte-for-byte against `fixtures/<slug>.jed`, together with the scalar
 * result fields listed in CASES. The fixtures were recorded from the compiler
 * as it stood before the per-chip table refactor, so a difference here is a
 * behaviour change that has to be explained, not a fixture to be refreshed.
 *
 * Four were re-recorded since, for one such change: the tristate pair, the
 * GAL22V10 and the GAL20RA10 examples had been recorded with their outputs'
 * product terms missing, cleared by the control equations beside them. Their
 * new rows were read back against the sources by hand. None of the fixtures
 * has been compared with GALasm's own output.
 *
 * When an output change is intentional, re-record with
 *
 *   UPDATE_GOLDENS=1 npx jest src/__tests__/compiler/golden.test.ts
 *
 * which rewrites the .jed files instead of comparing against them. The scalar
 * fields are still asserted in that mode, so a stale CASES row fails with the
 * new values to copy in.
 */
import { readFileSync, writeFileSync } from "fs";
import path from "path";
import { compile } from "@/tools/gal/lib/compiler/index";
import { formatError } from "@/tools/gal/lib/compiler/errors";
import type { CompileResult, GalType, OperatingMode } from "@/tools/gal/lib/compiler/types";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { rowIsCleared, rowLiterals } from "@/tools/gal/__tests__/compiler/helpers/readBack";

const FIXTURES = path.join(__dirname, "fixtures");
const UPDATE_GOLDENS = process.env.UPDATE_GOLDENS === "1";

interface GoldenCase {
  slug: string;
  galType: GalType;
  /** GAL16V8/GAL20V8 report their operating mode; the other chips have none. */
  mode: OperatingMode | undefined;
  fuseChecksum: number;
  fileChecksum: number;
}

const CASES: GoldenCase[] = [
  { slug: "simple-gates-gal16v8", galType: "GAL16V8", mode: "MODE1", fuseChecksum: 0x2152, fileChecksum: 0x55ee },
  { slug: "4-bit-counter-gal16v8", galType: "GAL16V8", mode: "MODE3", fuseChecksum: 0x3e0d, fileChecksum: 0x929f },
  { slug: "tristate-outputs-gal16v8", galType: "GAL16V8", mode: "MODE2", fuseChecksum: 0x25a8, fileChecksum: 0x5da4 },
  { slug: "gal22v10-example", galType: "GAL22V10", mode: undefined, fuseChecksum: 0x4478, fileChecksum: 0x8d7c },
  { slug: "gal20ra10-example", galType: "GAL20RA10", mode: undefined, fuseChecksum: 0x4581, fileChecksum: 0x9404 },
  // No bundled example targets the GAL20V8; these are the three GAL16V8
  // examples re-pinned to the 24-pin part so that each operating mode of the
  // GAL20V8 code paths has a recorded output too.
  { slug: "simple-gates-gal20v8", galType: "GAL20V8", mode: "MODE1", fuseChecksum: 0x2788, fileChecksum: 0x5f23 },
  { slug: "tristate-outputs-gal20v8", galType: "GAL20V8", mode: "MODE2", fuseChecksum: 0x2ca1, fileChecksum: 0x687e },
  { slug: "4-bit-counter-gal20v8", galType: "GAL20V8", mode: "MODE3", fuseChecksum: 0x4b0f, fileChecksum: 0xa7cf },
];

function compileFixture(slug: string): CompileResult {
  const source = readFileSync(path.join(FIXTURES, `${slug}.pld`), "utf8");
  const result = compile(source);
  if (!result.success) {
    throw new Error(
      `${slug}.pld failed to compile:\n${result.errors.map(formatError).join("\n")}`
    );
  }
  return result;
}

describe("golden JEDEC output", () => {
  it.each(CASES)("$slug", ({ slug, galType, mode, fuseChecksum, fileChecksum }) => {
    const result = compileFixture(slug);
    const jedPath = path.join(FIXTURES, `${slug}.jed`);

    if (UPDATE_GOLDENS) {
      writeFileSync(jedPath, result.jedecText);
    } else {
      expect(result.jedecText).toBe(readFileSync(jedPath, "utf8"));
    }

    expect(result.galType).toBe(galType);
    expect(result.mode).toBe(mode);
    expect(result.fuseChecksum).toBe(fuseChecksum);
    expect(result.fileChecksum).toBe(fileChecksum);
  });
});

describe("what the tristate example burns", () => {
  // Read back from the fuse matrix rather than from a recorded file: the
  // recorded file once held the very fault it was there to catch, with the
  // terms of Y1 and Y3 missing.
  const result = compileFixture("tristate-outputs-gal16v8");
  const literals = (pin: number, offset: number) => rowLiterals(result, pin, offset);
  const isCleared = (pin: number, offset: number) => rowIsCleared(result, pin, offset);

  it("Y1.T = B, enabled by /A", () => {
    expect(literals(19, 0)).toEqual(["/A"]);
    expect(literals(19, 1)).toEqual(["B"]);
    expect(isCleared(19, 2)).toBe(true);
  });

  it("Y2.T = C + D, with no enable equation and so always enabled", () => {
    expect(literals(18, 0)).toEqual([]);
    expect(isCleared(18, 0)).toBe(false);
    expect([literals(18, 1), literals(18, 2)]).toEqual([["C"], ["D"]]);
    expect(isCleared(18, 3)).toBe(true);
  });

  it("Y3.T = /G, enabled by E * F", () => {
    expect(literals(17, 0)).toEqual(["E", "F"]);
    expect(literals(17, 1)).toEqual(["/G"]);
    expect(isCleared(17, 2)).toBe(true);
  });
});

describe("bundled UI examples", () => {
  it.each(EXAMPLES)("UI example $name compiles", ({ code }) => {
    expect(compile(code)).toMatchObject({ success: true });
  });
});
