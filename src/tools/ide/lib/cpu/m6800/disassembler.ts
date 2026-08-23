/**
 * Motorola 6800 Disassembler
 *
 * Decodes 6800 machine code into Motorola-syntax assembly mnemonics.
 * Handles all addressing modes and computes relative branch targets.
 * Uses $ prefix for hexadecimal values.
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

export function disassemble6800(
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
      // The accumulator forms are distinct mnemonics (NEGA, NEGB), so like inherent they
      // print no operand at all.
      case AddressingMode.Inherent:
      case AddressingMode.AccumulatorA:
      case AddressingMode.AccumulatorB:
        break;
      case AddressingMode.Immediate:
        operands = `#${dollar8(read())}`;
        break;
      case AddressingMode.Immediate16: {
        const hi = read();
        const lo = read();
        operands = `#${dollar16((hi << 8) | lo)}`;
        break;
      }
      case AddressingMode.Direct:
        operands = dollar8(read());
        break;
      case AddressingMode.Extended: {
        const hi = read();
        const lo = read();
        operands = dollar16((hi << 8) | lo);
        break;
      }
      case AddressingMode.Indexed:
        operands = `${dollar8(read())},X`;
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
