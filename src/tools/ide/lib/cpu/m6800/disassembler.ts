/**
 * Motorola 6800 Disassembler
 *
 * Decodes 6800 machine code into Motorola-syntax assembly mnemonics.
 * Handles all addressing modes and computes relative branch targets.
 * Uses $ prefix for hexadecimal values.
 * The instruction walk comes from the shared table-disassembler frame;
 * this file contributes only the per-mode operand formatting.
 */

import { AddressingMode, BY_OPCODE } from "./spec";
import { disassembleWith, dollar8, dollar16, signed8 } from "@/tools/ide/lib/cpu/table-disassembler";
import type { DisassembledInstruction } from "@/tools/ide/lib/types/cpu-definition";

function formatOperands(mode: AddressingMode, read: () => number, pc: () => number): string {
  switch (mode) {
    // The accumulator forms are distinct mnemonics (NEGA, NEGB), so like inherent they
    // print no operand at all.
    case AddressingMode.Inherent:
    case AddressingMode.AccumulatorA:
    case AddressingMode.AccumulatorB:
      return "";
    case AddressingMode.Immediate:
      return `#${dollar8(read())}`;
    case AddressingMode.Immediate16: {
      const hi = read();
      const lo = read();
      return `#${dollar16((hi << 8) | lo)}`;
    }
    case AddressingMode.Direct:
      return dollar8(read());
    case AddressingMode.Extended: {
      const hi = read();
      const lo = read();
      return dollar16((hi << 8) | lo);
    }
    case AddressingMode.Indexed:
      return `${dollar8(read())},X`;
    case AddressingMode.Relative: {
      const offset = signed8(read());
      return dollar16((pc() + offset) & 0xffff);
    }
  }
}

export function disassemble6800(
  startAddress: number,
  count: number,
  readByte: (address: number) => number
): DisassembledInstruction[] {
  return disassembleWith({ byOpcode: BY_OPCODE, formatOperands }, startAddress, count, readByte);
}
