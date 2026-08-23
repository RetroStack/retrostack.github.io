/**
 * Z80 CPU Module
 *
 * Consolidates all Z80-related functionality: emulation, assembly, disassembly,
 * syntax profiles, and documentation. Import from '@/tools/ide/lib/cpu/z80' for any Z80 feature.
 *
 * To add a new CPU to the system, create a similar directory structure with:
 * - emulator.ts: CPU emulation (implements CpuComponent)
 * - registers.ts: Register file definition
 * - alu.ts: Arithmetic/logic operations (if complex enough to separate)
 * - decoder.ts: Instruction decoder
 * - assembler.ts: Opcode table (implements OpcodeTable)
 * - disassembler.ts: Machine code -> mnemonic conversion
 * - syntax.ts: Syntax profile(s) for the lexer
 * - docs.ts: Instruction documentation for editor hover/autocomplete
 * - index.ts: Public API re-exports
 */
export { Z80 } from './emulator';
export { Z80Registers } from './registers';
export { Z80ALU } from './alu';
export { Z80OpcodeTable } from './assembler';
export { disassembleZ80 } from './disassembler';
export { z80ZilogProfile, z80ModernProfile, z80EdtasmProfile, z80TdlProfile, z80SjasmProfile, z80TasmProfile } from './syntax';
export { z80Instructions } from './docs';
// Re-export decoder utilities
export * from './decoder';

import type { CpuDefinition, RegisterDisplayGroup } from '@/tools/ide/lib/types/cpu-definition';
import { Z80 } from './emulator';
import { Z80OpcodeTable } from './assembler';
import { disassembleZ80 } from './disassembler';
import { z80ZilogProfile, z80ModernProfile, z80EdtasmProfile, z80TdlProfile, z80SjasmProfile, z80TasmProfile } from './syntax';
import { z80Instructions } from './docs';
import { hexByteU as hexByte, hexWordU as hexWord } from '@/tools/ide/lib/hex';

export const cpuDefinition: CpuDefinition = {
  id: "z80",
  name: "Zilog Z80",
  endianness: "little",

  createEmulator: (id, bus) => new Z80(id, bus),
  createOpcodeTable: () => new Z80OpcodeTable(),
  disassemble: disassembleZ80,

  syntaxProfiles: [z80ZilogProfile, z80ModernProfile, z80EdtasmProfile, z80TdlProfile, z80SjasmProfile, z80TasmProfile],
  defaultSyntax: z80ZilogProfile,

  monacoLanguageId: "z80asm",
  monacoLanguage: {
    keywords: [
      "LD", "PUSH", "POP", "EX", "EXX", "LDI", "LDIR", "LDD", "LDDR",
      "CPI", "CPIR", "CPD", "CPDR", "ADD", "ADC", "SUB", "SBC", "AND",
      "OR", "XOR", "CP", "INC", "DEC", "DAA", "CPL", "NEG", "CCF", "SCF",
      "NOP", "HALT", "DI", "EI", "IM", "RLCA", "RLA", "RRCA", "RRA",
      "RLC", "RL", "RRC", "RR", "SLA", "SRA", "SRL", "SLL",
      "BIT", "SET", "RES", "JP", "JR", "DJNZ", "CALL", "RET", "RETI",
      "RETN", "RST", "IN", "OUT", "INI", "INIR", "IND", "INDR",
      "OUTI", "OTIR", "OUTD", "OTDR",
    ],
    registers: [
      "A", "B", "C", "D", "E", "F", "H", "L",
      "AF", "BC", "DE", "HL", "SP", "PC", "IX", "IY",
      "IXH", "IXL", "IYH", "IYL", "I", "R",
      "NZ", "Z", "NC", "PO", "PE", "P", "M",
    ],
    directives: [
      "ORG", "EQU", "DB", "DW", "DS", "DEFB", "DEFW", "DEFS", "DEFM",
      "INCLUDE", "END", "IF", "ENDIF", "ELSE", "MACRO", "ENDM",
      "ALIGN", "SECTION", "GLOBAL",
    ],
    tokenizer: {
      root: [
        [/;.*$/, "comment"],
        [/\.[a-zA-Z]+/, "keyword.directive"],
        [/[a-zA-Z_@?][a-zA-Z0-9_']*:/, "type.identifier"],
        [/\$[0-9A-Fa-f]+/, "number.hex"],
        [/0[xX][0-9A-Fa-f]+/, "number.hex"],
        [/[0-9][0-9A-Fa-f]*[hH]/, "number.hex"],
        [/%[01]+/, "number.binary"],
        [/0[bB][01]+/, "number.binary"],
        [/[01]+[bB]/, "number.binary"],
        [/[0-9]+/, "number"],
        [/"[^"]*"/, "string"],
        [/'[^']*'/, "string"],
        [/#/, "delimiter"],
        [
          /[a-zA-Z_@?][a-zA-Z0-9_']*/,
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

  instructionDocs: z80Instructions,

  registerNames: ["AF", "BC", "DE", "HL", "IX", "IY", "SP", "PC", "I", "R"],

  formatRegisters(state: Record<string, unknown>): RegisterDisplayGroup[] {
    const pair = (hi: unknown, lo: unknown) =>
      hexWord(((Number(hi) & 0xff) << 8) | (Number(lo) & 0xff));
    const f = Number(state.f ?? 0);
    return [
      {
        label: "Main",
        entries: [
          { name: "AF", value: pair(state.a, state.f), width: "word" },
          { name: "BC", value: pair(state.b, state.c), width: "word" },
          { name: "DE", value: pair(state.d, state.e), width: "word" },
          { name: "HL", value: pair(state.h, state.l), width: "word" },
        ],
      },
      {
        label: "Shadow",
        entries: [
          { name: "AF'", value: pair(state.a_, state.f_), width: "word" },
          { name: "BC'", value: pair(state.b_, state.c_), width: "word" },
          { name: "DE'", value: pair(state.d_, state.e_), width: "word" },
          { name: "HL'", value: pair(state.h_, state.l_), width: "word" },
        ],
      },
      {
        label: "Index",
        entries: [
          { name: "IX", value: hexWord(state.ix), width: "word" },
          { name: "IY", value: hexWord(state.iy), width: "word" },
          { name: "SP", value: hexWord(state.sp), width: "word" },
          { name: "PC", value: hexWord(state.pc), width: "word" },
        ],
      },
      {
        label: "Other",
        entries: [
          { name: "I", value: hexByte(state.i), width: "byte" },
          { name: "R", value: hexByte(state.r), width: "byte" },
        ],
      },
      {
        label: "Flags",
        entries: [
          { name: "S", value: (f >> 7) & 1 ? "1" : "0", width: "byte" },
          { name: "Z", value: (f >> 6) & 1 ? "1" : "0", width: "byte" },
          { name: "H", value: (f >> 4) & 1 ? "1" : "0", width: "byte" },
          { name: "P/V", value: (f >> 2) & 1 ? "1" : "0", width: "byte" },
          { name: "N", value: (f >> 1) & 1 ? "1" : "0", width: "byte" },
          { name: "C", value: f & 1 ? "1" : "0", width: "byte" },
        ],
      },
    ];
  },
};
