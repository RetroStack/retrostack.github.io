/**
 * Numbers and comments the lexer took for something else.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";

type Variant = Parameters<typeof assemble>[1];
const build = (source: string, variant: Variant = "z80-zilog") => {
  const result = assemble(source, variant);
  return { origin: result.origin, bytes: [...result.binary], said: result.errors.map((error) => `${error.severity} ${error.line}: ${error.message}`) };
};

describe("a hex number that begins 0B", () => {
  it("is the hex number its H says it is, not a binary one cut short", () => {
    // 0B0H was read as the binary number 0B0 with an H left over: zero, and no word of it.
    expect(build("  DB 0B0H, 0BFH, 0B1H, 0BH\n")).toEqual({ origin: 0, bytes: [0xb0, 0xbf, 0xb1, 0x0b], said: [] });
    expect(build("  DB 0b0h\n").bytes).toEqual([0xb0]);
  });

  it("is that in an ORG, an EQU and an operand", () => {
    expect(build("  ORG 0B000H\n  NOP\n")).toMatchObject({ origin: 0xb000, bytes: [0x00], said: [] });
    expect(build("PORT: EQU 0B0H\n  LD A,PORT\n  LD HL,0B123H\n")).toMatchObject({ bytes: [0x3e, 0xb0, 0x21, 0x23, 0xb1], said: [] });
    expect(build("  MVI A,0B0H\n", "i8080-intel")).toMatchObject({ bytes: [0x3e, 0xb0], said: [] });
  });

  it("leaves binary numbers what they were, with either mark", () => {
    expect(build("  DB 0b101, 0B11, 101B, 11b, %110\n")).toEqual({ origin: 0, bytes: [5, 3, 5, 3, 6], said: [] });
  });

  it("says so when a binary number has a digit that is not one", () => {
    // 0b12 was 1, and the 2 a number of its own after it.
    const { said } = build("  DB 0b12\n");

    expect(said.join(" | ")).toMatch(/0b12/);
  });
});

describe("a comment that opens with two characters", () => {
  it("is a comment in the syntaxes that have //", () => {
    // Only the first character of a comment mark was ever looked at, so // was two divisions.
    for (const variant of ["z80-modern", "z80-sjasm"] as const) {
      expect([variant, build("// a remark at the start\n  NOP // and one after an instruction\n  LD A,8/2 // and a division is still one\n", variant)]).toEqual([
        variant,
        { origin: 0, bytes: [0x00, 0x3e, 0x04], said: [] },
      ]);
    }
  });

  it("is not one in a syntax that has no such mark", () => {
    expect(build("  NOP // not a remark here\n", "z80-zilog").said).not.toEqual([]);
  });
});
