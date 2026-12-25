/**
 * Motorola 6800 assembler opcode table.
 *
 * Maps mnemonics and operand shapes onto the instruction spec, which is where the opcodes
 * and cycle counts live. This file used to carry its own copy in six tables, with a flat
 * per-mode cycle table that could not express a store costing more than a load.
 *
 * Automatic addressing mode detection:
 * - No operand → Inherent
 * - Operand "A" or "B" → Accumulator
 * - #value → Immediate (8-bit or 16-bit for LDS/LDX/CPX)
 * - value < 256 → Direct (zero page $00-$FF)
 * - value >= 256 → Extended (full 16-bit address)
 * - value,X → Indexed
 * - Branches → Relative (signed 8-bit offset)
 */

import type { OpcodeTable, OpcodeEntry } from "@/tools/ide/lib/core/assembler/opcodes/types";
import { imm8, imm16 } from "@/tools/ide/lib/core/assembler/opcodes/helpers";

import {
  AddressingMode, BY_MNEMONIC, operandBytes, type M6800Instruction,
} from "./spec";
/**
 * The operand shapes the assembler can resolve from written syntax. Narrower than the
 * spec's mode list on purpose: IMM covers both widths, since which one an instruction
 * takes is a property of the instruction rather than of how the operand was written.
 */
type AddrMode = "INH" | "ACCA" | "ACCB" | "IMM" | "DIR" | "EXT" | "IDX" | "REL";

/** Spec modes each resolved operand shape may select, in preference order. */
const MODE_CANDIDATES: Record<AddrMode, AddressingMode[]> = {
  INH: [AddressingMode.Inherent, AddressingMode.AccumulatorA, AddressingMode.AccumulatorB],
  // An accumulator that is named is that one: either used to do, and `INCA B` was INCA.
  ACCA: [AddressingMode.AccumulatorA],
  ACCB: [AddressingMode.AccumulatorB],
  IMM: [AddressingMode.Immediate, AddressingMode.Immediate16],
  // Relative trails the address modes: a branch target is written like any other address,
  // and only the branch instructions have a relative form, so nothing else can claim it.
  DIR: [AddressingMode.Direct, AddressingMode.Relative],
  EXT: [AddressingMode.Extended, AddressingMode.Relative],
  IDX: [AddressingMode.Indexed],
  REL: [AddressingMode.Relative],
};

/**
 * Pick the instruction a mnemonic and an operand shape select.
 *
 * A direct-page operand falls back to extended, which the 6800 requires for the
 * read-modify-write group: NEG, COM, JMP and the rest have no direct-page form, so
 * `NEG $12` has to widen to the three-byte extended encoding.
 */
function select(mnemonic: string, mode: AddrMode): M6800Instruction | null {
  const variants = BY_MNEMONIC.get(mnemonic);
  if (!variants) return null;

  for (const candidate of MODE_CANDIDATES[mode]) {
    const match = variants.find((v) => v.mode === candidate);
    if (match) return match;
  }
  return mode === "DIR" ? select(mnemonic, "EXT") : null;
}

function resolveAddrMode(
  operands: { type: string; value: string | number }[]
): { mode: AddrMode; operandIndex: number } | null {
  if (operands.length === 0) return { mode: "INH", operandIndex: -1 };

  const op = operands[0];
  const t = op.type.toLowerCase();

  if (t === "register") {
    const v = String(op.value).toUpperCase();
    if (v === "A" || v === "B") return { mode: `ACC${v}`, operandIndex: 0 };
    // Check for indexed mode: second operand is X register
    if (operands.length >= 2 && String(operands[1].value).toUpperCase() === "X") {
      return { mode: "IDX", operandIndex: 0 };
    }
    // The old "label tagged as register" fallback lived here. registerNames is now
    // required on every SyntaxProfile, so an identifier is only ever tagged "register"
    // when it really is one — labels arrive as "expression" and are handled below.
    return null;
  }

  // Only "immediate". A bare symbol is "expression": treating it as IMM here is what made
  // `LDAA MSG` emit an 8-bit immediate and `JMP LABEL` fail.
  if (t === "immediate") return { mode: "IMM", operandIndex: 0 };

  if (t === "indirect" || t === "indexed") return { mode: "IDX", operandIndex: 0 };

  if (t === "address" || t === "expression") {
    // A number as written, or nothing: an expression has no size until its
    // names have values. It was read as far as it was a number - `4*64` was
    // 4, a direct address, and the byte written for 256 was 00.
    const val = typeof op.value === "number" ? op.value : NaN;
    // Check for indexed mode: second operand is X register
    if (operands.length >= 2 && String(operands[1].value).toUpperCase() === "X") {
      return { mode: "IDX", operandIndex: 0 };
    }
    if (isNaN(val)) return { mode: "EXT", operandIndex: 0 };
    return val < 256 ? { mode: "DIR", operandIndex: 0 } : { mode: "EXT", operandIndex: 0 };
  }

  return null;
}

// imm8 imported from shared helpers; m6800 uses big-endian 16-bit immediates
const imm16be = (operandIndex: number) => imm16(operandIndex, true);

export class M6800OpcodeTable implements OpcodeTable {
  /** By its own name, or as Motorola writes it with the accumulator a word of its own: LDA for LDAA and LDAB. */
  knowsMnemonic(mnemonic: string): boolean {
    const mn = mnemonic.toUpperCase();
    return BY_MNEMONIC.has(mn) || BY_MNEMONIC.has(`${mn}A`) || BY_MNEMONIC.has(`${mn}B`);
  }

  lookup(
    mnemonic: string,
    operands: { type: string; value: string | number }[]
  ): OpcodeEntry | null {
    // Motorola writes the accumulator as a word of its own: NEG A, LDA A #5,
    // STA B 0,X. Here it is the mnemonic's last letter, so those are looked
    // up as NEGA, LDAA #5 and STAB 0,X.
    const first = operands[0];
    const accumulator = first?.type.toLowerCase() === "register" ? String(first.value).toUpperCase() : "";
    if ((accumulator === "A" || accumulator === "B") && BY_MNEMONIC.has(mnemonic.toUpperCase() + accumulator)) {
      const entry = this.lookup(mnemonic + accumulator, operands.slice(1));
      // The operand its bytes come from is one further along in what was written.
      return entry && { ...entry, immediateBytes: entry.immediateBytes?.map((spec) => ({ ...spec, operandIndex: spec.operandIndex + 1 })) };
    }

    const resolved = resolveAddrMode(operands);
    if (!resolved) return null;

    const instruction = select(mnemonic.toUpperCase(), resolved.mode);
    if (!instruction) return null;

    const entry: OpcodeEntry = {
      bytes: [instruction.opcode],
      cycles: instruction.cycles,
    };

    const size = operandBytes(instruction.mode);
    if (size === 1) {
      entry.immediateBytes =
        instruction.mode === AddressingMode.Relative
          ? [{ operandIndex: 0, size: 1, relative: true }]
          : imm8(0);
    } else if (size === 2) {
      // The 6800 is big-endian: the high byte comes first, unlike every Intel-descended
      // CPU in this repo.
      entry.immediateBytes = imm16be(0);
    }

    return entry;
  }
}
