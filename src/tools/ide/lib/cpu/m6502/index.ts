/**
 * MOS 6502 / 6510 CPU Module
 *
 * Consolidates all 6502-related functionality: emulation, assembly, disassembly,
 * syntax profile, and documentation.
 *
 * The 6510 variant (used in the Commodore 64) shares the same instruction set
 * but adds an I/O port at addresses $00-$01 for memory bank switching.
 */
export { M6502 } from './emulator';
export { M6502Registers } from './registers';
export { M6502ALU } from './alu';
export { M6502OpcodeTable } from './assembler';
export { disassemble6502 } from './disassembler';
export { m6502StandardProfile, m6502Ca65Profile, m6502DasmProfile, m6502MerlinProfile } from './syntax';
export { m6502Instructions } from './docs';
export * from './decoder';

import type { CpuDefinition, RegisterDisplayGroup } from '@/tools/ide/lib/types/cpu-definition';
import { M6502 } from './emulator';
import { M6502OpcodeTable } from './assembler';
import { disassemble6502 } from './disassembler';
import { m6502StandardProfile, m6502Ca65Profile, m6502DasmProfile, m6502MerlinProfile } from './syntax';
import { m6502Instructions } from './docs';
import { hexByteU as hexByte, hexWordU as hexWord } from '@/tools/ide/lib/hex';

export const cpuDefinition: CpuDefinition = {
  id: "m6502",
  name: "MOS 6502",
  endianness: "little",

  createEmulator: (id, bus) => new M6502(id, bus, "6502"),
  createOpcodeTable: () => new M6502OpcodeTable(),
  disassemble: disassemble6502,

  syntaxProfiles: [m6502StandardProfile, m6502Ca65Profile, m6502DasmProfile, m6502MerlinProfile],
  defaultSyntax: m6502StandardProfile,

  monacoLanguageId: "asm6502",
  monacoLanguage: {
    keywords: [
      "LDA", "LDX", "LDY", "STA", "STX", "STY",
      "TAX", "TAY", "TXA", "TYA", "TSX", "TXS",
      "PHA", "PHP", "PLA", "PLP",
      "ADC", "SBC", "INC", "DEC", "INX", "INY", "DEX", "DEY",
      "AND", "ORA", "EOR", "ASL", "LSR", "ROL", "ROR",
      "CMP", "CPX", "CPY", "BIT",
      "BCC", "BCS", "BEQ", "BNE", "BMI", "BPL", "BVC", "BVS",
      "JMP", "JSR", "RTS", "RTI", "BRK", "NOP",
      "CLC", "SEC", "CLD", "SED", "CLI", "SEI", "CLV",
    ],
    registers: ["A", "X", "Y", "SP", "PC"],
    directives: [
      "ORG", "EQU", "BYTE", "WORD", "DB", "DW", "DS", "FILL",
      "INCLUDE", "END",
    ],
    tokenizer: {
      root: [
        [/;.*$/, "comment"],
        [/\.[a-zA-Z]+/, "keyword.directive"],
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

  instructionDocs: m6502Instructions,

  registerNames: ["A", "X", "Y", "SP", "PC"],

  formatRegisters(state: Record<string, unknown>): RegisterDisplayGroup[] {
    const p = Number(state.p);
    return [
      {
        label: "Registers",
        entries: [
          { name: "A", value: hexByte(state.a), width: "byte" },
          { name: "X", value: hexByte(state.x), width: "byte" },
          { name: "Y", value: hexByte(state.y), width: "byte" },
        ],
      },
      {
        label: "Pointers",
        entries: [
          { name: "SP", value: hexByte(state.sp), width: "byte" },
          { name: "PC", value: hexWord(state.pc), width: "word" },
        ],
      },
      {
        label: "Flags",
        entries: [
          { name: "N", value: (p >> 7) & 1 ? "1" : "0", width: "byte" },
          { name: "V", value: (p >> 6) & 1 ? "1" : "0", width: "byte" },
          { name: "D", value: (p >> 3) & 1 ? "1" : "0", width: "byte" },
          { name: "I", value: (p >> 2) & 1 ? "1" : "0", width: "byte" },
          { name: "Z", value: (p >> 1) & 1 ? "1" : "0", width: "byte" },
          { name: "C", value: (p >> 0) & 1 ? "1" : "0", width: "byte" },
        ],
      },
    ];
  },
};

export const m6510CpuDefinition: CpuDefinition = {
  ...cpuDefinition,
  id: "m6510",
  name: "MOS 6510",
  createEmulator: (id, bus) => new M6502(id, bus, "6510"),
};
