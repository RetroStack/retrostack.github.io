/**
 * The displacement in (IX+d) and (IY+d): any expression, where only a
 * decimal number used to be understood.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";

const build = (source: string, variant: Parameters<typeof assemble>[1] = "z80-zilog") => {
  const result = assemble(source, variant);
  return { bytes: [...result.binary], said: result.errors.map((error) => `${error.severity} ${error.line}: ${error.message}`) };
};

describe("a Z80 indexed operand's displacement", () => {
  it("is still a decimal number, with either sign, or nothing at all", () => {
    expect(build("  LD A,(IX+5)\n  LD B,(IY-3)\n  LD C,(IX)\n  LD (IY+127),A\n  LD (IX-128),B\n")).toEqual({
      bytes: [0xdd, 0x7e, 0x05, 0xfd, 0x46, 0xfd, 0xdd, 0x4e, 0x00, 0xfd, 0x77, 0x7f, 0xdd, 0x70, 0x80],
      said: [],
    });
  });

  it("is a hex number in any of the ways one is written", () => {
    // Each of these was "Unknown instruction or invalid operands".
    expect(build("  LD A,(IX+$10)\n  LD A,(IX+10H)\n  LD A,(IX+0x10)\n  LD A,(IY-0FH)\n")).toEqual({
      bytes: [0xdd, 0x7e, 0x10, 0xdd, 0x7e, 0x10, 0xdd, 0x7e, 0x10, 0xfd, 0x7e, 0xf1],
      said: [],
    });
  });

  it("is a symbol, defined before or after, and an expression of them", () => {
    const source = ["  LD A,(IX+SPR_X)", "  LD (IY+SPR_Y),A", "  INC (IX+SPR_X+1)", "  LD B,(IX-BACK)", "SPR_X: EQU 4", "SPR_Y: EQU SPR_X+2", "BACK: EQU 2", ""].join("\n");

    expect(build(source)).toEqual({ bytes: [0xdd, 0x7e, 0x04, 0xfd, 0x77, 0x06, 0xdd, 0x34, 0x05, 0xdd, 0x46, 0xfe], said: [] });
  });

  it("goes where each form of instruction keeps it", () => {
    const source = [
      "OFS: EQU 7",
      "  LD (IX+OFS),55H", // the displacement before the value
      "  ADD A,(IY+OFS)",
      "  CP (IX+OFS)",
      "  BIT 3,(IX+OFS)", // the displacement before the opcode
      "  SET 0,(IY+OFS)",
      "  RLC (IX+OFS)",
      "  DEC (IY+OFS)",
      "",
    ].join("\n");

    expect(build(source)).toEqual({
      bytes: [
        0xdd, 0x36, 0x07, 0x55,
        0xfd, 0x86, 0x07,
        0xdd, 0xbe, 0x07,
        0xdd, 0xcb, 0x07, 0x5e,
        0xfd, 0xcb, 0x07, 0xc6,
        0xdd, 0xcb, 0x07, 0x06,
        0xfd, 0x35, 0x07,
      ],
      said: [],
    });
  });

  it("keeps every address after it right while its symbol is still unknown", () => {
    // The size of the instruction must not depend on the value.
    const source = ["  LD A,(IX+LATER)", "  JP DONE", "DONE:", "  NOP", "LATER: EQU 9", ""].join("\n");

    expect(build(source)).toEqual({ bytes: [0xdd, 0x7e, 0x09, 0xc3, 0x06, 0x00, 0x00], said: [] });
  });

  it("says so when it does not fit in a byte, by number or by symbol", () => {
    // A decimal one out of range was "Unknown instruction"; it is an instruction, with a displacement too far.
    const far = build("FAR: EQU 200\n  LD A,(IX+128)\n  LD A,(IY-129)\n  LD A,(IX+FAR)\n");

    expect(far.said).toEqual([
      expect.stringMatching(/^error 2: .*128.*-128 to 127/),
      expect.stringMatching(/^error 3: .*-129.*-128 to 127/),
      expect.stringMatching(/^error 4: .*200.*-128 to 127/),
    ]);
  });

  it("names a symbol that is not defined", () => {
    expect(build("  LD A,(IX+NOWHERE)\n").said).toEqual([expect.stringMatching(/^error 1: Undefined symbol: NOWHERE/)]);
  });

  it("is read the same in the other Z80 syntaxes", () => {
    expect(build("  ld a,(ix+$10)\n", "z80-modern").bytes).toEqual([0xdd, 0x7e, 0x10]);
    expect(build("  LD A,(IX+10H)\n", "z80-sjasm").bytes).toEqual([0xdd, 0x7e, 0x10]);
  });
});
