/**
 * MOS 6502 instruction set — the single source of truth.
 *
 * The opcode data used to exist three times over: decoder.ts built a 256-entry table for
 * the emulator, disassembler.ts built its own 256-entry table, and assembler.ts kept a
 * mnemonic-keyed table with the cycle counts. Three hand-written copies of the same 151
 * facts, with nothing checking them against each other — the same shape that put IDX and
 * EXT cycle counts in the 6800 assembler that its own decoder disagreed with.
 *
 * All three are now derived from this list. A byte count is a property of the addressing
 * mode, so it is computed rather than written down 151 more times.
 */

export enum AddressingMode {
  Implied = "IMP",
  Accumulator = "ACC",
  Immediate = "IMM",
  ZeroPage = "ZP",
  ZeroPageX = "ZPX",
  ZeroPageY = "ZPY",
  Absolute = "ABS",
  AbsoluteX = "ABX",
  AbsoluteY = "ABY",
  Indirect = "IND",
  IndirectX = "IZX",  // (Indirect,X)
  IndirectY = "IZY",  // (Indirect),Y
  Relative = "REL",
}

export interface M6502Instruction {
  mnemonic: string;
  opcode: number;
  mode: AddressingMode;
  /** Base cycle count. */
  cycles: number;
  /** Cycles when a page boundary is crossed, or when a branch is taken. */
  cyclesAlt?: number;
  /**
   * How far the program counter moves, when that is not what the addressing mode implies.
   * Only BRK: it is a one-byte opcode that an assembler emits as one byte, but the CPU
   * pushes PC+2 and skips a signature byte on the way to the handler.
   */
  pcAdvance?: number;
}

/** Operand bytes that follow the opcode, by addressing mode. */
export function operandBytes(mode: AddressingMode): number {
  switch (mode) {
    case AddressingMode.Implied:
    case AddressingMode.Accumulator:
      return 0;
    case AddressingMode.Absolute:
    case AddressingMode.AbsoluteX:
    case AddressingMode.AbsoluteY:
    case AddressingMode.Indirect:
      return 2;
    default:
      return 1;
  }
}

/** Encoded length in bytes, opcode included — what an assembler emits. */
export function instructionBytes(mode: AddressingMode): number {
  return 1 + operandBytes(mode);
}

/** How far the program counter moves past this instruction. */
export function pcAdvance(instruction: M6502Instruction): number {
  return instruction.pcAdvance ?? instructionBytes(instruction.mode);
}

/**
 * Every official 6502 instruction, in opcode order within each group.
 *
 * The 105 opcodes absent from this list are the unofficial ones. The emulator's decoder
 * gives each its true length and cycles so a program cannot derail it; the disassembler
 * shows them as unknown, because pretending an undocumented opcode is a NOP in a listing
 * is a lie.
 */
