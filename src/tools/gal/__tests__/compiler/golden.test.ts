/**
 * Golden JEDEC output for the compiler.
 *
 * Every case compiles `fixtures/<slug>.pld` and checks the formatted JEDEC
 * text byte-for-byte against `fixtures/<slug>.jed`, together with the scalar
 * result fields listed in CASES. The fixtures were recorded from the compiler
 * as it stood before the per-chip table refactor, so a difference here is a
 * behaviour change that has to be explained, not a fixture to be refreshed.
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
  { slug: "tristate-outputs-gal16v8", galType: "GAL16V8", mode: "MODE2", fuseChecksum: 0x1dd1, fileChecksum: 0x4ebe },
  { slug: "gal22v10-example", galType: "GAL22V10", mode: undefined, fuseChecksum: 0x3995, fileChecksum: 0x79ca },
  { slug: "gal20ra10-example", galType: "GAL20RA10", mode: undefined, fuseChecksum: 0x1ecb, fileChecksum: 0x4c1e },
  // No bundled example targets the GAL20V8; these are the three GAL16V8
  // examples re-pinned to the 24-pin part so that each operating mode of the
  // GAL20V8 code paths has a recorded output too.
  { slug: "simple-gates-gal20v8", galType: "GAL20V8", mode: "MODE1", fuseChecksum: 0x2788, fileChecksum: 0x5f23 },
  { slug: "tristate-outputs-gal20v8", galType: "GAL20V8", mode: "MODE2", fuseChecksum: 0x22cc, fileChecksum: 0x5661 },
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

describe("bundled UI examples", () => {
  it.each(EXAMPLES)("UI example $name compiles", ({ code }) => {
    expect(compile(code)).toMatchObject({ success: true });
  });
});
