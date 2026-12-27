/**
 * A CUPL source, which this tool does not read.
 *
 * WinCUPL saves its sources as .pld too, so they are opened here by people
 * who have every reason to think they will compile. They were refused with
 * "type of GAL expected", which says nothing of why: the file is in another
 * language. The source is told so, once, on its first line.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { compile } from "@/tools/gal/lib/compiler/compile";
import { looksLikeCupl } from "@/tools/gal/lib/compiler/cupl";
import { CUPL_SOURCE_MESSAGE } from "@/tools/gal/lib/compiler/errors";
import { EXAMPLES } from "@/tools/gal/lib/examples";

const CUPL = readFileSync(path.join(__dirname, "fixtures", "cupl-and-gate.pld"), "utf8");
const errorsOf = (source: string) => {
  const result = compile(source);
  return result.success ? [] : result.errors;
};

describe("a CUPL source", () => {
  it("is told what it is and what this tool reads, in one error on its first line", () => {
    expect(errorsOf(CUPL)).toEqual([expect.objectContaining({ code: 1, line: 1, column: 1, message: CUPL_SOURCE_MESSAGE })]);
    expect(CUPL_SOURCE_MESSAGE).toBe(
      "This looks like a CUPL source (Name, PartNo, Device). The GAL Assembler reads GALasm sources, which name the device on line 1: GAL16V8, GAL20V8, GAL22V10 or GAL20RA10.",
    );
  });

  it("is known by two of its header fields, however they are cased and wherever they start", () => {
    expect(looksLikeCupl("Name x ;\nDevice g22v10 ;")).toBe(true);
    expect(looksLikeCupl("  NAME x;\r\n\tpartno 1 ;")).toBe(true);
    expect(looksLikeCupl("/* header */\n\nPartNo 00 ;\nDEVICE g16v8 ;\n")).toBe(true);
  });

  it("is not seen in one field alone, in a field with no semicolon, or in a word that only starts like one", () => {
    expect(looksLikeCupl("Name x ;")).toBe(false);
    expect(looksLikeCupl("Name x\nDevice y")).toBe(false);
    expect(looksLikeCupl("Names x ;\nDevices y ;")).toBe(false);
    expect(looksLikeCupl("")).toBe(false);
  });

  it("is not seen in the bundled examples, which compile as before", () => {
    for (const example of EXAMPLES) {
      expect(looksLikeCupl(example.code)).toBe(false);
      expect(compile(example.code).success).toBe(true);
    }
  });
});

describe("a source that is neither", () => {
  it("keeps the plain message where the first line names no device and nothing says CUPL", () => {
    expect(errorsOf("hello\nworld")[0]).toMatchObject({ code: 1, line: 1, message: "type of GAL expected (GAL16V8, GAL20V8, GAL22V10, or GAL20RA10)" });
  });

  it("keeps a GALasm source's own errors, whatever its description says of Name and Device", () => {
    const source = `${EXAMPLES[0].code.replace("W = A * B * C", "W = A * NOPE")}\nName x ;\nDevice y ;\n`;

    expect(errorsOf(source).map((error) => error.code)).toEqual([11]);
  });

  it("answers at once for a line made to be slow to match", () => {
    const started = performance.now();
    looksLikeCupl(`Name ${" ".repeat(200_000)}\nDevice ${"\t ".repeat(100_000)}`);
    expect(performance.now() - started).toBeLessThan(500);
  });
});
