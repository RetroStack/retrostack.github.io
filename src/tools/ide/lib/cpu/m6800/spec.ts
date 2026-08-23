/**
 * Motorola 6800 instruction set — the single source of truth.
 *
 * The opcode data existed three times: decoder.ts held a 256-entry table for the emulator,
 * disassembler.ts built its own, and assembler.ts kept six mnemonic-keyed tables. The
 * drift that duplication produced was not hypothetical — the assembler had its own flat
 * per-mode cycle table which said a store cost the same as a load, so STAA extended was 4
 * cycles where the datasheet says 5, STAA indexed 5 where it is 6, and LDX/LDS/CPX
 * immediate 2 where they are 3. It also simply omitted INS and DES, so two instructions
 * the emulator ran and the disassembler printed could not be assembled at all.
 *
 * All three now derive from this list.
 */

export enum AddressingMode {
  /** No operand. */
  Inherent = "INH",
  /** 8-bit immediate. */
  Immediate = "IMM",
  /** 16-bit immediate (LDS, LDX, CPX). */
  Immediate16 = "IMM16",
  /** Direct page: one address byte, $0000-$00FF. */
  Direct = "DIR",
  /** Extended: two address bytes. */
  Extended = "EXT",
  /** Indexed: one unsigned offset byte from X. */
  Indexed = "IDX",
  /** Relative: one signed offset byte from the following instruction. */
  Relative = "REL",
  /** Inherent, operating on accumulator A. */
  AccumulatorA = "ACCA",
  /** Inherent, operating on accumulator B. */
  AccumulatorB = "ACCB",
}

export interface M6800Instruction {
  mnemonic: string;
  opcode: number;
  mode: AddressingMode;
  cycles: number;
}

/** Operand bytes that follow the opcode, by addressing mode. */
export function operandBytes(mode: AddressingMode): number {
  switch (mode) {
    case AddressingMode.Inherent:
    case AddressingMode.AccumulatorA:
    case AddressingMode.AccumulatorB:
      return 0;
    case AddressingMode.Immediate16:
    case AddressingMode.Extended:
      return 2;
    default:
      return 1;
  }
}

/** Total instruction length in bytes, opcode included. */
export function instructionBytes(mode: AddressingMode): number {
  return 1 + operandBytes(mode);
}

/**
 * Every documented 6800 instruction, in opcode order.
 *
 * The opcodes absent from this list are undefined on real hardware. The emulator treats
 * them as a one-byte no-op so a program cannot hang it; the disassembler shows them as raw
 * bytes rather than inventing a mnemonic for them.
 */