export const M6502_INSTRUCTIONS: readonly M6502Instruction[] = [
  // --- Load / Store ---
  { mnemonic: "LDA", opcode: 0xa1, mode: AddressingMode.IndirectX, cycles: 6 },
  { mnemonic: "LDA", opcode: 0xa5, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "LDA", opcode: 0xa9, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "LDA", opcode: 0xad, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "LDA", opcode: 0xb1, mode: AddressingMode.IndirectY, cycles: 5, cyclesAlt: 6 },
  { mnemonic: "LDA", opcode: 0xb5, mode: AddressingMode.ZeroPageX, cycles: 4 },
  { mnemonic: "LDA", opcode: 0xb9, mode: AddressingMode.AbsoluteY, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "LDA", opcode: 0xbd, mode: AddressingMode.AbsoluteX, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "LDX", opcode: 0xa2, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "LDX", opcode: 0xa6, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "LDX", opcode: 0xae, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "LDX", opcode: 0xb6, mode: AddressingMode.ZeroPageY, cycles: 4 },
  { mnemonic: "LDX", opcode: 0xbe, mode: AddressingMode.AbsoluteY, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "LDY", opcode: 0xa0, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "LDY", opcode: 0xa4, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "LDY", opcode: 0xac, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "LDY", opcode: 0xb4, mode: AddressingMode.ZeroPageX, cycles: 4 },
  { mnemonic: "LDY", opcode: 0xbc, mode: AddressingMode.AbsoluteX, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "STA", opcode: 0x81, mode: AddressingMode.IndirectX, cycles: 6 },
  { mnemonic: "STA", opcode: 0x85, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "STA", opcode: 0x8d, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "STA", opcode: 0x91, mode: AddressingMode.IndirectY, cycles: 6 },
  { mnemonic: "STA", opcode: 0x95, mode: AddressingMode.ZeroPageX, cycles: 4 },
  { mnemonic: "STA", opcode: 0x99, mode: AddressingMode.AbsoluteY, cycles: 5 },
  { mnemonic: "STA", opcode: 0x9d, mode: AddressingMode.AbsoluteX, cycles: 5 },
  { mnemonic: "STX", opcode: 0x86, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "STX", opcode: 0x8e, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "STX", opcode: 0x96, mode: AddressingMode.ZeroPageY, cycles: 4 },
  { mnemonic: "STY", opcode: 0x84, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "STY", opcode: 0x8c, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "STY", opcode: 0x94, mode: AddressingMode.ZeroPageX, cycles: 4 },

  // --- Arithmetic ---
  { mnemonic: "ADC", opcode: 0x61, mode: AddressingMode.IndirectX, cycles: 6 },
  { mnemonic: "ADC", opcode: 0x65, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "ADC", opcode: 0x69, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "ADC", opcode: 0x6d, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "ADC", opcode: 0x71, mode: AddressingMode.IndirectY, cycles: 5, cyclesAlt: 6 },
  { mnemonic: "ADC", opcode: 0x75, mode: AddressingMode.ZeroPageX, cycles: 4 },
  { mnemonic: "ADC", opcode: 0x79, mode: AddressingMode.AbsoluteY, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "ADC", opcode: 0x7d, mode: AddressingMode.AbsoluteX, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "SBC", opcode: 0xe1, mode: AddressingMode.IndirectX, cycles: 6 },
  { mnemonic: "SBC", opcode: 0xe5, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "SBC", opcode: 0xe9, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "SBC", opcode: 0xed, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "SBC", opcode: 0xf1, mode: AddressingMode.IndirectY, cycles: 5, cyclesAlt: 6 },
  { mnemonic: "SBC", opcode: 0xf5, mode: AddressingMode.ZeroPageX, cycles: 4 },
  { mnemonic: "SBC", opcode: 0xf9, mode: AddressingMode.AbsoluteY, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "SBC", opcode: 0xfd, mode: AddressingMode.AbsoluteX, cycles: 4, cyclesAlt: 5 },

  // --- Logic ---
  { mnemonic: "AND", opcode: 0x21, mode: AddressingMode.IndirectX, cycles: 6 },
  { mnemonic: "AND", opcode: 0x25, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "AND", opcode: 0x29, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "AND", opcode: 0x2d, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "AND", opcode: 0x31, mode: AddressingMode.IndirectY, cycles: 5, cyclesAlt: 6 },
  { mnemonic: "AND", opcode: 0x35, mode: AddressingMode.ZeroPageX, cycles: 4 },
  { mnemonic: "AND", opcode: 0x39, mode: AddressingMode.AbsoluteY, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "AND", opcode: 0x3d, mode: AddressingMode.AbsoluteX, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "ORA", opcode: 0x01, mode: AddressingMode.IndirectX, cycles: 6 },
  { mnemonic: "ORA", opcode: 0x05, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "ORA", opcode: 0x09, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "ORA", opcode: 0x0d, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "ORA", opcode: 0x11, mode: AddressingMode.IndirectY, cycles: 5, cyclesAlt: 6 },
  { mnemonic: "ORA", opcode: 0x15, mode: AddressingMode.ZeroPageX, cycles: 4 },
  { mnemonic: "ORA", opcode: 0x19, mode: AddressingMode.AbsoluteY, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "ORA", opcode: 0x1d, mode: AddressingMode.AbsoluteX, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "EOR", opcode: 0x41, mode: AddressingMode.IndirectX, cycles: 6 },
  { mnemonic: "EOR", opcode: 0x45, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "EOR", opcode: 0x49, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "EOR", opcode: 0x4d, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "EOR", opcode: 0x51, mode: AddressingMode.IndirectY, cycles: 5, cyclesAlt: 6 },
  { mnemonic: "EOR", opcode: 0x55, mode: AddressingMode.ZeroPageX, cycles: 4 },
  { mnemonic: "EOR", opcode: 0x59, mode: AddressingMode.AbsoluteY, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "EOR", opcode: 0x5d, mode: AddressingMode.AbsoluteX, cycles: 4, cyclesAlt: 5 },

  // --- Compare ---
  { mnemonic: "CMP", opcode: 0xc1, mode: AddressingMode.IndirectX, cycles: 6 },
  { mnemonic: "CMP", opcode: 0xc5, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "CMP", opcode: 0xc9, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "CMP", opcode: 0xcd, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "CMP", opcode: 0xd1, mode: AddressingMode.IndirectY, cycles: 5, cyclesAlt: 6 },
  { mnemonic: "CMP", opcode: 0xd5, mode: AddressingMode.ZeroPageX, cycles: 4 },
  { mnemonic: "CMP", opcode: 0xd9, mode: AddressingMode.AbsoluteY, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "CMP", opcode: 0xdd, mode: AddressingMode.AbsoluteX, cycles: 4, cyclesAlt: 5 },
  { mnemonic: "CPX", opcode: 0xe0, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "CPX", opcode: 0xe4, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "CPX", opcode: 0xec, mode: AddressingMode.Absolute, cycles: 4 },
  { mnemonic: "CPY", opcode: 0xc0, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "CPY", opcode: 0xc4, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "CPY", opcode: 0xcc, mode: AddressingMode.Absolute, cycles: 4 },

  // --- Bit test ---
  { mnemonic: "BIT", opcode: 0x24, mode: AddressingMode.ZeroPage, cycles: 3 },
  { mnemonic: "BIT", opcode: 0x2c, mode: AddressingMode.Absolute, cycles: 4 },

  // --- Shifts and rotates ---
  { mnemonic: "ASL", opcode: 0x06, mode: AddressingMode.ZeroPage, cycles: 5 },
  { mnemonic: "ASL", opcode: 0x0a, mode: AddressingMode.Accumulator, cycles: 2 },
  { mnemonic: "ASL", opcode: 0x0e, mode: AddressingMode.Absolute, cycles: 6 },
  { mnemonic: "ASL", opcode: 0x16, mode: AddressingMode.ZeroPageX, cycles: 6 },
  { mnemonic: "ASL", opcode: 0x1e, mode: AddressingMode.AbsoluteX, cycles: 7 },
  { mnemonic: "LSR", opcode: 0x46, mode: AddressingMode.ZeroPage, cycles: 5 },
  { mnemonic: "LSR", opcode: 0x4a, mode: AddressingMode.Accumulator, cycles: 2 },
  { mnemonic: "LSR", opcode: 0x4e, mode: AddressingMode.Absolute, cycles: 6 },
  { mnemonic: "LSR", opcode: 0x56, mode: AddressingMode.ZeroPageX, cycles: 6 },
  { mnemonic: "LSR", opcode: 0x5e, mode: AddressingMode.AbsoluteX, cycles: 7 },
  { mnemonic: "ROL", opcode: 0x26, mode: AddressingMode.ZeroPage, cycles: 5 },
  { mnemonic: "ROL", opcode: 0x2a, mode: AddressingMode.Accumulator, cycles: 2 },
  { mnemonic: "ROL", opcode: 0x2e, mode: AddressingMode.Absolute, cycles: 6 },
  { mnemonic: "ROL", opcode: 0x36, mode: AddressingMode.ZeroPageX, cycles: 6 },
  { mnemonic: "ROL", opcode: 0x3e, mode: AddressingMode.AbsoluteX, cycles: 7 },
  { mnemonic: "ROR", opcode: 0x66, mode: AddressingMode.ZeroPage, cycles: 5 },
  { mnemonic: "ROR", opcode: 0x6a, mode: AddressingMode.Accumulator, cycles: 2 },
  { mnemonic: "ROR", opcode: 0x6e, mode: AddressingMode.Absolute, cycles: 6 },
  { mnemonic: "ROR", opcode: 0x76, mode: AddressingMode.ZeroPageX, cycles: 6 },
  { mnemonic: "ROR", opcode: 0x7e, mode: AddressingMode.AbsoluteX, cycles: 7 },

  // --- Increment / decrement ---
  { mnemonic: "INC", opcode: 0xe6, mode: AddressingMode.ZeroPage, cycles: 5 },
  { mnemonic: "INC", opcode: 0xee, mode: AddressingMode.Absolute, cycles: 6 },
  { mnemonic: "INC", opcode: 0xf6, mode: AddressingMode.ZeroPageX, cycles: 6 },
  { mnemonic: "INC", opcode: 0xfe, mode: AddressingMode.AbsoluteX, cycles: 7 },
  { mnemonic: "DEC", opcode: 0xc6, mode: AddressingMode.ZeroPage, cycles: 5 },
  { mnemonic: "DEC", opcode: 0xce, mode: AddressingMode.Absolute, cycles: 6 },
  { mnemonic: "DEC", opcode: 0xd6, mode: AddressingMode.ZeroPageX, cycles: 6 },
  { mnemonic: "DEC", opcode: 0xde, mode: AddressingMode.AbsoluteX, cycles: 7 },
  { mnemonic: "INX", opcode: 0xe8, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "INY", opcode: 0xc8, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "DEX", opcode: 0xca, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "DEY", opcode: 0x88, mode: AddressingMode.Implied, cycles: 2 },

  // --- Transfers ---
  { mnemonic: "TAX", opcode: 0xaa, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "TAY", opcode: 0xa8, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "TXA", opcode: 0x8a, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "TYA", opcode: 0x98, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "TSX", opcode: 0xba, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "TXS", opcode: 0x9a, mode: AddressingMode.Implied, cycles: 2 },

  // --- Stack ---
  { mnemonic: "PHA", opcode: 0x48, mode: AddressingMode.Implied, cycles: 3 },
  { mnemonic: "PHP", opcode: 0x08, mode: AddressingMode.Implied, cycles: 3 },
  { mnemonic: "PLA", opcode: 0x68, mode: AddressingMode.Implied, cycles: 4 },
  { mnemonic: "PLP", opcode: 0x28, mode: AddressingMode.Implied, cycles: 4 },

  // --- Jumps and returns ---
  { mnemonic: "JMP", opcode: 0x4c, mode: AddressingMode.Absolute, cycles: 3 },
  { mnemonic: "JMP", opcode: 0x6c, mode: AddressingMode.Indirect, cycles: 5 },
  { mnemonic: "JSR", opcode: 0x20, mode: AddressingMode.Absolute, cycles: 6 },
  { mnemonic: "RTS", opcode: 0x60, mode: AddressingMode.Implied, cycles: 6 },
  { mnemonic: "RTI", opcode: 0x40, mode: AddressingMode.Implied, cycles: 6 },

  // --- Break and no-op ---
  { mnemonic: "BRK", opcode: 0x00, mode: AddressingMode.Implied, cycles: 7, pcAdvance: 2 },
  { mnemonic: "NOP", opcode: 0xea, mode: AddressingMode.Implied, cycles: 2 },

  // --- Flags ---
  { mnemonic: "CLC", opcode: 0x18, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "SEC", opcode: 0x38, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "CLD", opcode: 0xd8, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "SED", opcode: 0xf8, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "CLI", opcode: 0x58, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "SEI", opcode: 0x78, mode: AddressingMode.Implied, cycles: 2 },
  { mnemonic: "CLV", opcode: 0xb8, mode: AddressingMode.Implied, cycles: 2 },

  // --- Branches ---
  { mnemonic: "BCC", opcode: 0x90, mode: AddressingMode.Relative, cycles: 2, cyclesAlt: 3 },
  { mnemonic: "BCS", opcode: 0xb0, mode: AddressingMode.Relative, cycles: 2, cyclesAlt: 3 },
  { mnemonic: "BEQ", opcode: 0xf0, mode: AddressingMode.Relative, cycles: 2, cyclesAlt: 3 },
  { mnemonic: "BNE", opcode: 0xd0, mode: AddressingMode.Relative, cycles: 2, cyclesAlt: 3 },
  { mnemonic: "BMI", opcode: 0x30, mode: AddressingMode.Relative, cycles: 2, cyclesAlt: 3 },
  { mnemonic: "BPL", opcode: 0x10, mode: AddressingMode.Relative, cycles: 2, cyclesAlt: 3 },
  { mnemonic: "BVC", opcode: 0x50, mode: AddressingMode.Relative, cycles: 2, cyclesAlt: 3 },
  { mnemonic: "BVS", opcode: 0x70, mode: AddressingMode.Relative, cycles: 2, cyclesAlt: 3 },
];

/** opcode -> instruction, for the 151 official opcodes. */
export const BY_OPCODE: ReadonlyMap<number, M6502Instruction> = new Map(
  M6502_INSTRUCTIONS.map((i) => [i.opcode, i]),
);

/** mnemonic -> every addressing mode it supports. */
export const BY_MNEMONIC: ReadonlyMap<string, readonly M6502Instruction[]> = (() => {
  const map = new Map<string, M6502Instruction[]>();
  for (const instruction of M6502_INSTRUCTIONS) {
    const list = map.get(instruction.mnemonic) ?? [];
    list.push(instruction);
    map.set(instruction.mnemonic, list);
  }
  return map;
})();
