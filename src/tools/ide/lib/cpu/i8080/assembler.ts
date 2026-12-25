/**
 * Intel 8080 Assembler Opcode Table
 *
 * Maps Intel 8080 assembly mnemonics to machine code bytes.
 * Uses Intel notation: MOV, MVI, LDA, STA, ADD, SUB, etc.
 * Register encoding: B=0, C=1, D=2, E=3, H=4, L=5, M=6, A=7.
 */

import type { OpcodeTable, OpcodeEntry } from "@/tools/ide/lib/core/assembler/opcodes/types";
import { imm8, imm16 } from "@/tools/ide/lib/core/assembler/opcodes/helpers";

// Register encoding: B=0, C=1, D=2, E=3, H=4, L=5, M=6, A=7
const REG_MAP: Record<string, number> = {
  B: 0, C: 1, D: 2, E: 3, H: 4, L: 5, M: 6, A: 7,
};

// Register pair encoding for LXI, PUSH/POP, INX/DCX, DAD
const RP_MAP: Record<string, number> = {
  B: 0, BC: 0, D: 1, DE: 1, H: 2, HL: 2, SP: 3,
};

// PSW is treated specially for PUSH/POP
const RP_PUSH_POP_MAP: Record<string, number> = {
  B: 0, BC: 0, D: 1, DE: 1, H: 2, HL: 2, PSW: 3,
};

/** Single-register ALU ops: ADD, ADC, SUB, SBB, ANA, XRA, ORA, CMP */
const ALU_REG_BASE: Record<string, number> = {
  ADD: 0x80, ADC: 0x88, SUB: 0x90, SBB: 0x98,
  ANA: 0xa0, XRA: 0xa8, ORA: 0xb0, CMP: 0xb8,
};

/** Immediate ALU ops */
const ALU_IMM: Record<string, number> = {
  ADI: 0xc6, ACI: 0xce, SUI: 0xd6, SBI: 0xde,
  ANI: 0xe6, XRI: 0xee, ORI: 0xf6, CPI: 0xfe,
};

/** No-operand (implied) instructions */
const IMPLIED: Record<string, number> = {
  NOP: 0x00, HLT: 0x76, EI: 0xfb, DI: 0xf3,
  DAA: 0x27, CMA: 0x2f, STC: 0x37, CMC: 0x3f,
  RLC: 0x07, RRC: 0x0f, RAL: 0x17, RAR: 0x1f,
  RET: 0xc9, RNZ: 0xc0, RZ: 0xc8, RNC: 0xd0, RC: 0xd8,
  RPO: 0xe0, RPE: 0xe8, RP: 0xf0, RM: 0xf8,
  PCHL: 0xe9, XTHL: 0xe3, XCHG: 0xeb, SPHL: 0xf9,
};

/** Jump/call instructions with 16-bit address */
const JUMP_CALL: Record<string, number> = {
  JMP: 0xc3, JNZ: 0xc2, JZ: 0xca, JNC: 0xd2, JC: 0xda,
  JPO: 0xe2, JPE: 0xea, JP: 0xf2, JM: 0xfa,
  CALL: 0xcd, CNZ: 0xc4, CZ: 0xcc, CNC: 0xd4, CC: 0xdc,
  CPO: 0xe4, CPE: 0xec, CP: 0xf4, CM: 0xfc,
};

/** 8-bit immediate with address operand: LDA, STA, LHLD, SHLD */
const ADDR16: Record<string, number> = {
  LDA: 0x3a, STA: 0x32, LHLD: 0x2a, SHLD: 0x22,
};

/** I/O instructions with 8-bit port */
const IO_OPS: Record<string, number> = {
  IN: 0xdb, OUT: 0xd3,
};

function isRegister(op: { type: string; value: string | number }): boolean {
  return op.type === "register";
}

function regValue(op: { type: string; value: string | number }): string {
  return String(op.value).toUpperCase();
}

// imm8 and imm16 imported from shared helpers

/** Cycle counts — approximate typical timings for 8080 */
const IMPLIED_CYCLES: Record<string, number> = {
  NOP: 4, HLT: 7, EI: 4, DI: 4,
  DAA: 4, CMA: 4, STC: 4, CMC: 4,
  RLC: 4, RRC: 4, RAL: 4, RAR: 4,
  RET: 10, RNZ: 5, RZ: 5, RNC: 5, RC: 5,
  RPO: 5, RPE: 5, RP: 5, RM: 5,
  PCHL: 5, XTHL: 18, XCHG: 4, SPHL: 5,
};

/**
 * Every mnemonic `lookup` has a branch for: those it names itself, and the
 * keys of the tables it reads. A test holds this to the names in the source.
 */
const MNEMONICS: ReadonlySet<string> = new Set([
  ..."CALL CC CM CNC CNZ CP CPE CPO CZ DAD DCR DCX INR INX LDAX LXI MOV MVI POP PUSH RST STAX".split(" "),
  ...Object.keys(IMPLIED),
  ...Object.keys(ALU_REG_BASE),
  ...Object.keys(ALU_IMM),
  ...Object.keys(ADDR16),
  ...Object.keys(JUMP_CALL),
  ...Object.keys(IO_OPS),
]);

export class I8080OpcodeTable implements OpcodeTable {
  knowsMnemonic(mnemonic: string): boolean {
    return MNEMONICS.has(mnemonic.toUpperCase());
  }

