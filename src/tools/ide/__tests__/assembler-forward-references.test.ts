/**
 * A symbol used before the line that gives it its value: in EQU, in a
 * reserved size and in ORG, where the first pass has to guess, and the guess
 * used to stand.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";

const build = (source: string) => {
  const result = assemble(source, "z80-zilog");
  return { ...result, bytes: [...result.binary], symbol: (name: string) => result.symbols.get(name) };
};

describe("a symbol defined from ones that come later", () => {
  it("gets their value, not zero", () => {
    // The usual way to count a table. It assembled as LD B,0 and said it had succeeded.
    const result = build("COUNT: EQU TEND-TABLE\n  LD B,COUNT\nTABLE:\n  DB 1,2,3\nTEND:\n");

    expect(result.errors).toEqual([]);
    expect(result.symbol("COUNT")).toBe(3);
    expect(result.bytes).toEqual([0x06, 0x03, 1, 2, 3]);
  });

  it("is followed through a chain of them", () => {
    const result = build("FIRST: EQU SECOND+1\nSECOND: EQU THIRD+1\nTHIRD: EQU 5\n  DB FIRST,SECOND,THIRD\n");

    expect(result.errors).toEqual([]);
    expect(result.bytes).toEqual([7, 6, 5]);
  });
});

describe("space reserved by a size that comes later", () => {
  it("moves everything after it, in both passes alike", () => {
    // The first pass reserved nothing and the second four bytes, so AFTER was
    // one address in the symbol table and another in the program.
    const result = build("  JP AFTER\nBUF:\n  DS SIZE\nAFTER:\n  HALT\nSIZE: EQU 4\n");

    expect(result.errors).toEqual([]);
    expect(result.symbol("AFTER")).toBe(7);
    expect(result.bytes).toEqual([0xc3, 0x07, 0x00, 0, 0, 0, 0, 0x76]);
    expect(result.sourceMap.map((entry) => entry.address)).toEqual([0, 3, 7]);
  });
});

describe("an ORG at an address that comes later", () => {
  it("puts the program there", () => {
    const result = build(".ORG BASE\nSTART:\n  JP START\nBASE: EQU 0x8000\n");

    expect(result.errors).toEqual([]);
    expect(result.origin).toBe(0x8000);
    expect(result.symbol("START")).toBe(0x8000);
    expect(result.bytes).toEqual([0xc3, 0x00, 0x80]);
  });
});

describe("symbols that can never settle", () => {
  it("are an error that names them, not a value from whichever pass was last", () => {
    const result = build("ONE: EQU TWO+1\nTWO: EQU ONE+1\n  DB ONE\n");

    expect(result.success).toBe(false);
    expect(result.errors).toEqual([expect.objectContaining({ severity: "error", line: 1, message: expect.stringMatching(/ONE, TWO/) })]);
  });

  it("are still an error when they name nothing at all", () => {
    const result = build("VALUE: EQU NOWHERE\n  DS ALSO_NOWHERE\n");

    expect(result.success).toBe(false);
    expect(result.errors.map((error) => error.message)).toEqual(["Undefined symbol: NOWHERE", "Undefined symbol: ALSO_NOWHERE"]);
  });
});
