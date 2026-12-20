/**
 * Which form of an instruction a 6502 or 6800 operand gets, when the operand
 * is not a plain number.
 *
 * Both tables choose between a one-byte and a two-byte address from the
 * operand's text, before any symbol has a value. A name or an expression has
 * to be given a form that holds whatever it turns out to be.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";

type Variant = Parameters<typeof assemble>[1];

const build = (source: string, variant: Variant) => {
  const result = assemble(source, variant);
  const said = (severity: string) => result.errors.filter((error) => error.severity === severity).map((error) => `${error.line}: ${error.message}`);
  return { bytes: [...result.binary].map((byte) => byte.toString(16).padStart(2, "0")).join(" "), errors: said("error"), warnings: said("warning") };
};

describe("a 6502 indexed operand that is a name", () => {
  const m6502 = (source: string) => build(source, "m6502-standard");

  it.each([
    ["STX ZP,Y", "96 10"],
    ["STY ZP,X", "94 10"],
    ["LDX ZP+1,Y", "be 11 00"],
  ])("%s assembles, where the two that have only a zero-page form used to be refused", (line, bytes) => {
    // STX and STY have no absolute indexed form. A name was always given the
    // absolute one, so `STX ZP,Y` was "Unknown instruction or invalid operands"
    // however small ZP was. LDX has both, and keeps the one that holds anything.
    expect(m6502(`ZP EQU $10\n  ${line}\n`)).toEqual({ bytes, errors: [], warnings: [] });
  });

  it("takes the same forms when the name is defined after it is used", () => {
    expect(m6502("  STX ZP,Y\n  STY ZP,X\nZP EQU $10\n")).toEqual({ bytes: "96 10 94 10", errors: [], warnings: [] });
  });

  it("says so when the name turns out not to fit the one byte there is", () => {
    expect(m6502("FAR EQU $1234\n  STX FAR,Y\n")).toEqual({ bytes: "96 34", errors: [], warnings: ["2: 4660 does not fit in 8 bits. It was cut to 52 (34H)."] });
  });

  it("still takes a number as written, and a name with an absolute form as absolute", () => {
    expect(m6502("ZP EQU $10\n  STX $10,Y\n  STA ZP,X\n  STA $10,X\n").bytes).toBe("96 10 9d 10 00 95 10");
  });
});

describe("a 6800 operand that is an expression", () => {
  const m6800 = (source: string) => build(source, "m6800-motorola");

  it.each([
    ["STAA 4*64", "b7 01 00"],
    ["LDAA 255+1", "b6 01 00"],
    ["STAA 2*BASE", "b7 02 00"],
  ])("%s gets the extended form, which holds what it comes to", (line, bytes) => {
    // The form was chosen by reading the text as far as it was a number:
    // `4*64` was 4, a direct address, and the byte written for 256 was 00.
    // The value was stored at address 0, and nothing said so.
    expect(m6800(`BASE EQU $0100\n  ${line}\n`)).toMatchObject({ bytes, errors: [] });
  });

  it("still gives a plain number the form its size asks for", () => {
    expect(m6800("  STAA $10\n  STAA $0100\n  LDAA 16\n").bytes).toBe("97 10 b7 01 00 96 10");
  });
});
