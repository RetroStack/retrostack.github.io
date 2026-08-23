/**
 * MOS 6502 Disassembler
 *
 * Decodes 6502/6510 machine code into human-readable assembly with
 * standard 6502 syntax ($-prefix hex, addressing mode formatting).
 * Handles all 13 addressing modes and shows computed branch targets.
 */

import { AddressingMode, BY_OPCODE } from "./spec";

export interface DisassembledInstruction {
  address: number;
  bytes: number[];
  mnemonic: string;
  operands: string;
  size: number;
  cycles?: number;
}

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

function dollar8(n: number): string {
  return "$" + (n & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

function dollar16(n: number): string {
  return "$" + (n & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

function signed8(n: number): number {
  return n > 127 ? n - 256 : n;
}

// ---------------------------------------------------------------------------
// Disassembler
// ---------------------------------------------------------------------------

export function disassemble6502(
  startAddress: number,
  count: number,
  readByte: (address: number) => number
): DisassembledInstruction[] {
  const result: DisassembledInstruction[] = [];
  let pc = startAddress;

  for (let i = 0; i < count; i++) {
    const instrAddr = pc;
    const bytes: number[] = [];

    const read = (): number => {
      const b = readByte(pc) & 0xff;
      bytes.push(b);
      pc++;
      return b;
    };

    const opcode = read();
    const op = BY_OPCODE.get(opcode);

    if (!op) {
      result.push({
        address: instrAddr,
        bytes: [...bytes],
        mnemonic: "DB",
        operands: dollar8(opcode),
        size: bytes.length,
      });
      continue;
    }

    let operands = "";
    switch (op.mode) {
      case AddressingMode.Implied:
        break;
      case AddressingMode.Accumulator:
        operands = "A";
        break;
      case AddressingMode.Immediate:
        operands = `#${dollar8(read())}`;
        break;
      case AddressingMode.ZeroPage:
        operands = dollar8(read());
        break;
      case AddressingMode.ZeroPageX:
        operands = `${dollar8(read())},X`;
        break;
      case AddressingMode.ZeroPageY:
        operands = `${dollar8(read())},Y`;
        break;
      case AddressingMode.Absolute: {
        const lo = read();
        const hi = read();
        operands = dollar16((hi << 8) | lo);
        break;
      }
      case AddressingMode.AbsoluteX: {
        const lo = read();
        const hi = read();
        operands = `${dollar16((hi << 8) | lo)},X`;
        break;
      }
      case AddressingMode.AbsoluteY: {
        const lo = read();
        const hi = read();
        operands = `${dollar16((hi << 8) | lo)},Y`;
        break;
      }
      case AddressingMode.Indirect: {
        const lo = read();
        const hi = read();
        operands = `(${dollar16((hi << 8) | lo)})`;
        break;
      }
      case AddressingMode.IndirectX:
        operands = `(${dollar8(read())},X)`;
        break;
      case AddressingMode.IndirectY:
        operands = `(${dollar8(read())}),Y`;
        break;
      case AddressingMode.Relative: {
        const offset = signed8(read());
        operands = dollar16((pc + offset) & 0xffff);
        break;
      }
    }

    result.push({
      address: instrAddr,
      bytes: [...bytes],
      mnemonic: op.mnemonic,
      operands,
      size: bytes.length,
    });
  }

  return result;
}
