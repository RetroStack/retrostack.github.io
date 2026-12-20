/**
 * Standardized interface every CPU module must export.
 * Consuming code uses this single contract instead of per-CPU switch statements.
 */

import type { CpuComponent, Bus } from "./emulator";
import type { OpcodeTable } from "@/tools/ide/lib/core/assembler/opcodes/types";
import type { SyntaxProfile } from "./assembler";

export interface DisassembledInstruction {
  address: number;
  bytes: number[];
  mnemonic: string;
  operands: string;
  size: number;
  cycles?: number;
}

export interface InstructionDoc {
  mnemonic: string;
  description: string;
  syntax: string;
  flags?: string;
  cycles?: string;
  bytes?: string;
  example?: string;
}

/** One row of the CPU State panel. */
export interface RegisterDisplayEntry {
  /** What the row is labelled: ACCA, AF', CY. */
  name: string;
  value: string;
  width: "byte" | "word";
  /**
   * The register an edit of this row writes, as the emulator's `setRegister`
   * names it. Left out where that is the label in lower case.
   */
  key?: string;
  /** For a flag: which bit of `key` it is. An edit writes the register with that bit changed. */
  bit?: number;
}

export interface RegisterDisplayGroup {
  label: string;
  entries: RegisterDisplayEntry[];
}

export interface MonacoLanguageDef {
  keywords: string[];
  registers: string[];
  directives: string[];
  tokenizer: Record<string, unknown>;
}

export interface CpuDefinition {
  /** Unique CPU identifier (e.g., "z80", "m6502") */
  id: string;
  /** Human-readable name */
  name: string;
  /** Native byte order for multi-byte values */
  endianness: "little" | "big";

  /** Create a CPU emulator instance */
  createEmulator(id: string, bus: Bus): CpuComponent;

  /** Assembler opcode table for this CPU */
  createOpcodeTable(): OpcodeTable;

  /** Disassemble memory into mnemonics */
  disassemble(
    startAddress: number,
    count: number,
    readByte: (addr: number) => number
  ): DisassembledInstruction[];

  /** Syntax profiles (may have multiple, e.g., Z80 has Zilog/Modern/EDTASM/TDL) */
  syntaxProfiles: SyntaxProfile[];
  /** Default syntax profile */
  defaultSyntax: SyntaxProfile;

  /** Monaco language ID for editor syntax highlighting */
  monacoLanguageId: string;
  /** Monaco language definition (tokenizer rules) */
  monacoLanguage: MonacoLanguageDef;

  /** Instruction documentation for hover/autocomplete */
  instructionDocs: Record<string, InstructionDoc>;

  /** Register names for the debugger panel */
  registerNames: string[];
  /** Format CPU state for the debugger register panel */
  formatRegisters(state: Record<string, unknown>): RegisterDisplayGroup[];
}
