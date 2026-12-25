import { M6502OpcodeTable } from "@/tools/ide/lib/cpu/m6502/assembler";
import { assemble } from "@/tools/ide/lib/assembler-service";

const table = new M6502OpcodeTable();

/**
 * Helper: look up an instruction and return the full encoded bytes
 * (opcode byte(s) followed by operand bytes).
 */
function encode(
  mnemonic: string,
  operands: { type: string; value: string | number }[],
): number[] | null {
  const entry = table.lookup(mnemonic, operands);
  if (!entry) return null;

  const result = [...entry.bytes];

  if (entry.immediateBytes) {
    for (const spec of entry.immediateBytes) {
      const op = operands[spec.operandIndex];
      let val: number;
      if (typeof op.value === "number") {
        val = op.value;
      } else {
        // Extract hex digits from strings like "($FFFC)", "($10,X)", "($20),Y"
        const hexMatch = String(op.value).match(/\$([0-9A-Fa-f]+)/);
        val = hexMatch ? parseInt(hexMatch[1], 16) : parseInt(String(op.value), 16);
      }

      if (spec.relative) {
        // Convert signed offset to unsigned byte
        val = val & 0xff;
      }

      if (spec.size === 1) {
        result.push(val & 0xff);
      } else {
        // Little-endian 16-bit
        result.push(val & 0xff);
        result.push((val >> 8) & 0xff);
      }
    }
  }

  return result;
}

