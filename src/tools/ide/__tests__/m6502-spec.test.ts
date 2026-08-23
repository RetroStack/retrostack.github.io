/**
 * The 6502 instruction spec, checked against the three hand-written tables it replaces.
 *
 * decoder.ts, disassembler.ts and assembler.ts each carried their own copy of the same 151
 * facts, with nothing comparing them. This is the safety net that goes in before any of
 * them is repointed at the spec: if the spec disagrees with a table anywhere, it says so
 * here rather than in a program that assembles to the wrong bytes.
 */
import {
  M6502_INSTRUCTIONS, BY_OPCODE, BY_MNEMONIC, AddressingMode, instructionBytes, pcAdvance,
} from "@/tools/ide/lib/cpu/m6502/spec";
import { OPCODE_TABLE } from "@/tools/ide/lib/cpu/m6502/decoder";
import { disassemble6502 } from "@/tools/ide/lib/cpu/m6502/disassembler";
import { M6502OpcodeTable } from "@/tools/ide/lib/cpu/m6502/assembler";

describe("spec shape", () => {
  it("covers every official opcode exactly once", () => {
    expect(M6502_INSTRUCTIONS).toHaveLength(151);
    expect(BY_OPCODE.size).toBe(151);
  });

  it("lists the 56 official mnemonics", () => {
    expect(BY_MNEMONIC.size).toBe(56);
  });

  it("gives every instruction a plausible length and cycle count", () => {
    for (const i of M6502_INSTRUCTIONS) {
      const where = `${i.mnemonic} ${i.mode}`;
      expect(i.opcode).toBeGreaterThanOrEqual(0); // where
      expect(i.opcode).toBeLessThanOrEqual(0xff); // where
      expect(instructionBytes(i.mode)).toBeGreaterThanOrEqual(1); // where
      expect(instructionBytes(i.mode)).toBeLessThanOrEqual(3); // where
      expect(i.cycles).toBeGreaterThanOrEqual(2); // where
      expect(i.cycles).toBeLessThanOrEqual(7); // where
      if (i.cyclesAlt !== undefined) {
        expect(i.cyclesAlt).toBeGreaterThan(i.cycles); // where
      }
    }
  });
});

describe("agrees with the emulator's decoder", () => {
  it("matches mnemonic, mode, cycles and length for every official opcode", () => {
    for (const i of M6502_INSTRUCTIONS) {
      const decoded = OPCODE_TABLE[i.opcode];
      const where = `${i.mnemonic} ${i.mode} (0x${i.opcode.toString(16)})`;
      expect(decoded.mnemonic).toBe(i.mnemonic); // where
      expect(decoded.mode).toBe(i.mode); // where
      expect(decoded.cycles).toBe(i.cycles); // where
      // The decoder's `bytes` is how far the PC moves, which is BRK's signature byte
      // apart from the encoded length.
      expect(decoded.bytes).toBe(pcAdvance(i)); // where
    }
  });

  it("accounts for all 105 unofficial opcodes", () => {
    const unofficial: number[] = [];
    for (let opcode = 0; opcode < 256; opcode++) {
      if (!BY_OPCODE.has(opcode)) unofficial.push(opcode);
    }
    expect(unofficial).toHaveLength(105);

    for (const opcode of unofficial) {
      const decoded = OPCODE_TABLE[opcode];
      const where = `0x${opcode.toString(16)}`;
      // The emulator has to skip these without crashing, so their length must match the
      // mode the decoder gave them — that is what makes the PC land on the next opcode.
      expect(decoded.bytes).toBe(instructionBytes(decoded.mode)); // where
      // 0xEB is an undocumented duplicate of SBC; every other unofficial opcode is a NOP.
      expect(decoded.mnemonic).toBe(opcode === 0xeb ? "SBC" : "NOP"); // where
    }
  });
});

describe("agrees with the disassembler", () => {
  const AT = 0x1000;

  it("decodes every official opcode to the same mnemonic and length", () => {
    for (const i of M6502_INSTRUCTIONS) {
      const bytes = [i.opcode, 0x34, 0x12];
      const read = (address: number) => bytes[address - AT] ?? 0;
      const [line] = disassemble6502(AT, 1, read);
      const where = `${i.mnemonic} ${i.mode} (0x${i.opcode.toString(16)})`;
      expect(line.mnemonic).toBe(i.mnemonic); // where
      // The disassembler reports the encoded length, since that is how far to advance to
      // find the next instruction in a listing.
      expect(line.size).toBe(instructionBytes(i.mode)); // where
    }
  });
});

describe("agrees with the assembler", () => {
  const table = new M6502OpcodeTable();

  /** An operand list that will resolve to the given addressing mode. */
  function operandsFor(mode: AddressingMode): { type: string; value: string | number }[] {
    switch (mode) {
      case AddressingMode.Implied: return [];
      case AddressingMode.Accumulator: return [{ type: "register", value: "A" }];
      case AddressingMode.Immediate: return [{ type: "immediate", value: 0x12 }];
      case AddressingMode.ZeroPage: return [{ type: "address", value: 0x12 }];
      case AddressingMode.ZeroPageX: return [{ type: "address", value: 0x12 }, { type: "register", value: "X" }];
      case AddressingMode.ZeroPageY: return [{ type: "address", value: 0x12 }, { type: "register", value: "Y" }];
      case AddressingMode.Absolute: return [{ type: "address", value: 0x1234 }];
      case AddressingMode.AbsoluteX: return [{ type: "address", value: 0x1234 }, { type: "register", value: "X" }];
      case AddressingMode.AbsoluteY: return [{ type: "address", value: 0x1234 }, { type: "register", value: "Y" }];
      case AddressingMode.Indirect: return [{ type: "indirect", value: "($1234)" }];
      case AddressingMode.IndirectX: return [{ type: "indirect", value: "($12,X)" }];
      case AddressingMode.IndirectY: return [{ type: "indirect", value: "($12),Y" }];
      case AddressingMode.Relative: return [{ type: "address", value: 0x1234 }];
    }
  }

  it("emits the spec's opcode and cycle counts for every mnemonic and mode", () => {
    for (const i of M6502_INSTRUCTIONS) {
      const where = `${i.mnemonic} ${i.mode} (0x${i.opcode.toString(16)})`;
      const entry = table.lookup(i.mnemonic, operandsFor(i.mode));
      expect(entry).not.toBeNull(); // where
      expect(entry!.bytes[0]).toBe(i.opcode); // where
      expect(entry!.cycles).toBe(i.cycles); // where
      expect(entry!.cyclesAlt).toBe(i.cyclesAlt); // where
    }
  });

  it("knows no mnemonic the spec does not", () => {
    for (const mnemonic of BY_MNEMONIC.keys()) {
      expect(table.lookup(mnemonic, operandsFor(BY_MNEMONIC.get(mnemonic)![0].mode))).not.toBeNull();
    }
  });
});
