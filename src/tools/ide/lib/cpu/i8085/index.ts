/**
 * Intel 8085 CPU Module
 *
 * Extends the 8080 module with 8085-specific features. Inherits registers,
 * disassembler, and documentation from the 8080 module; its syntax profile
 * is the 8080's under its own name (see ./syntax).
 */
import type { CpuDefinition } from '@/tools/ide/lib/types/cpu-definition';
import type { Bus } from '@/tools/ide/lib/types/emulator';
import { I8085 } from './emulator';
import { I8085OpcodeTable } from './assembler';
import { i8085IntelProfile } from './syntax';
import { i8080MonacoLanguage, i8080FormatRegisters } from '@/tools/ide/lib/cpu/i8080';
import { disassemble8080 } from '@/tools/ide/lib/cpu/i8080/disassembler';
import { i8080Instructions } from '@/tools/ide/lib/cpu/i8080/docs';

export const cpuDefinition: CpuDefinition = {
  id: "i8085",
  name: "Intel 8085",
  endianness: "little",

  createEmulator: (id: string, bus: Bus) => new I8085(id, bus),
  createOpcodeTable: () => new I8085OpcodeTable(),

  disassemble: (startAddress, count, readByte) =>
    disassemble8080(startAddress, count, readByte, true),

  syntaxProfiles: [i8085IntelProfile],
  defaultSyntax: i8085IntelProfile,

  monacoLanguageId: "asm8080",
  monacoLanguage: i8080MonacoLanguage,

  instructionDocs: i8080Instructions,

  registerNames: ["A", "F", "BC", "DE", "HL", "SP", "PC"],
  formatRegisters: i8080FormatRegisters,
};
