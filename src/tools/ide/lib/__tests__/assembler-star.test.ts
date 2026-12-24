/**
 * What `*` means in the syntaxes where a line may open with it as a comment:
 * Motorola, Motorola AS, EDTASM and Merlin.
 *
 * It was a comment wherever it stood, so `LDAA #4*8` assembled as `LDAA #4`
 * and said nothing.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";

type Variant = Parameters<typeof assemble>[1];
const build = (source: string, variant: Variant) => {
  const result = assemble(source, variant);
  return { errors: result.errors.map((error) => error.message), bytes: [...result.binary] };
};

describe("a star after something else on the line", () => {
  it("multiplies", () => {
    expect(build("  LDAA #4*8\n", "m6800-motorola")).toEqual({ errors: [], bytes: [0x86, 32] });
    expect(build("  LDAA #4*8\n", "m6800-as")).toEqual({ errors: [], bytes: [0x86, 32] });
    expect(build("  LD A,4*8\n", "z80-edtasm")).toEqual({ errors: [], bytes: [0x3e, 32] });
    expect(build("  LDA #4*8\n", "m6502-merlin")).toEqual({ errors: [], bytes: [0xa9, 32] });
  });

  it("multiplies in a directive too", () => {
    expect(build("  FCB 3*5,2\n", "m6800-motorola")).toEqual({ errors: [], bytes: [15, 2] });
  });

  it("is where the line is assembled, when it stands where a value does", () => {
    // BRA * is the usual way to stop: a branch to itself, two bytes back from the next instruction.
    expect(build("  ORG $0100\n  BRA *\n", "m6800-motorola")).toEqual({ errors: [], bytes: [0x20, 0xfe] });
    expect(build("  ORG $0300\n  JMP *\n", "m6502-merlin")).toEqual({ errors: [], bytes: [0x4c, 0x00, 0x03] });
    expect(build("  ORG $0100\n  FDB *+2\n", "m6800-motorola")).toEqual({ errors: [], bytes: [0x01, 0x02] });
  });
});

describe("a star that opens the line", () => {
  it("is still a comment, indented or not", () => {
    for (const variant of ["m6800-motorola", "m6800-as", "z80-edtasm", "m6502-merlin"] as const) {
      expect([variant, build("* a remark with 4*8 in it\n   * and another\n  NOP\n", variant).errors]).toEqual([variant, []]);
    }
    expect(build("* a remark\n  NOP\n", "m6800-motorola").bytes).toEqual([0x01]);
  });
});

describe("the syntaxes that never took a star for a comment", () => {
  it("multiply as they did", () => {
    expect(build("  LD A,4*8\n", "z80-zilog")).toEqual({ errors: [], bytes: [0x3e, 32] });
    expect(build("  LDA #4*8\n", "m6502-standard")).toEqual({ errors: [], bytes: [0xa9, 32] });
  });
});
