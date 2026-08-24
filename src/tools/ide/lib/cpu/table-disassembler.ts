/**
 * Shared frame for table-driven disassemblers.
 *
 * The 6502 and 6800 disassemble the same way: look each opcode up in the
 * CPU's spec table, then format operands for the entry's addressing mode.
 * The walk itself - the byte reader that records what it consumed, the DB
 * fallback for unknown opcodes, the address bookkeeping - is CPU-independent
 * and lives here; each CPU supplies only its operand formatter. The Z80 and
 * 8080 decode algorithmically from bit fields and keep their own frames.
 */

import type { DisassembledInstruction } from "@/tools/ide/lib/types/cpu-definition";

/** $-prefixed 8-bit hex, as both table-driven CPUs print bytes. */
export function dollar8(n: number): string {
  return "$" + (n & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

/** $-prefixed 16-bit hex. */
export function dollar16(n: number): string {
  return "$" + (n & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

/** Two's-complement interpretation of a byte, for relative branch offsets. */
export function signed8(n: number): number {
  return n > 127 ? n - 256 : n;
}

export interface TableDisassemblerSpec<TMode> {
  /** The CPU's opcode → instruction table */
  byOpcode: ReadonlyMap<number, { mnemonic: string; mode: TMode }>;
  /**
   * Format the operand text for one instruction. `read` consumes the next
   * operand byte (recording it in the instruction's bytes); `pc` reports the
   * address after everything read so far - what relative branches are
   * measured from once their offset byte has been consumed.
   */
  formatOperands: (mode: TMode, read: () => number, pc: () => number) => string;
}

/**
 * Disassemble `count` instructions starting at `startAddress`, decoding
 * through the given spec. Unknown opcodes come back as DB lines.
 */
export function disassembleWith<TMode>(
  spec: TableDisassemblerSpec<TMode>,
  startAddress: number,
  count: number,
  readByte: (address: number) => number,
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
    const op = spec.byOpcode.get(opcode);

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

    const operands = spec.formatOperands(op.mode, read, () => pc);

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
