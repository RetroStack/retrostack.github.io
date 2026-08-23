/**
 * Intel 8080 CPU Module
 *
 * Consolidates all 8080-related functionality. The 8085 extends this module
 * with additional instructions (RIM, SIM) and interrupt lines.
 */
export { I8080 } from './emulator';
export { I8080Registers } from './registers';
export { I8080OpcodeTable } from './assembler';
export { disassemble8080 } from './disassembler';
export { i8080IntelProfile } from './syntax';
export { i8080Instructions } from './docs';
export * from './decoder';

import type { CpuDefinition, MonacoLanguageDef, RegisterDisplayGroup } from '@/tools/ide/lib/types/cpu-definition';
import type { Bus } from '@/tools/ide/lib/types/emulator';
import { I8080 } from './emulator';
import { I8080OpcodeTable } from './assembler';
import { disassemble8080 } from './disassembler';
import { i8080IntelProfile } from './syntax';
import { i8080Instructions } from './docs';
import { hexByteU as hexByte, hexWordU as hexWord } from '@/tools/ide/lib/hex';

export const i8080MonacoLanguage: MonacoLanguageDef = {
  keywords: [
    "MOV", "MVI", "LDA", "STA", "LDAX", "STAX", "LHLD", "SHLD",
    "LXI", "PUSH", "POP", "XCHG", "XTHL", "SPHL", "PCHL",
    "ADD", "ADC", "SUB", "SBB", "ANA", "ORA", "XRA", "CMP",
    "ADI", "ACI", "SUI", "SBI", "ANI", "ORI", "XRI", "CPI",
    "INR", "DCR", "INX", "DCX", "DAD", "DAA", "CMA", "STC", "CMC",
    "RLC", "RRC", "RAL", "RAR",
    "JMP", "JNZ", "JZ", "JNC", "JC", "JPO", "JPE", "JP", "JM",
    "CALL", "CNZ", "CZ", "CNC", "CC", "CPO", "CPE", "CP", "CM",
    "RET", "RNZ", "RZ", "RNC", "RC", "RPO", "RPE", "RP", "RM",
    "RST", "IN", "OUT", "NOP", "HLT", "EI", "DI", "RIM", "SIM",
  ],
  registers: ["A", "B", "C", "D", "E", "H", "L", "M", "SP", "PSW"],
  directives: ["ORG", "EQU", "DB", "DW", "DS", "END", "SET"],
  tokenizer: {
    root: [
      [/;.*$/, "comment"],
      [/[a-zA-Z_][a-zA-Z0-9_]*:/, "type.identifier"],
      [/[0-9][0-9A-Fa-f]*[hH]/, "number.hex"],
      [/0[xX][0-9A-Fa-f]+/, "number.hex"],
      [/[01]+[bB]/, "number.binary"],
      [/[0-9]+/, "number"],
      [/"[^"]*"/, "string"],
      [/'[^']*'/, "string"],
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
};


export function i8080FormatRegisters(state: Record<string, unknown>): RegisterDisplayGroup[] {
  const f = Number(state.f ?? 0);
  const pair = (hi: unknown, lo: unknown) =>
    hexWord(((Number(hi) & 0xff) << 8) | (Number(lo) & 0xff));
  return [
    {
      label: "Main",
      entries: [
        { name: "A", value: hexByte(state.a), width: "byte" },
        { name: "Flags", value: hexByte(f), width: "byte" },
      ],
    },
    {
      label: "Pairs",
      entries: [
        { name: "BC", value: pair(state.b, state.c), width: "word" },
        { name: "DE", value: pair(state.d, state.e), width: "word" },
        { name: "HL", value: pair(state.h, state.l), width: "word" },
      ],
    },
    {
      label: "Pointers",
      entries: [
        { name: "SP", value: hexWord(state.sp), width: "word" },
        { name: "PC", value: hexWord(state.pc), width: "word" },
      ],
    },
    {
      label: "Flags",
      entries: [
        { name: "S", value: (f >> 7) & 1 ? "1" : "0", width: "byte" },
        { name: "Z", value: (f >> 6) & 1 ? "1" : "0", width: "byte" },
        { name: "AC", value: (f >> 4) & 1 ? "1" : "0", width: "byte" },
        { name: "P", value: (f >> 2) & 1 ? "1" : "0", width: "byte" },
        { name: "CY", value: f & 1 ? "1" : "0", width: "byte" },
      ],
    },
  ];
}

export const cpuDefinition: CpuDefinition = {
  id: "i8080",
  name: "Intel 8080",
  endianness: "little",

  createEmulator: (id: string, bus: Bus) => new I8080(id, bus),
  createOpcodeTable: () => new I8080OpcodeTable(),

  disassemble: (startAddress, count, readByte) =>
    disassemble8080(startAddress, count, readByte, false),

  syntaxProfiles: [i8080IntelProfile],
  defaultSyntax: i8080IntelProfile,

  monacoLanguageId: "asm8080",
  monacoLanguage: i8080MonacoLanguage,

  instructionDocs: i8080Instructions,

  registerNames: ["A", "F", "BC", "DE", "HL", "SP", "PC"],
  formatRegisters: i8080FormatRegisters,
};
