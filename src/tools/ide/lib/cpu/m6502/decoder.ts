/**
 * MOS 6502 instruction decoder — the emulator's opcode-indexed view of the spec.
 *
 * The 151 official instructions come from spec.ts, which the assembler and the
 * disassembler read too. What lives here is the part that is genuinely the emulator's
 * problem: the 105 unofficial opcodes. A real 6502 executes those; a program can and does
 * hit them, so the emulator needs a length and a cycle count for each in order to step
 * past without crashing. The disassembler deliberately does NOT share this, because
 * printing an undocumented opcode as "NOP" in a listing is a lie.
 *
 * Each has its name, addressing mode and cycles from the NMOS opcode matrix, where the
 * column an opcode is in gives its mode as it does for the official ones beside it. The
 * emulator carries out the NOPs, the second SBC and JAM; the rest it steps past.
 */

import { AddressingMode, M6502_INSTRUCTIONS, instructionBytes, pcAdvance } from "./spec";

export { AddressingMode };
export { operandBytes } from "./spec";

export interface OpcodeEntry {
  mnemonic: string;
  mode: AddressingMode;
  cycles: number;
  /** How far the program counter moves — BRK's signature byte apart, the encoded length. */
  bytes: number;
}

function buildOpcodeTable(): OpcodeEntry[] {
  const table: OpcodeEntry[] = new Array(256);

  // Every opcode is named below; this is only what the table holds until it is.
  for (let i = 0; i < 256; i++) {
    table[i] = { mnemonic: "NOP", mode: AddressingMode.Implied, cycles: 2, bytes: 1 };
  }

  for (const instruction of M6502_INSTRUCTIONS) {
    table[instruction.opcode] = {
      mnemonic: instruction.mnemonic,
      mode: instruction.mode,
      cycles: instruction.cycles,
      bytes: pcAdvance(instruction),
    };
  }

  const set = (
    opcode: number,
    mnemonic: string,
    mode: AddressingMode,
    cycles: number,
    bytes: number,
  ) => {
    table[opcode] = { mnemonic, mode, cycles, bytes };
  };
  // --- Unofficial NOP variants (consume operand bytes but do nothing) ---
  // 2-byte immediate NOPs
  for (const op of [0x80, 0x82, 0x89, 0xC2, 0xE2]) {
    set(op, "NOP", AddressingMode.Immediate, 2, 2);
  }
  // 2-byte zero page NOPs
  for (const op of [0x04, 0x44, 0x64]) {
    set(op, "NOP", AddressingMode.ZeroPage, 3, 2);
  }
  // 2-byte zero page,X NOPs
  for (const op of [0x14, 0x34, 0x54, 0x74, 0xD4, 0xF4]) {
    set(op, "NOP", AddressingMode.ZeroPageX, 4, 2);
  }
  // 3-byte absolute NOPs
  set(0x0C, "NOP", AddressingMode.Absolute, 4, 3);
  // 3-byte absolute,X NOPs
  for (const op of [0x1C, 0x3C, 0x5C, 0x7C, 0xDC, 0xFC]) {
    set(op, "NOP", AddressingMode.AbsoluteX, 4, 3);
  }
  // 1-byte implied NOPs
  for (const op of [0x1A, 0x3A, 0x5A, 0x7A, 0xDA, 0xFA]) {
    set(op, "NOP", AddressingMode.Implied, 2, 1);
  }

  // Unofficial SBC duplicate
  set(0xEB, "SBC", AddressingMode.Immediate, 2, 2);

  // --- The rest of the unofficial opcodes ---
  // These had no entry and were taken for one byte and two cycles, so the operand
  // bytes of a two- or three-byte one ran as instructions of their own.
  const unofficial = (mnemonic: string, mode: AddressingMode, cycles: number, ...opcodes: number[]) => {
    for (const opcode of opcodes) set(opcode, mnemonic, mode, cycles, instructionBytes(mode));
  };

  // The six that read, change and write back, in the seven modes of their columns.
  for (const [mnemonic, row] of [["SLO", 0x00], ["RLA", 0x20], ["SRE", 0x40], ["RRA", 0x60], ["DCP", 0xC0], ["ISC", 0xE0]] as const) {
    unofficial(mnemonic, AddressingMode.IndirectX, 8, row | 0x03);
    unofficial(mnemonic, AddressingMode.ZeroPage, 5, row | 0x07);
    unofficial(mnemonic, AddressingMode.Absolute, 6, row | 0x0F);
    unofficial(mnemonic, AddressingMode.IndirectY, 8, row | 0x13);
    unofficial(mnemonic, AddressingMode.ZeroPageX, 6, row | 0x17);
    unofficial(mnemonic, AddressingMode.AbsoluteY, 7, row | 0x1B);
    unofficial(mnemonic, AddressingMode.AbsoluteX, 7, row | 0x1F);
  }

  unofficial("SAX", AddressingMode.IndirectX, 6, 0x83);
  unofficial("SAX", AddressingMode.ZeroPage, 3, 0x87);
  unofficial("SAX", AddressingMode.Absolute, 4, 0x8F);
  unofficial("SAX", AddressingMode.ZeroPageY, 4, 0x97);

  unofficial("LAX", AddressingMode.IndirectX, 6, 0xA3);
  unofficial("LAX", AddressingMode.ZeroPage, 3, 0xA7);
  unofficial("LAX", AddressingMode.Immediate, 2, 0xAB);
  unofficial("LAX", AddressingMode.Absolute, 4, 0xAF);
  unofficial("LAX", AddressingMode.IndirectY, 5, 0xB3);
  unofficial("LAX", AddressingMode.ZeroPageY, 4, 0xB7);
  unofficial("LAX", AddressingMode.AbsoluteY, 4, 0xBF);

  unofficial("ANC", AddressingMode.Immediate, 2, 0x0B, 0x2B);
  unofficial("ALR", AddressingMode.Immediate, 2, 0x4B);
  unofficial("ARR", AddressingMode.Immediate, 2, 0x6B);
  unofficial("XAA", AddressingMode.Immediate, 2, 0x8B);
  unofficial("AXS", AddressingMode.Immediate, 2, 0xCB);

  unofficial("AHX", AddressingMode.IndirectY, 6, 0x93);
  unofficial("AHX", AddressingMode.AbsoluteY, 5, 0x9F);
  unofficial("TAS", AddressingMode.AbsoluteY, 5, 0x9B);
  unofficial("SHY", AddressingMode.AbsoluteX, 5, 0x9C);
  unofficial("SHX", AddressingMode.AbsoluteY, 5, 0x9E);
  unofficial("LAS", AddressingMode.AbsoluteY, 4, 0xBB);

  // The twelve that lock the processor up until it is reset.
  unofficial("JAM", AddressingMode.Implied, 2, 0x02, 0x12, 0x22, 0x32, 0x42, 0x52, 0x62, 0x72, 0x92, 0xB2, 0xD2, 0xF2);

  return table;
}

/** The global opcode table — indexed by opcode byte (0x00..0xFF). */
export const OPCODE_TABLE: readonly OpcodeEntry[] = buildOpcodeTable();