  lookup(
    mnemonic: string,
    operands: { type: string; value: string | number }[]
  ): OpcodeEntry | null {
    const mn = mnemonic.toUpperCase();

    // --- Implied (no operand) instructions ---
    if (mn in IMPLIED && operands.length === 0) {
      return {
        bytes: [IMPLIED[mn]],
        cycles: IMPLIED_CYCLES[mn] ?? 4,
      };
    }

    // --- MOV r, r' ---
    if (mn === "MOV" && operands.length === 2) {
      const dst = REG_MAP[regValue(operands[0])];
      const src = REG_MAP[regValue(operands[1])];
      if (dst === undefined || src === undefined) return null;
      const usesM = dst === 6 || src === 6;
      return {
        bytes: [0x40 + dst * 8 + src],
        cycles: usesM ? 7 : 5,
      };
    }

    // --- MVI r, n ---
    if (mn === "MVI" && operands.length === 2 && isRegister(operands[0])) {
      const r = REG_MAP[regValue(operands[0])];
      if (r === undefined) return null;
      return {
        bytes: [0x06 + r * 8],
        immediateBytes: imm8(1),
        cycles: r === 6 ? 10 : 7,
      };
    }

    // --- ALU register ops: ADD r, ADC r, SUB r, etc. ---
    if (mn in ALU_REG_BASE && operands.length === 1 && isRegister(operands[0])) {
      const src = REG_MAP[regValue(operands[0])];
      if (src === undefined) return null;
      return {
        bytes: [ALU_REG_BASE[mn] + src],
        cycles: src === 6 ? 7 : 4,
      };
    }

    // --- ALU immediate ops: ADI n, ACI n, etc. ---
    if (mn in ALU_IMM && operands.length === 1) {
      return {
        bytes: [ALU_IMM[mn]],
        immediateBytes: imm8(0),
        cycles: 7,
      };
    }

    // --- INR r, DCR r ---
    if ((mn === "INR" || mn === "DCR") && operands.length === 1 && isRegister(operands[0])) {
      const r = REG_MAP[regValue(operands[0])];
      if (r === undefined) return null;
      const base = mn === "INR" ? 0x04 : 0x05;
      return {
        bytes: [base + r * 8],
        cycles: r === 6 ? 10 : 5,
      };
    }

    // --- LXI rp, nn ---
    if (mn === "LXI" && operands.length === 2 && isRegister(operands[0])) {
      const rp = RP_MAP[regValue(operands[0])];
      if (rp === undefined) return null;
      return {
        bytes: [0x01 + rp * 16],
        immediateBytes: imm16(1),
        cycles: 10,
      };
    }

    // --- INX rp, DCX rp ---
    if ((mn === "INX" || mn === "DCX") && operands.length === 1 && isRegister(operands[0])) {
      const rp = RP_MAP[regValue(operands[0])];
      if (rp === undefined) return null;
      const base = mn === "INX" ? 0x03 : 0x0b;
      return {
        bytes: [base + rp * 16],
        cycles: 5,
      };
    }

    // --- DAD rp ---
    if (mn === "DAD" && operands.length === 1 && isRegister(operands[0])) {
      const rp = RP_MAP[regValue(operands[0])];
      if (rp === undefined) return null;
      return {
        bytes: [0x09 + rp * 16],
        cycles: 10,
      };
    }

    // --- PUSH rp, POP rp ---
    if ((mn === "PUSH" || mn === "POP") && operands.length === 1 && isRegister(operands[0])) {
      const rp = RP_PUSH_POP_MAP[regValue(operands[0])];
      if (rp === undefined) return null;
      const base = mn === "PUSH" ? 0xc5 : 0xc1;
      return {
        bytes: [base + rp * 16],
        cycles: mn === "PUSH" ? 11 : 10,
      };
    }

    // --- LDAX rp, STAX rp ---
    if ((mn === "LDAX" || mn === "STAX") && operands.length === 1 && isRegister(operands[0])) {
      const rv = regValue(operands[0]);
      if (mn === "LDAX") {
        if (rv === "B" || rv === "BC") return { bytes: [0x0a], cycles: 7 };
        if (rv === "D" || rv === "DE") return { bytes: [0x1a], cycles: 7 };
      } else {
        if (rv === "B" || rv === "BC") return { bytes: [0x02], cycles: 7 };
        if (rv === "D" || rv === "DE") return { bytes: [0x12], cycles: 7 };
      }
      return null;
    }

    // --- LDA nn, STA nn, LHLD nn, SHLD nn ---
    if (mn in ADDR16 && operands.length === 1) {
      return {
        bytes: [ADDR16[mn]],
        immediateBytes: imm16(0),
        cycles: 13,
      };
    }

    // --- Jump/Call with 16-bit address ---
    if (mn in JUMP_CALL && operands.length === 1) {
      const isCallMn = mn === "CALL" || mn === "CNZ" || mn === "CZ" || mn === "CNC" ||
        mn === "CC" || mn === "CPO" || mn === "CPE" || mn === "CP" || mn === "CM";
      return {
        bytes: [JUMP_CALL[mn]],
        immediateBytes: imm16(0),
        cycles: isCallMn ? 17 : 10,
      };
    }

    // --- RST n ---
    if (mn === "RST" && operands.length === 1) {
      const n = typeof operands[0].value === "number"
        ? operands[0].value
        : parseInt(String(operands[0].value), 10);
      if (n < 0 || n > 7 || isNaN(n)) return null;
      return {
        bytes: [0xc7 + n * 8],
        cycles: 11,
      };
    }

    // --- IN n, OUT n ---
    if (mn in IO_OPS && operands.length === 1) {
      return {
        bytes: [IO_OPS[mn]],
        immediateBytes: imm8(0),
        cycles: 10,
      };
    }

    return null;
  }
}
