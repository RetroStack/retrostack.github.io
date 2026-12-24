/**
 * The 6800 instruction spec, checked against the three tables it replaces.
 *
 * The same safety net the 6502 got, and the 6800 needs it more: this is the CPU whose
 * duplication had already produced real divergence — an assembler cycle table that said a
 * store cost the same as a load, and two instructions (INS, DES) the emulator ran and the
 * disassembler printed but the assembler could not emit.
 */
import {
  M6800_INSTRUCTIONS, BY_OPCODE, BY_MNEMONIC, AddressingMode, instructionBytes,
} from "@/tools/ide/lib/cpu/m6800/spec";
import { OPCODES, AddrMode } from "@/tools/ide/lib/cpu/m6800/decoder";
import { disassemble6800 } from "@/tools/ide/lib/cpu/m6800/disassembler";
import { M6800OpcodeTable } from "@/tools/ide/lib/cpu/m6800/assembler";

/** The decoder's numeric enum, in the spec's terms. */
const DECODER_MODE: Record<number, AddressingMode> = {
  [AddrMode.INH]: AddressingMode.Inherent,
  [AddrMode.IMM]: AddressingMode.Immediate,
  [AddrMode.IMM16]: AddressingMode.Immediate16,
  [AddrMode.DIR]: AddressingMode.Direct,
  [AddrMode.EXT]: AddressingMode.Extended,
  [AddrMode.IDX]: AddressingMode.Indexed,
  [AddrMode.REL]: AddressingMode.Relative,
  [AddrMode.ACC_A]: AddressingMode.AccumulatorA,
  [AddrMode.ACC_B]: AddressingMode.AccumulatorB,
};

describe("spec shape", () => {
  it("covers every documented opcode exactly once", () => {
    expect(M6800_INSTRUCTIONS).toHaveLength(198);
    expect(BY_OPCODE.size).toBe(198);
  });

  it("gives every instruction a plausible length and cycle count", () => {
    for (const i of M6800_INSTRUCTIONS) {
      const where = `${i.mnemonic} ${i.mode}`;
      expect(instructionBytes(i.mode)).toBeGreaterThanOrEqual(1); // where
      expect(instructionBytes(i.mode)).toBeLessThanOrEqual(3); // where
      expect(i.cycles).toBeGreaterThanOrEqual(2); // where
      expect(i.cycles).toBeLessThanOrEqual(12); // where // SWI is the longest
    }
  });

  it("gives a store one more cycle than the matching load", () => {
    // The property the assembler's flat per-mode cycle table could not express, and got
    // wrong. Reads straight off the spec now.
    const cyclesOf = (mnemonic: string, mode: AddressingMode) =>
      BY_MNEMONIC.get(mnemonic)!.find((i) => i.mode === mode)!.cycles;

    for (const [load, store] of [["LDAA", "STAA"], ["LDAB", "STAB"]]) {
      for (const mode of [AddressingMode.Direct, AddressingMode.Indexed, AddressingMode.Extended]) {
        expect(cyclesOf(store, mode)).toBe(cyclesOf(load, mode) + 1); // `${store} ${mode}`
      }
    }
  });
});

describe("agrees with the emulator's decoder", () => {
  it("matches mnemonic, mode and cycles for every documented opcode", () => {
    for (const i of M6800_INSTRUCTIONS) {
      const decoded = OPCODES[i.opcode];
      const where = `${i.mnemonic} ${i.mode} (0x${i.opcode.toString(16)})`;
      expect(decoded.mnemonic).toBe(i.mnemonic); // where
      expect(DECODER_MODE[decoded.mode]).toBe(i.mode); // where
      expect(decoded.cycles).toBe(i.cycles); // where
    }
  });

  it("leaves every opcode the spec does not name as illegal", () => {
    for (let opcode = 0; opcode < 256; opcode++) {
      if (BY_OPCODE.has(opcode)) continue;
      expect(OPCODES[opcode].mnemonic).toBe("ILL"); // `0x${opcode.toString(16)}`
    }
  });
});

describe("agrees with the disassembler", () => {
  const AT = 0x1000;

  it("decodes every documented opcode to the same mnemonic and length", () => {
    for (const i of M6800_INSTRUCTIONS) {
      const bytes = [i.opcode, 0x34, 0x12];
      const read = (address: number) => bytes[address - AT] ?? 0;
      const [line] = disassemble6800(AT, 1, read);
      const where = `${i.mnemonic} ${i.mode} (0x${i.opcode.toString(16)})`;
      expect(line.mnemonic).toBe(i.mnemonic); // where
      expect(line.size).toBe(instructionBytes(i.mode)); // where
    }
  });
});

describe("agrees with the assembler", () => {
  const table = new M6800OpcodeTable();

  /** An operand list that resolves to the given addressing mode. */
  function operandsFor(mode: AddressingMode, mnemonic: string) {
    switch (mode) {
      case AddressingMode.Inherent: return [];
      case AddressingMode.AccumulatorA: return [];
      case AddressingMode.AccumulatorB: return [];
      case AddressingMode.Immediate:
      case AddressingMode.Immediate16: return [{ type: "immediate", value: 0x12 }];
      case AddressingMode.Direct: return [{ type: "address", value: 0x12 }];
      case AddressingMode.Extended: return [{ type: "address", value: 0x1234 }];
      case AddressingMode.Indexed: return [{ type: "address", value: 0x12 }, { type: "register", value: "X" }];
      case AddressingMode.Relative: return [{ type: "address", value: mnemonic ? 0x1234 : 0 }];
    }
  }

  it("emits the spec's opcode and cycle count for every mnemonic and mode", () => {
    for (const i of M6800_INSTRUCTIONS) {
      const where = `${i.mnemonic} ${i.mode} (0x${i.opcode.toString(16)})`;
      const entry = table.lookup(i.mnemonic, operandsFor(i.mode, i.mnemonic));
      expect(entry).not.toBeNull(); // where
      expect(entry!.bytes[0]).toBe(i.opcode); // where
      expect(entry!.cycles).toBe(i.cycles); // where
    }
  });
});
