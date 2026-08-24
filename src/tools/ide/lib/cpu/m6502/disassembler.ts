/**
 * MOS 6502 Disassembler
 *
 * Decodes 6502/6510 machine code into human-readable assembly with
 * standard 6502 syntax ($-prefix hex, addressing mode formatting).
 * Handles all 13 addressing modes and shows computed branch targets.
 * The instruction walk comes from the shared table-disassembler frame;
 * this file contributes only the per-mode operand formatting.
 */

import { AddressingMode, BY_OPCODE } from "./spec";
import { disassembleWith, dollar8, dollar16, signed8 } from "@/tools/ide/lib/cpu/table-disassembler";
import type { DisassembledInstruction } from "@/tools/ide/lib/types/cpu-definition";

function formatOperands(mode: AddressingMode, read: () => number, pc: () => number): string {
  switch (mode) {
    case AddressingMode.Implied:
      return "";
    case AddressingMode.Accumulator:
      return "A";
    case AddressingMode.Immediate:
      return `#${dollar8(read())}`;
    case AddressingMode.ZeroPage:
      return dollar8(read());
    case AddressingMode.ZeroPageX:
      return `${dollar8(read())},X`;
    case AddressingMode.ZeroPageY:
      return `${dollar8(read())},Y`;
    case AddressingMode.Absolute: {
      const lo = read();
      const hi = read();
      return dollar16((hi << 8) | lo);
    }
    case AddressingMode.AbsoluteX: {
      const lo = read();
      const hi = read();
      return `${dollar16((hi << 8) | lo)},X`;
    }
    case AddressingMode.AbsoluteY: {
      const lo = read();
      const hi = read();
      return `${dollar16((hi << 8) | lo)},Y`;
    }
    case AddressingMode.Indirect: {
      const lo = read();
      const hi = read();
      return `(${dollar16((hi << 8) | lo)})`;
    }
    case AddressingMode.IndirectX:
      return `(${dollar8(read())},X)`;
    case AddressingMode.IndirectY:
      return `(${dollar8(read())}),Y`;
    case AddressingMode.Relative: {
      const offset = signed8(read());
      return dollar16((pc() + offset) & 0xffff);
    }
  }
}

export function disassemble6502(
  startAddress: number,
  count: number,
  readByte: (address: number) => number
): DisassembledInstruction[] {
  return disassembleWith({ byOpcode: BY_OPCODE, formatOperands }, startAddress, count, readByte);
}
