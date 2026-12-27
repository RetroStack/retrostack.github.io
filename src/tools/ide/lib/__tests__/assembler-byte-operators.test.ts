/**
 * The 6502's low- and high-byte operators: `#<ADDR` and `#>ADDR`.
 *
 * Every 6502 assembler the IDE offers a syntax of writes them, and a pointer
 * is set up with nothing else. They were refused as "Invalid expression",
 * though the lexer and the parser both passed them on.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";

type Variant = Parameters<typeof assemble>[1];
const build = (source: string, variant: Variant) => {
  const result = assemble(source, variant);
  return { errors: result.errors.map((error) => error.message), bytes: [...result.binary] };
};
const SIX502 = ["m6502-standard", "m6502-ca65", "m6502-dasm", "m6502-merlin"] as const;

describe("#< and #> on the 6502", () => {
  it.each(SIX502)("take the low and the high byte of an address in %s", (variant) => {
    const org = variant === "m6502-ca65" ? ".org" : "ORG";
    const source = [`  ${org} $1234`, "MSG:", "  LDA #<MSG", "  LDX #>MSG", ""].join("\n");

    expect(build(source, variant)).toEqual({ errors: [], bytes: [0xa9, 0x34, 0xa2, 0x12] });
  });

  it("bind as a minus sign does, as ca65 and DASM have it: brackets take the byte of a sum", () => {
    // The low byte of $1234, and one more.
    expect(build("  LDA #<$1234+1\n  LDX #>$1234+1\n", "m6502-standard")).toEqual({ errors: [], bytes: [0xa9, 0x35, 0xa2, 0x13] });
    // $12F0 + $20 = $1310: the low byte is $10, and the high byte has the carry.
    expect(build("  LDA #<($12F0+$20)\n  LDX #>($12F0+$20)\n", "m6502-standard")).toEqual({ errors: [], bytes: [0xa9, 0x10, 0xa2, 0x13] });
  });

  it("read a label that is defined further down", () => {
    const source = ["  ORG $0200", "  LDA #<LATER", "  LDX #>LATER", "  RTS", "LATER:", "  BRK", ""].join("\n");

    // LATER is at $0205.
    expect(build(source, "m6502-standard")).toEqual({ errors: [], bytes: [0xa9, 0x05, 0xa2, 0x02, 0x60, 0x00] });
  });

  it("work in a data directive", () => {
    expect(build("  ORG $C000\nTABLE:\n  .BYTE <TABLE, >TABLE\n", "m6502-standard")).toEqual({ errors: [], bytes: [0x00, 0xc0] });
  });

  it("leave the shifts as they were", () => {
    expect(build("  LDA #1<<4\n  LDX #$80>>3\n", "m6502-standard")).toEqual({ errors: [], bytes: [0xa9, 0x10, 0xa2, 0x10] });
  });
});

describe("< and > elsewhere", () => {
  it("are not byte operators on the 6800, where Motorola's assemblers use them to force an addressing mode", () => {
    for (const variant of ["m6800-motorola", "m6800-as"] as const) {
      const { errors, bytes } = build("  ORG $1234\nMSG:\n  LDAA #<MSG\n", variant);
      // Not the low byte: the operator is not the 6502's here.
      expect(bytes).not.toEqual([0x86, 0x34]);
      expect(errors.length).toBeGreaterThan(0);
    }
  });

  it("are not byte operators on the Z80", () => {
    expect(build("  ORG 1234H\nMSG:\n  LD A,<MSG\n", "z80-zilog").errors.length).toBeGreaterThan(0);
  });
});
