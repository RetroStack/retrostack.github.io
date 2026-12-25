/**
 * MOS 6502 assembler opcode table.
 *
 * Maps mnemonics and operand shapes onto the instruction spec, which is where the opcodes
 * and cycle counts live — this file used to carry its own copy of all 151, alongside the
 * decoder's and the disassembler's.
 *
 * What is genuinely the assembler's own problem, and all that is left here, is working out
 * which addressing mode a written operand means: `#$FF` is immediate, `$10` is zero page
 * but `$1234` is absolute, `($12,X)` is indexed indirect, and a bare symbol is an address
 * whose width is not yet known.
 */

import type { OpcodeTable, OpcodeEntry } from "@/tools/ide/lib/core/assembler/opcodes/types";
import {
  AddressingMode, BY_MNEMONIC, operandBytes, type M6502Instruction,
} from "./spec";

// --- Addressing mode detection -----------------------------------------------

function detectAddressingMode(
  operands: { type: string; value: string | number }[],
  availableModes: AddressingMode[],
): AddressingMode | null {
  if (operands.length === 0) {
    // Could be implied or accumulator (some assemblers allow "ASL" without "A")
    if (availableModes.includes(AddressingMode.Implied)) return AddressingMode.Implied;
    if (availableModes.includes(AddressingMode.Accumulator)) return AddressingMode.Accumulator;
    return null;
  }

  const op0 = operands[0];
  // An operand no mode has a use for is not dropped: the mode was chosen
  // from the first, and `LDA #$10,X` assembled as `LDA #$10`, `LDA $10,S`
  // as `LDA $10`, without a word. Only an address takes a second, and that
  // one is X or Y.
  const indexed = op0.type === "address" || op0.type === "expression";
  if (operands.length > (indexed ? 2 : 1)) return null;

  // Accumulator
  if (op0.type === "register" && String(op0.value).toUpperCase() === "A") {
    return AddressingMode.Accumulator;
  }

  // Immediate. Only "immediate" — a bare symbol is "expression" and belongs to the
  // address branch below. Accepting both here is what made `LDA MESSAGE,X` emit
  // A9 <lowbyte> (immediate, 2 bytes, ",X" discarded) and `JMP LOOP` fail outright.
  if (op0.type === "immediate") {
    return AddressingMode.Immediate;
  }

  // Indirect modes — check value pattern
  if (op0.type === "indirect") {
    const val = String(op0.value).toUpperCase();
    // (zp,X) — Indexed Indirect
    if (/,\s*X\s*\)/.test(val)) {
      return AddressingMode.IndirectX;
    }
    // (zp),Y — Indirect Indexed
    if (/\)\s*,\s*Y/.test(val)) {
      return AddressingMode.IndirectY;
    }
    // (abs) — Indirect (JMP only). With something after the bracket that is
    // not the ,Y above, it is none of the three: `JMP ($1234),X` was `JMP ($1234)`.
    return val.trimEnd().endsWith(")") ? AddressingMode.Indirect : null;
  }

  // Address-based modes. "expression" is an unresolved symbol used as an address; its
  // value is a string, so `value` is NaN and the isNaN branch below selects ABSOLUTE.
  if (op0.type === "address" || op0.type === "expression") {
    const value = typeof op0.value === "number" ? op0.value : NaN;

    // Check for indexed modes via second operand
    if (operands.length >= 2) {
      const reg = String(operands[1].value).toUpperCase();
      // A name's value is not known here, so it gets the absolute form, which
      // holds anything - where there is one. STX and LDX's stores have only the
      // zero-page form of ,Y, and STY of ,X: `STX ZP,Y` was refused outright,
      // however small ZP was. It takes the form there is, and codegen says so
      // if the name turns out not to fit a byte.
      if (reg === "X") {
        if ((value < 256 || !availableModes.includes(AddressingMode.AbsoluteX)) && availableModes.includes(AddressingMode.ZeroPageX)) {
          return AddressingMode.ZeroPageX;
        }
        return AddressingMode.AbsoluteX;
      }
      if (reg === "Y") {
        if ((value < 256 || !availableModes.includes(AddressingMode.AbsoluteY)) && availableModes.includes(AddressingMode.ZeroPageY)) {
          return AddressingMode.ZeroPageY;
        }
        return AddressingMode.AbsoluteY;
      }
      return null;
    }

    // Relative mode (branches) — the table has relative, address operand resolves to it
    if (availableModes.includes(AddressingMode.Relative)) {
      return AddressingMode.Relative;
    }

    // Labels (unresolved symbols) — always use absolute since address unknown at this point
    if (isNaN(value)) {
      return AddressingMode.Absolute;
    }

    // Zero page vs absolute
    if (value < 256 && availableModes.includes(AddressingMode.ZeroPage)) {
      return AddressingMode.ZeroPage;
    }
    return AddressingMode.Absolute;
  }

  return null;
}

// --- Build the OpcodeEntry from a spec instruction --------------------------

/**
 * Where the operand bytes go, by addressing mode.
 *
 * The old version was a thirteen-case switch that restated what operandBytes() already
 * knows. Only two things vary: how many bytes follow the opcode, and whether the value is
 * PC-relative — which is true of exactly one mode.
 */
function buildEntry(instruction: M6502Instruction): OpcodeEntry {
  const entry: OpcodeEntry = {
    bytes: [instruction.opcode],
    cycles: instruction.cycles,
  };
  if (instruction.cyclesAlt !== undefined) {
    entry.cyclesAlt = instruction.cyclesAlt;
  }

  const size = operandBytes(instruction.mode);
  if (size > 0) {
    entry.immediateBytes = [{
      operandIndex: 0,
      size,
      ...(instruction.mode === AddressingMode.Relative ? { relative: true } : {}),
    }];
  }
  return entry;
}

// --- The opcode table class --------------------------------------------------

export class M6502OpcodeTable implements OpcodeTable {
  knowsMnemonic(mnemonic: string): boolean {
    return BY_MNEMONIC.has(mnemonic.toUpperCase());
  }

  lookup(
    mnemonic: string,
    operands: { type: string; value: string | number }[],
  ): OpcodeEntry | null {
    const variants = BY_MNEMONIC.get(mnemonic.toUpperCase());
    if (!variants) return null;

    const availableModes = variants.map((v) => v.mode);
    const mode = detectAddressingMode(operands, availableModes);
    if (mode === null) return null;

    const match = variants.find((v) => v.mode === mode);
    if (!match) return null;

    return buildEntry(match);
  }
}
