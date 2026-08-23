/**
 * Motorola 6800 instruction decoder — the emulator's opcode-indexed view of the spec.
 *
 * The 198 documented instructions come from spec.ts, which the assembler and the
 * disassembler read too. This file exists for the emulator's benefit: it wants a dense
 * array it can index by opcode byte, with a placeholder for every undefined opcode so a
 * runaway program cannot take the CPU down.
 */

import { AddressingMode, M6800_INSTRUCTIONS } from "./spec";

export const enum AddrMode {
  INH = 0,
  IMM = 1,
  IMM16 = 2,
  DIR = 3,
  EXT = 4,
  IDX = 5,
  REL = 6,
  ACC_A = 7,
  ACC_B = 8,
}

export interface OpcodeEntry {
  mnemonic: string;
  mode: AddrMode;
  cycles: number;
}

const MODE: Record<AddressingMode, AddrMode> = {
  [AddressingMode.Inherent]: AddrMode.INH,
  [AddressingMode.Immediate]: AddrMode.IMM,
  [AddressingMode.Immediate16]: AddrMode.IMM16,
  [AddressingMode.Direct]: AddrMode.DIR,
  [AddressingMode.Extended]: AddrMode.EXT,
  [AddressingMode.Indexed]: AddrMode.IDX,
  [AddressingMode.Relative]: AddrMode.REL,
  [AddressingMode.AccumulatorA]: AddrMode.ACC_A,
  [AddressingMode.AccumulatorB]: AddrMode.ACC_B,
};

/** Undefined opcode. The 6800 has no defined behaviour for these; the emulator burns two
 *  cycles and moves on rather than halting. */
const ILL: OpcodeEntry = { mnemonic: "ILL", mode: AddrMode.INH, cycles: 2 };

/** Full 256-entry opcode table, indexed by opcode byte. */
export const OPCODES: OpcodeEntry[] = (() => {
  const table: OpcodeEntry[] = new Array(256).fill(ILL);
  for (const i of M6800_INSTRUCTIONS) {
    table[i.opcode] = { mnemonic: i.mnemonic, mode: MODE[i.mode], cycles: i.cycles };
  }
  return table;
})();
