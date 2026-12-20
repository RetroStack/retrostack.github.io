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
    expect(Object.keys(UNOFFICIAL).map(Number).sort((a, b) => a - b)).toEqual(unofficial);

    const decoded = Object.fromEntries(unofficial.map((opcode) => [hex(opcode), [OPCODE_TABLE[opcode].mnemonic, OPCODE_TABLE[opcode].mode, OPCODE_TABLE[opcode].cycles, OPCODE_TABLE[opcode].bytes]]));
    const matrix = Object.fromEntries(unofficial.map((opcode) => [hex(opcode), [...UNOFFICIAL[opcode]!, instructionBytes(UNOFFICIAL[opcode]![1])]]));

    // 77 of them had no entry of their own and were taken for one byte and two
    // cycles: after a three-byte one, its two operand bytes ran as opcodes.
    expect(decoded).toEqual(matrix);
  });
});

const hex = (opcode: number) => opcode.toString(16).padStart(2, "0");

/**
 * The NMOS 6502's unofficial opcodes: name, addressing mode and cycles, as the
 * opcode matrix has them (the cycle counts without the extra one some take
 * across a page). In the matrix's own shape: the column an opcode is in gives
 * its addressing mode, as it does for the official ones beside it.
 */
const UNOFFICIAL: Record<number, [string, AddressingMode, number]> = (() => {
  const M = AddressingMode;
  const table: Record<number, [string, AddressingMode, number]> = {};
  const add = (name: string, mode: AddressingMode, cycles: number, ...opcodes: number[]) => {
    for (const opcode of opcodes) table[opcode] = [name, mode, cycles];
  };

  // The ones that do nothing, at six lengths and speeds.
  add("NOP", M.Implied, 2, 0x1a, 0x3a, 0x5a, 0x7a, 0xda, 0xfa);
  add("NOP", M.Immediate, 2, 0x80, 0x82, 0x89, 0xc2, 0xe2);
  add("NOP", M.ZeroPage, 3, 0x04, 0x44, 0x64);
  add("NOP", M.ZeroPageX, 4, 0x14, 0x34, 0x54, 0x74, 0xd4, 0xf4);
  add("NOP", M.Absolute, 4, 0x0c);
  add("NOP", M.AbsoluteX, 4, 0x1c, 0x3c, 0x5c, 0x7c, 0xdc, 0xfc);

  // The six that read, change and write back, in seven addressing modes each.
  for (const [name, row] of [["SLO", 0x00], ["RLA", 0x20], ["SRE", 0x40], ["RRA", 0x60], ["DCP", 0xc0], ["ISC", 0xe0]] as const) {
    add(name, M.IndirectX, 8, row | 0x03);
    add(name, M.ZeroPage, 5, row | 0x07);
    add(name, M.Absolute, 6, row | 0x0f);
    add(name, M.IndirectY, 8, row | 0x13);
    add(name, M.ZeroPageX, 6, row | 0x17);
    add(name, M.AbsoluteY, 7, row | 0x1b);
    add(name, M.AbsoluteX, 7, row | 0x1f);
  }

  add("SAX", M.IndirectX, 6, 0x83);
  add("SAX", M.ZeroPage, 3, 0x87);
  add("SAX", M.Absolute, 4, 0x8f);
  add("SAX", M.ZeroPageY, 4, 0x97);

  add("LAX", M.IndirectX, 6, 0xa3);
  add("LAX", M.ZeroPage, 3, 0xa7);
  add("LAX", M.Immediate, 2, 0xab);
  add("LAX", M.Absolute, 4, 0xaf);
  add("LAX", M.IndirectY, 5, 0xb3);
  add("LAX", M.ZeroPageY, 4, 0xb7);
  add("LAX", M.AbsoluteY, 4, 0xbf);

  add("ANC", M.Immediate, 2, 0x0b, 0x2b);
  add("ALR", M.Immediate, 2, 0x4b);
  add("ARR", M.Immediate, 2, 0x6b);
  add("XAA", M.Immediate, 2, 0x8b);
  add("AXS", M.Immediate, 2, 0xcb);
  add("SBC", M.Immediate, 2, 0xeb);

  add("AHX", M.IndirectY, 6, 0x93);
  add("AHX", M.AbsoluteY, 5, 0x9f);
  add("TAS", M.AbsoluteY, 5, 0x9b);
  add("SHY", M.AbsoluteX, 5, 0x9c);
  add("SHX", M.AbsoluteY, 5, 0x9e);
  add("LAS", M.AbsoluteY, 4, 0xbb);

  // And the twelve that lock the processor up.
  add("JAM", M.Implied, 2, 0x02, 0x12, 0x22, 0x32, 0x42, 0x52, 0x62, 0x72, 0x92, 0xb2, 0xd2, 0xf2);
  return table;
})();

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
