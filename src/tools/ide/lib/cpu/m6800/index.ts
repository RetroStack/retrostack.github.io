/**
 * Motorola 6800 CPU Module
 *
 * Consolidates all 6800-related functionality: emulation, assembly, disassembly,
 * syntax profile, and documentation.
 *
 * The 6800 is notable for its dual-accumulator architecture (ACCA/ACCB) and
 * big-endian byte ordering — making it architecturally distinct from both the
 * Intel 8080 family and the MOS 6502 (which was designed by ex-Motorola engineers).
 */
export { M6800CPU } from './emulator';
export { M6800Registers } from './registers';
export { M6800ALU } from './alu';
export { M6800OpcodeTable } from './assembler';
export { disassemble6800 } from './disassembler';
export { m6800MotorolaProfile, m6800AsProfile } from './syntax';
export { m6800Instructions } from './docs';
export * from './decoder';

import type { CpuDefinition, RegisterDisplayGroup } from '@/tools/ide/lib/types/cpu-definition';
import { M6800CPU } from './emulator';
import { M6800OpcodeTable } from './assembler';
import { disassemble6800 } from './disassembler';
import { m6800MotorolaProfile, m6800AsProfile } from './syntax';
import { m6800Instructions } from './docs';
import { hexByteU as hexByte, hexWordU as hexWord } from '@/tools/ide/lib/hex';

export const cpuDefinition: CpuDefinition = {
  id: "m6800",
  name: "Motorola 6800",
  endianness: "big",

  createEmulator: (id, bus) => new M6800CPU(id, bus),
  createOpcodeTable: () => new M6800OpcodeTable(),
  disassemble: disassemble6800,

  syntaxProfiles: [m6800MotorolaProfile, m6800AsProfile],
  defaultSyntax: m6800MotorolaProfile,

  monacoLanguageId: "asm6800",
  monacoLanguage: {
    keywords: [
      "LDAA", "LDAB", "STAA", "STAB", "ADDA", "ADDB", "ADCA", "ADCB",
      "SUBA", "SUBB", "SBCA", "SBCB", "ANDA", "ANDB", "ORAA", "ORAB",
      "EORA", "EORB", "CMPA", "CMPB", "BITA", "BITB",
      "INCA", "INCB", "DECA", "DECB", "COMA", "COMB", "NEGA", "NEGB",
      "TSTA", "TSTB", "CLRA", "CLRB",
      "ASLA", "ASLB", "ASRA", "ASRB", "LSRA", "LSRB", "ROLA", "ROLB",
      "RORA", "RORB", "TAB", "TBA", "TAP", "TPA", "PSHA", "PSHB",
      "PULA", "PULB", "DAA",
      "INC", "DEC", "COM", "NEG", "TST", "CLR", "ASL", "ASR",
      "LSR", "ROL", "ROR",
      "LDS", "STS", "LDX", "STX", "INX", "DEX", "CPX", "TXS", "TSX",
      "BRA", "BEQ", "BNE", "BCC", "BCS", "BPL", "BMI", "BVC", "BVS",
      "BGE", "BGT", "BLE", "BLT", "BHI", "BLS", "BSR",
      "JMP", "JSR", "RTS", "RTI", "SWI", "WAI", "NOP",
      "CLC", "SEC", "CLI", "SEI", "CLV", "SEV",
    ],
    registers: ["A", "B", "IX", "SP", "PC", "CCR"],
    directives: [
      "ORG", "EQU", "FCB", "FDB", "FCC", "RMB", "END",
    ],
    tokenizer: {
      root: [
        [/;.*$/, "comment"],
        [/\*.*$/, "comment"],
        [/[a-zA-Z_][a-zA-Z0-9_]*:/, "type.identifier"],
        [/\$[0-9A-Fa-f]+/, "number.hex"],
        [/%[01]+/, "number.binary"],
        [/[0-9]+/, "number"],
        [/"[^"]*"/, "string"],
        [/'[^']*'/, "string"],
        [/#/, "delimiter"],
        [
          /[a-zA-Z_][a-zA-Z0-9_]*/,
          {
            cases: {
              "@keywords": "keyword",
              "@registers": "variable.predefined",
              "@directives": "keyword.directive",
              "@default": "identifier",
            },
          },
        ],
      ],
    },
  },

  instructionDocs: m6800Instructions,

  registerNames: ["ACCA", "ACCB", "IX", "SP", "PC"],

  formatRegisters(state: Record<string, unknown>): RegisterDisplayGroup[] {
    const ccr = Number(state.ccr);
    return [
      {
        label: "Accumulators",
        entries: [
          { name: "ACCA", value: hexByte(state.a), width: "byte" },
          { name: "ACCB", value: hexByte(state.b), width: "byte" },
        ],
      },
      {
        label: "Pointers",
        entries: [
          { name: "IX", value: hexWord(state.ix), width: "word" },
          { name: "SP", value: hexWord(state.sp), width: "word" },
          { name: "PC", value: hexWord(state.pc), width: "word" },
        ],
      },
      {
        label: "Flags",
        entries: [
          { name: "H", value: (ccr >> 5) & 1 ? "1" : "0", width: "byte" },
          { name: "I", value: (ccr >> 4) & 1 ? "1" : "0", width: "byte" },
          { name: "N", value: (ccr >> 3) & 1 ? "1" : "0", width: "byte" },
          { name: "Z", value: (ccr >> 2) & 1 ? "1" : "0", width: "byte" },
          { name: "V", value: (ccr >> 1) & 1 ? "1" : "0", width: "byte" },
          { name: "C", value: (ccr >> 0) & 1 ? "1" : "0", width: "byte" },
        ],
      },
    ];
  },
};