describe("M6502 Assembler Opcode Table", () => {
  // --- Required 20 tests ---

  it("LDA #$FF → [0xA9, 0xFF]", () => {
    expect(encode("LDA", [{ type: "immediate", value: 0xff }])).toEqual([0xa9, 0xff]);
  });

  it("LDA $10 → [0xA5, 0x10]", () => {
    expect(encode("LDA", [{ type: "address", value: 0x10 }])).toEqual([0xa5, 0x10]);
  });

  it("LDA $1234 → [0xAD, 0x34, 0x12]", () => {
    expect(encode("LDA", [{ type: "address", value: 0x1234 }])).toEqual([0xad, 0x34, 0x12]);
  });

  it("STA $0300 → [0x8D, 0x00, 0x03]", () => {
    expect(encode("STA", [{ type: "address", value: 0x0300 }])).toEqual([0x8d, 0x00, 0x03]);
  });

  it("ADC #$42 → [0x69, 0x42]", () => {
    expect(encode("ADC", [{ type: "immediate", value: 0x42 }])).toEqual([0x69, 0x42]);
  });

  it("JMP $4000 → [0x4C, 0x00, 0x40]", () => {
    expect(encode("JMP", [{ type: "address", value: 0x4000 }])).toEqual([0x4c, 0x00, 0x40]);
  });

  it("JSR $1000 → [0x20, 0x00, 0x10]", () => {
    expect(encode("JSR", [{ type: "address", value: 0x1000 }])).toEqual([0x20, 0x00, 0x10]);
  });

  it("RTS → [0x60]", () => {
    expect(encode("RTS", [])).toEqual([0x60]);
  });

  it("NOP → [0xEA]", () => {
    expect(encode("NOP", [])).toEqual([0xea]);
  });

  it("TAX → [0xAA]", () => {
    expect(encode("TAX", [])).toEqual([0xaa]);
  });

  it("INX → [0xE8]", () => {
    expect(encode("INX", [])).toEqual([0xe8]);
  });

  it("INC $10 → [0xE6, 0x10]", () => {
    expect(encode("INC", [{ type: "address", value: 0x10 }])).toEqual([0xe6, 0x10]);
  });

  it("ASL A → [0x0A]", () => {
    expect(encode("ASL", [{ type: "register", value: "A" }])).toEqual([0x0a]);
  });

  it("BNE -5 → [0xD0, 0xFB]", () => {
    // -5 signed = 0xFB unsigned
    expect(encode("BNE", [{ type: "address", value: -5 }])).toEqual([0xd0, 0xfb]);
  });

  it("CLC → [0x18]", () => {
    expect(encode("CLC", [])).toEqual([0x18]);
  });

  it("PHA → [0x48]", () => {
    expect(encode("PHA", [])).toEqual([0x48]);
  });

  it("BRK → [0x00]", () => {
    expect(encode("BRK", [])).toEqual([0x00]);
  });

  it("BIT $44 → [0x24, 0x44]", () => {
    expect(encode("BIT", [{ type: "address", value: 0x44 }])).toEqual([0x24, 0x44]);
  });

  it("LDX #$00 → [0xA2, 0x00]", () => {
    expect(encode("LDX", [{ type: "immediate", value: 0x00 }])).toEqual([0xa2, 0x00]);
  });

  it("CPY $1000 → [0xCC, 0x00, 0x10]", () => {
    expect(encode("CPY", [{ type: "address", value: 0x1000 }])).toEqual([0xcc, 0x00, 0x10]);
  });

  // --- Additional coverage ---

  it("SBC #$10 → [0xE9, 0x10]", () => {
    expect(encode("SBC", [{ type: "immediate", value: 0x10 }])).toEqual([0xe9, 0x10]);
  });

  it("AND #$0F → [0x29, 0x0F]", () => {
    expect(encode("AND", [{ type: "immediate", value: 0x0f }])).toEqual([0x29, 0x0f]);
  });

  it("ORA $05 → [0x05, 0x05]", () => {
    expect(encode("ORA", [{ type: "address", value: 0x05 }])).toEqual([0x05, 0x05]);
  });

  it("EOR $4D00 → [0x4D, 0x00, 0x4D]", () => {
    expect(encode("EOR", [{ type: "address", value: 0x4d00 }])).toEqual([0x4d, 0x00, 0x4d]);
  });

  it("JMP ($FFFC) → [0x6C, 0xFC, 0xFF]", () => {
    expect(encode("JMP", [{ type: "indirect", value: "($FFFC)" }])).toEqual([0x6c, 0xfc, 0xff]);
  });

  it("LDA ($10,X) → [0xA1, 0x10]", () => {
    expect(encode("LDA", [{ type: "indirect", value: "($10,X)" }])).toEqual([0xa1, 0x10]);
  });

  it("LDA ($20),Y → [0xB1, 0x20]", () => {
    expect(encode("LDA", [{ type: "indirect", value: "($20),Y" }])).toEqual([0xb1, 0x20]);
  });

  it("LDA $10,X via two operands → [0xB5, 0x10] (zero page,X)", () => {
    expect(
      encode("LDA", [
        { type: "address", value: 0x10 },
        { type: "register", value: "X" },
      ]),
    ).toEqual([0xb5, 0x10]);
  });

  it("LDA $1200,X via two operands → [0xBD, 0x00, 0x12] (absolute,X)", () => {
    expect(
      encode("LDA", [
        { type: "address", value: 0x1200 },
        { type: "register", value: "X" },
      ]),
    ).toEqual([0xbd, 0x00, 0x12]);
  });

  it("LDA $1200,Y via two operands → [0xB9, 0x00, 0x12] (absolute,Y)", () => {
    expect(
      encode("LDA", [
        { type: "address", value: 0x1200 },
        { type: "register", value: "Y" },
      ]),
    ).toEqual([0xb9, 0x00, 0x12]);
  });

  it("STX $86,Y → [0x96, 0x86] (zero page,Y)", () => {
    expect(
      encode("STX", [
        { type: "address", value: 0x86 },
        { type: "register", value: "Y" },
      ]),
    ).toEqual([0x96, 0x86]);
  });

  it("BEQ +10 → [0xF0, 0x0A]", () => {
    expect(encode("BEQ", [{ type: "address", value: 10 }])).toEqual([0xf0, 0x0a]);
  });

  it("ROL A → [0x2A]", () => {
    expect(encode("ROL", [{ type: "register", value: "A" }])).toEqual([0x2a]);
  });

  it("LSR A → [0x4A]", () => {
    expect(encode("LSR", [{ type: "register", value: "A" }])).toEqual([0x4a]);
  });

  it("ROR A → [0x6A]", () => {
    expect(encode("ROR", [{ type: "register", value: "A" }])).toEqual([0x6a]);
  });

  it("RTI → [0x40]", () => {
    expect(encode("RTI", [])).toEqual([0x40]);
  });

  it("SEC → [0x38]", () => {
    expect(encode("SEC", [])).toEqual([0x38]);
  });

  it("SEI → [0x78]", () => {
    expect(encode("SEI", [])).toEqual([0x78]);
  });

  it("DEY → [0x88]", () => {
    expect(encode("DEY", [])).toEqual([0x88]);
  });

  it("PLP → [0x28]", () => {
    expect(encode("PLP", [])).toEqual([0x28]);
  });

  it("unknown mnemonic returns null", () => {
    expect(table.lookup("FAKE", [])).toBeNull();
  });

  it("invalid addressing mode returns null", () => {
    // STA does not support immediate
    expect(table.lookup("STA", [{ type: "immediate", value: 0x10 }])).toBeNull();
  });

  it("lookup returns correct cycle counts", () => {
    const entry = table.lookup("LDA", [{ type: "address", value: 0x1234 }]);
    expect(entry).not.toBeNull();
    expect(entry!.cycles).toBe(4);
  });

  it("lookup returns cyclesAlt for page-crossing modes", () => {
    const entry = table.lookup("LDA", [
      { type: "address", value: 0x1200 },
      { type: "register", value: "X" },
    ]);
    expect(entry).not.toBeNull();
    expect(entry!.cycles).toBe(4);
    expect(entry!.cyclesAlt).toBe(5);
  });

  it("branch instructions have relative flag set", () => {
    const entry = table.lookup("BNE", [{ type: "address", value: 5 }]);
    expect(entry).not.toBeNull();
    expect(entry!.immediateBytes).toHaveLength(1);
    expect(entry!.immediateBytes![0].relative).toBe(true);
    expect(entry!.immediateBytes![0].size).toBe(1);
  });

  it("INC $EE00 → [0xEE, 0x00, 0xEE] (absolute)", () => {
    expect(encode("INC", [{ type: "address", value: 0xee00 }])).toEqual([0xee, 0x00, 0xee]);
  });
});

