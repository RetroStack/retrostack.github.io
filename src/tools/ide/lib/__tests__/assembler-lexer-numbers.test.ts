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

describe("a word that could be a hex number, inside an expression", () => {
  // A number begins with a digit, or with the $ of a hex one: FFH is a name,
  // and `LD A,FFH` says it is undefined. Inside an expression the same word
  // was read as 255, so `LD A,FFH+1` was a different complaint, and a label
  // that was never defined but is spelled like hex, BEEFH, was a number
  // without a word.
  it("is a name there too, and undefined when nothing defines it", () => {
    expect(build("  LD A,FFH\n").said).toEqual(["error 1: Undefined symbol: FFH"]);
    // The cause, where each said only "Invalid expression".
    expect(build("  LD A,FFH+1\n").said).toEqual(["error 1: Undefined symbol: FFH (in FFH+1)"]);
    expect(build("  LD HL,BEEFH+1\n").said).toEqual(["error 1: Undefined symbol: BEEFH (in BEEFH+1)"]);
    expect(build("  LD A,1+AH\n").said).toEqual(["error 1: Undefined symbol: AH (in 1+AH)"]);
  });

  it("is the label it names when there is one", () => {
    expect(build("BEEFH: EQU 1234H\n  LD HL,BEEFH+1\n")).toMatchObject({ bytes: [0x21, 0x35, 0x12], said: [] });
    // Defined below the line that uses it.
    expect(build("  LD HL,BEEFH+1\n  NOP\nBEEFH:\n")).toMatchObject({ bytes: [0x21, 0x05, 0x00, 0x00], said: [] });
  });

  it("is still a number with a digit before it, or written in one of the other ways", () => {
    expect(build("  LD A,0FFH-1\n  LD A,$FF-1\n  LD A,0x10+1\n  LD A,10H+1\n")).toMatchObject({ bytes: [0x3e, 0xfe, 0x3e, 0xfe, 0x3e, 0x11, 0x3e, 0x11], said: [] });
    expect(build("  LD A,%1010+1\n  LD A,0b101+1\n  LD A,1010B+1\n")).toMatchObject({ bytes: [0x3e, 0x0b, 0x3e, 0x06, 0x3e, 0x0b], said: [] });
    expect(build("  LDA #$FF-1\n", "m6502-standard")).toMatchObject({ bytes: [0xa9, 0xfe], said: [] });
  });
});