export const M6800_INSTRUCTIONS: readonly M6800Instruction[] = [
  // --- 0x00 ---
  { mnemonic: "NOP", opcode: 0x01, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "TAP", opcode: 0x06, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "TPA", opcode: 0x07, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "INX", opcode: 0x08, mode: AddressingMode.Inherent, cycles: 4 },
  { mnemonic: "DEX", opcode: 0x09, mode: AddressingMode.Inherent, cycles: 4 },
  { mnemonic: "CLV", opcode: 0x0a, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "SEV", opcode: 0x0b, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "CLC", opcode: 0x0c, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "SEC", opcode: 0x0d, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "CLI", opcode: 0x0e, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "SEI", opcode: 0x0f, mode: AddressingMode.Inherent, cycles: 2 },

  // --- 0x10 ---
  { mnemonic: "SBA", opcode: 0x10, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "CBA", opcode: 0x11, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "TAB", opcode: 0x16, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "TBA", opcode: 0x17, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "DAA", opcode: 0x19, mode: AddressingMode.Inherent, cycles: 2 },
  { mnemonic: "ABA", opcode: 0x1b, mode: AddressingMode.Inherent, cycles: 2 },

  // --- 0x20 ---
  { mnemonic: "BRA", opcode: 0x20, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BHI", opcode: 0x22, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BLS", opcode: 0x23, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BCC", opcode: 0x24, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BCS", opcode: 0x25, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BNE", opcode: 0x26, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BEQ", opcode: 0x27, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BVC", opcode: 0x28, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BVS", opcode: 0x29, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BPL", opcode: 0x2a, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BMI", opcode: 0x2b, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BGE", opcode: 0x2c, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BLT", opcode: 0x2d, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BGT", opcode: 0x2e, mode: AddressingMode.Relative, cycles: 4 },
  { mnemonic: "BLE", opcode: 0x2f, mode: AddressingMode.Relative, cycles: 4 },

  // --- 0x30 ---
  { mnemonic: "TSX", opcode: 0x30, mode: AddressingMode.Inherent, cycles: 4 },
  { mnemonic: "INS", opcode: 0x31, mode: AddressingMode.Inherent, cycles: 4 },
  { mnemonic: "PULA", opcode: 0x32, mode: AddressingMode.Inherent, cycles: 4 },
  { mnemonic: "PULB", opcode: 0x33, mode: AddressingMode.Inherent, cycles: 4 },
  { mnemonic: "DES", opcode: 0x34, mode: AddressingMode.Inherent, cycles: 4 },
  { mnemonic: "TXS", opcode: 0x35, mode: AddressingMode.Inherent, cycles: 4 },
  { mnemonic: "PSHA", opcode: 0x36, mode: AddressingMode.Inherent, cycles: 4 },
  { mnemonic: "PSHB", opcode: 0x37, mode: AddressingMode.Inherent, cycles: 4 },
  { mnemonic: "RTS", opcode: 0x39, mode: AddressingMode.Inherent, cycles: 5 },
  { mnemonic: "RTI", opcode: 0x3b, mode: AddressingMode.Inherent, cycles: 10 },
  { mnemonic: "WAI", opcode: 0x3e, mode: AddressingMode.Inherent, cycles: 9 },
  { mnemonic: "SWI", opcode: 0x3f, mode: AddressingMode.Inherent, cycles: 12 },

  // --- 0x40 ---
  { mnemonic: "NEGA", opcode: 0x40, mode: AddressingMode.AccumulatorA, cycles: 2 },
  { mnemonic: "COMA", opcode: 0x43, mode: AddressingMode.AccumulatorA, cycles: 2 },
  { mnemonic: "LSRA", opcode: 0x44, mode: AddressingMode.AccumulatorA, cycles: 2 },
  { mnemonic: "RORA", opcode: 0x46, mode: AddressingMode.AccumulatorA, cycles: 2 },
  { mnemonic: "ASRA", opcode: 0x47, mode: AddressingMode.AccumulatorA, cycles: 2 },
  { mnemonic: "ASLA", opcode: 0x48, mode: AddressingMode.AccumulatorA, cycles: 2 },
  { mnemonic: "ROLA", opcode: 0x49, mode: AddressingMode.AccumulatorA, cycles: 2 },
  { mnemonic: "DECA", opcode: 0x4a, mode: AddressingMode.AccumulatorA, cycles: 2 },
  { mnemonic: "INCA", opcode: 0x4c, mode: AddressingMode.AccumulatorA, cycles: 2 },
  { mnemonic: "TSTA", opcode: 0x4d, mode: AddressingMode.AccumulatorA, cycles: 2 },
  { mnemonic: "CLRA", opcode: 0x4f, mode: AddressingMode.AccumulatorA, cycles: 2 },

  // --- 0x50 ---
  { mnemonic: "NEGB", opcode: 0x50, mode: AddressingMode.AccumulatorB, cycles: 2 },
  { mnemonic: "COMB", opcode: 0x53, mode: AddressingMode.AccumulatorB, cycles: 2 },
  { mnemonic: "LSRB", opcode: 0x54, mode: AddressingMode.AccumulatorB, cycles: 2 },
  { mnemonic: "RORB", opcode: 0x56, mode: AddressingMode.AccumulatorB, cycles: 2 },
  { mnemonic: "ASRB", opcode: 0x57, mode: AddressingMode.AccumulatorB, cycles: 2 },
  { mnemonic: "ASLB", opcode: 0x58, mode: AddressingMode.AccumulatorB, cycles: 2 },
  { mnemonic: "ROLB", opcode: 0x59, mode: AddressingMode.AccumulatorB, cycles: 2 },
  { mnemonic: "DECB", opcode: 0x5a, mode: AddressingMode.AccumulatorB, cycles: 2 },
  { mnemonic: "INCB", opcode: 0x5c, mode: AddressingMode.AccumulatorB, cycles: 2 },
  { mnemonic: "TSTB", opcode: 0x5d, mode: AddressingMode.AccumulatorB, cycles: 2 },
  { mnemonic: "CLRB", opcode: 0x5f, mode: AddressingMode.AccumulatorB, cycles: 2 },

  // --- 0x60 ---
  { mnemonic: "NEG", opcode: 0x60, mode: AddressingMode.Indexed, cycles: 7 },
  { mnemonic: "COM", opcode: 0x63, mode: AddressingMode.Indexed, cycles: 7 },
  { mnemonic: "LSR", opcode: 0x64, mode: AddressingMode.Indexed, cycles: 7 },
  { mnemonic: "ROR", opcode: 0x66, mode: AddressingMode.Indexed, cycles: 7 },
  { mnemonic: "ASR", opcode: 0x67, mode: AddressingMode.Indexed, cycles: 7 },
  { mnemonic: "ASL", opcode: 0x68, mode: AddressingMode.Indexed, cycles: 7 },
  { mnemonic: "ROL", opcode: 0x69, mode: AddressingMode.Indexed, cycles: 7 },
  { mnemonic: "DEC", opcode: 0x6a, mode: AddressingMode.Indexed, cycles: 7 },
  { mnemonic: "INC", opcode: 0x6c, mode: AddressingMode.Indexed, cycles: 7 },
  { mnemonic: "TST", opcode: 0x6d, mode: AddressingMode.Indexed, cycles: 7 },
  { mnemonic: "JMP", opcode: 0x6e, mode: AddressingMode.Indexed, cycles: 4 },
  { mnemonic: "CLR", opcode: 0x6f, mode: AddressingMode.Indexed, cycles: 7 },

  // --- 0x70 ---
  { mnemonic: "NEG", opcode: 0x70, mode: AddressingMode.Extended, cycles: 6 },
  { mnemonic: "COM", opcode: 0x73, mode: AddressingMode.Extended, cycles: 6 },
  { mnemonic: "LSR", opcode: 0x74, mode: AddressingMode.Extended, cycles: 6 },
  { mnemonic: "ROR", opcode: 0x76, mode: AddressingMode.Extended, cycles: 6 },
  { mnemonic: "ASR", opcode: 0x77, mode: AddressingMode.Extended, cycles: 6 },
  { mnemonic: "ASL", opcode: 0x78, mode: AddressingMode.Extended, cycles: 6 },
  { mnemonic: "ROL", opcode: 0x79, mode: AddressingMode.Extended, cycles: 6 },
  { mnemonic: "DEC", opcode: 0x7a, mode: AddressingMode.Extended, cycles: 6 },
  { mnemonic: "INC", opcode: 0x7c, mode: AddressingMode.Extended, cycles: 6 },
  { mnemonic: "TST", opcode: 0x7d, mode: AddressingMode.Extended, cycles: 6 },
  { mnemonic: "JMP", opcode: 0x7e, mode: AddressingMode.Extended, cycles: 3 },
  { mnemonic: "CLR", opcode: 0x7f, mode: AddressingMode.Extended, cycles: 6 },

  // --- 0x80 ---
  { mnemonic: "SUBA", opcode: 0x80, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "CMPA", opcode: 0x81, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "SBCA", opcode: 0x82, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "ANDA", opcode: 0x84, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "BITA", opcode: 0x85, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "LDAA", opcode: 0x86, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "EORA", opcode: 0x88, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "ADCA", opcode: 0x89, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "ORAA", opcode: 0x8a, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "ADDA", opcode: 0x8b, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "CPX", opcode: 0x8c, mode: AddressingMode.Immediate16, cycles: 3 },
  { mnemonic: "BSR", opcode: 0x8d, mode: AddressingMode.Relative, cycles: 8 },
  { mnemonic: "LDS", opcode: 0x8e, mode: AddressingMode.Immediate16, cycles: 3 },

  // --- 0x90 ---
  { mnemonic: "SUBA", opcode: 0x90, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "CMPA", opcode: 0x91, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "SBCA", opcode: 0x92, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "ANDA", opcode: 0x94, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "BITA", opcode: 0x95, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "LDAA", opcode: 0x96, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "STAA", opcode: 0x97, mode: AddressingMode.Direct, cycles: 4 },
  { mnemonic: "EORA", opcode: 0x98, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "ADCA", opcode: 0x99, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "ORAA", opcode: 0x9a, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "ADDA", opcode: 0x9b, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "CPX", opcode: 0x9c, mode: AddressingMode.Direct, cycles: 4 },
  { mnemonic: "JSR", opcode: 0x9d, mode: AddressingMode.Direct, cycles: 9 },
  { mnemonic: "LDS", opcode: 0x9e, mode: AddressingMode.Direct, cycles: 4 },
  { mnemonic: "STS", opcode: 0x9f, mode: AddressingMode.Direct, cycles: 5 },

  // --- 0xA0 ---
  { mnemonic: "SUBA", opcode: 0xa0, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "CMPA", opcode: 0xa1, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "SBCA", opcode: 0xa2, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "ANDA", opcode: 0xa4, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "BITA", opcode: 0xa5, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "LDAA", opcode: 0xa6, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "STAA", opcode: 0xa7, mode: AddressingMode.Indexed, cycles: 6 },
  { mnemonic: "EORA", opcode: 0xa8, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "ADCA", opcode: 0xa9, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "ORAA", opcode: 0xaa, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "ADDA", opcode: 0xab, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "CPX", opcode: 0xac, mode: AddressingMode.Indexed, cycles: 6 },
  { mnemonic: "JSR", opcode: 0xad, mode: AddressingMode.Indexed, cycles: 8 },
  { mnemonic: "LDS", opcode: 0xae, mode: AddressingMode.Indexed, cycles: 6 },
  { mnemonic: "STS", opcode: 0xaf, mode: AddressingMode.Indexed, cycles: 7 },

  // --- 0xB0 ---
  { mnemonic: "SUBA", opcode: 0xb0, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "CMPA", opcode: 0xb1, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "SBCA", opcode: 0xb2, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "ANDA", opcode: 0xb4, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "BITA", opcode: 0xb5, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "LDAA", opcode: 0xb6, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "STAA", opcode: 0xb7, mode: AddressingMode.Extended, cycles: 5 },
  { mnemonic: "EORA", opcode: 0xb8, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "ADCA", opcode: 0xb9, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "ORAA", opcode: 0xba, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "ADDA", opcode: 0xbb, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "CPX", opcode: 0xbc, mode: AddressingMode.Extended, cycles: 5 },
  { mnemonic: "JSR", opcode: 0xbd, mode: AddressingMode.Extended, cycles: 9 },
  { mnemonic: "LDS", opcode: 0xbe, mode: AddressingMode.Extended, cycles: 5 },
  { mnemonic: "STS", opcode: 0xbf, mode: AddressingMode.Extended, cycles: 6 },

  // --- 0xC0 ---
  { mnemonic: "SUBB", opcode: 0xc0, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "CMPB", opcode: 0xc1, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "SBCB", opcode: 0xc2, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "ANDB", opcode: 0xc4, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "BITB", opcode: 0xc5, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "LDAB", opcode: 0xc6, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "EORB", opcode: 0xc8, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "ADCB", opcode: 0xc9, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "ORAB", opcode: 0xca, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "ADDB", opcode: 0xcb, mode: AddressingMode.Immediate, cycles: 2 },
  { mnemonic: "LDX", opcode: 0xce, mode: AddressingMode.Immediate16, cycles: 3 },

  // --- 0xD0 ---
  { mnemonic: "SUBB", opcode: 0xd0, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "CMPB", opcode: 0xd1, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "SBCB", opcode: 0xd2, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "ANDB", opcode: 0xd4, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "BITB", opcode: 0xd5, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "LDAB", opcode: 0xd6, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "STAB", opcode: 0xd7, mode: AddressingMode.Direct, cycles: 4 },
  { mnemonic: "EORB", opcode: 0xd8, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "ADCB", opcode: 0xd9, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "ORAB", opcode: 0xda, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "ADDB", opcode: 0xdb, mode: AddressingMode.Direct, cycles: 3 },
  { mnemonic: "LDX", opcode: 0xde, mode: AddressingMode.Direct, cycles: 4 },
  { mnemonic: "STX", opcode: 0xdf, mode: AddressingMode.Direct, cycles: 5 },

  // --- 0xE0 ---
  { mnemonic: "SUBB", opcode: 0xe0, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "CMPB", opcode: 0xe1, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "SBCB", opcode: 0xe2, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "ANDB", opcode: 0xe4, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "BITB", opcode: 0xe5, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "LDAB", opcode: 0xe6, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "STAB", opcode: 0xe7, mode: AddressingMode.Indexed, cycles: 6 },
  { mnemonic: "EORB", opcode: 0xe8, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "ADCB", opcode: 0xe9, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "ORAB", opcode: 0xea, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "ADDB", opcode: 0xeb, mode: AddressingMode.Indexed, cycles: 5 },
  { mnemonic: "LDX", opcode: 0xee, mode: AddressingMode.Indexed, cycles: 6 },
  { mnemonic: "STX", opcode: 0xef, mode: AddressingMode.Indexed, cycles: 7 },

  // --- 0xF0 ---
  { mnemonic: "SUBB", opcode: 0xf0, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "CMPB", opcode: 0xf1, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "SBCB", opcode: 0xf2, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "ANDB", opcode: 0xf4, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "BITB", opcode: 0xf5, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "LDAB", opcode: 0xf6, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "STAB", opcode: 0xf7, mode: AddressingMode.Extended, cycles: 5 },
  { mnemonic: "EORB", opcode: 0xf8, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "ADCB", opcode: 0xf9, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "ORAB", opcode: 0xfa, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "ADDB", opcode: 0xfb, mode: AddressingMode.Extended, cycles: 4 },
  { mnemonic: "LDX", opcode: 0xfe, mode: AddressingMode.Extended, cycles: 5 },
  { mnemonic: "STX", opcode: 0xff, mode: AddressingMode.Extended, cycles: 6 },
];

/** opcode -> instruction, for the documented opcodes. */
export const BY_OPCODE: ReadonlyMap<number, M6800Instruction> = new Map(
  M6800_INSTRUCTIONS.map((i) => [i.opcode, i]),
);

/** mnemonic -> every addressing mode it supports. */
export const BY_MNEMONIC: ReadonlyMap<string, readonly M6800Instruction[]> = (() => {
  const map = new Map<string, M6800Instruction[]>();
  for (const instruction of M6800_INSTRUCTIONS) {
    const list = map.get(instruction.mnemonic) ?? [];
    list.push(instruction);
    map.set(instruction.mnemonic, list);
  }
  return map;
})();