describe("an operand the 6502's instruction has no use for", () => {
  // The mode was chosen from the first operand, and an index only where the
  // second was X or Y. Anything else after it was dropped: `LDA #$10,X`
  // assembled as `LDA #$10`, and `LDA $10,S` as `LDA $10`, without a word.
  const build = (line: string) => {
    const result = assemble(`  ${line}\nLOOP:\n`, "m6502-standard");
    return { bytes: [...result.binary], said: result.errors.filter((error) => error.severity === "error").map((error) => error.message) };
  };

  it.each(["LDA #$10,X", "LDA $10,S", "BNE LOOP,S", "ASL A,X", "LDA ($10),Y,X", "JMP ($1234),X", "LDA $10,X,Y", "LDA $1234,X,Y"])("is an error in %s", (line) => {
    const { bytes, said } = build(line);

    // The instruction is one the 6502 has; it is the operands it does not take.
    expect(said).toEqual([expect.stringMatching(/^Invalid operands for [A-Z]{3}: /)]);
    // Not the instruction it would be without the operand.
    expect(bytes.slice(0, 2)).not.toEqual(build(line.replace(/,[^,)]*$/, "")).bytes.slice(0, 2));
  });

  it.each([
    ["LDA ($10),Y", [0xb1, 0x10]],
    ["LDA ($10,X)", [0xa1, 0x10]],
    ["ASL A", [0x0a]],
    ["ASL", [0x0a]],
    ["LDA $10,X", [0xb5, 0x10]],
    ["LDA $1234,Y", [0xb9, 0x34, 0x12]],
    ["LDX $10,Y", [0xb6, 0x10]],
    ["LDA #$10", [0xa9, 0x10]],
    ["BNE LOOP", [0xd0, 0x00]],
    ["JMP ($1234)", [0x6c, 0x34, 0x12]],
  ] as const)("is none in %s, which assembles as it did", (line, bytes) => {
    expect(build(line)).toEqual({ bytes: [...bytes], said: [] });
  });

  it("is refused by the table itself", () => {
    expect(table.lookup("LDA", [{ type: "immediate", value: 0x10 }, { type: "register", value: "X" }])).toBeNull();
    expect(table.lookup("LDA", [{ type: "address", value: 0x10 }, { type: "register", value: "S" }])).toBeNull();
    expect(table.lookup("BNE", [{ type: "expression", value: "LOOP" }, { type: "register", value: "S" }])).toBeNull();
  });
});
