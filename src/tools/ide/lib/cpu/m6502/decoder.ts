/**
 * MOS 6502 instruction decoder — the emulator's opcode-indexed view of the spec.
 *
 * The 151 official instructions come from spec.ts, which the assembler and the
 * disassembler read too. What lives here is the part that is genuinely the emulator's
 * problem: the 105 unofficial opcodes. A real 6502 executes those; a program can and does
 * hit them, so the emulator needs a length and a cycle count for each in order to step
 * past without crashing. The disassembler deliberately does NOT share this, because
 * printing an undocumented opcode as "NOP" in a listing is a lie.
 */

import { AddressingMode, M6502_INSTRUCTIONS, pcAdvance } from "./spec";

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

  // Anything not named below is an unofficial opcode with no operand: one byte, two
  // cycles, no effect.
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

  return table;
}

/** The global opcode table — indexed by opcode byte (0x00..0xFF). */
export const OPCODE_TABLE: readonly OpcodeEntry[] = buildOpcodeTable();
