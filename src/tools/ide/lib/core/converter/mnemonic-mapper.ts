/**
 * Mnemonic Mapper — 8080 ↔ Z80 bidirectional instruction translation.
 *
 * The Intel 8080 and Zilog Z80 share the same binary ISA (the Z80 extends it),
 * but use completely different assembly mnemonics. This module translates
 * instruction nodes between the two at the AST level, preserving labels and
 * comments while remapping mnemonics and operands.
 */

import type { ASTNode, Operand, OperandType, CpuType } from "@/tools/ide/lib/types/assembler";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface MappedInstruction {
  mnemonic: string;
  operands: Operand[];
}

type TransformFn = (operands: Operand[]) => MappedInstruction | null;

// ---------------------------------------------------------------------------
// Helper: create operands
// ---------------------------------------------------------------------------

function regOp(name: string): Operand {
  return { type: "register", value: name, tokens: [] };
}

function indirOp(name: string): Operand {
  return { type: "indirect", value: `(${name})`, tokens: [] };
}

function condOp(name: string): Operand {
  return { type: "condition", value: name, tokens: [] };
}

function immOp(value: string | number, type: OperandType = "address"): Operand {
  return { type, value, tokens: [] };
}

/** Clone an operand, changing only its value and optionally type */
function reOp(op: Operand, value: string | number, type?: OperandType): Operand {
  return { ...op, value, type: type ?? op.type };
}

// ---------------------------------------------------------------------------
// 8080 → Z80 register remapping
// ---------------------------------------------------------------------------

/** 8080 single register to Z80 (in non-pair context): M → (HL), others pass through */
function mapReg8080(op: Operand): Operand {
  const v = String(op.value).toUpperCase();
  if (v === "M") return indirOp("HL");
  return op;
}

/** 8080 register pair name to Z80 pair name */
const RP_8080_TO_Z80: Record<string, string> = {
  B: "BC", D: "DE", H: "HL", SP: "SP",
  BC: "BC", DE: "DE", HL: "HL",
  PSW: "AF",
};

/** Map a register pair operand from 8080 to Z80 */
function mapRP8080(op: Operand): Operand {
  const v = String(op.value).toUpperCase();
  const mapped = RP_8080_TO_Z80[v];
  if (mapped) return reOp(op, mapped);
  return op;
}

// ---------------------------------------------------------------------------
// Z80 → 8080 register remapping
// ---------------------------------------------------------------------------

/** Whether an operand in brackets is (HL): the one memory operand an 8080's arithmetic takes, as M. */
const isThroughHl = (op: Operand): boolean => String(op.value).toUpperCase().replace(/\s/g, "") === "(HL)";

/** Z80 to 8080 single register: (HL) → M */
function mapRegZ80(op: Operand): Operand {
  const v = String(op.value).toUpperCase();
  if (v === "(HL)" || (op.type === "indirect" && v === "(HL)")) {
    return regOp("M");
  }
  return op;
}

/** Z80 pair name to 8080 pair name */
const RP_Z80_TO_8080: Record<string, string> = {
  BC: "B", DE: "D", HL: "H", SP: "SP", AF: "PSW",
};

function mapRPZ80(op: Operand): Operand {
  const v = String(op.value).toUpperCase();
  const mapped = RP_Z80_TO_8080[v];
  if (mapped) return reOp(op, mapped);
  return op;
}

// ---------------------------------------------------------------------------
// 8080 → Z80 mapping table
// ---------------------------------------------------------------------------

const i8080ToZ80: Record<string, TransformFn> = {
  // Data transfer
  MOV: (ops) => ({ mnemonic: "LD", operands: [mapReg8080(ops[0]), mapReg8080(ops[1])] }),
  MVI: (ops) => ({ mnemonic: "LD", operands: [mapReg8080(ops[0]), ops[1]] }),
  LDA: (ops) => ({ mnemonic: "LD", operands: [regOp("A"), indirOp(formatOperandValue(ops[0]))] }),
  STA: (ops) => ({ mnemonic: "LD", operands: [indirOp(formatOperandValue(ops[0])), regOp("A")] }),
  LDAX: (ops) => {
    const rp = String(ops[0].value).toUpperCase();
    const pair = rp === "B" || rp === "BC" ? "BC" : "DE";
    return { mnemonic: "LD", operands: [regOp("A"), indirOp(pair)] };
  },
  STAX: (ops) => {
    const rp = String(ops[0].value).toUpperCase();
    const pair = rp === "B" || rp === "BC" ? "BC" : "DE";
    return { mnemonic: "LD", operands: [indirOp(pair), regOp("A")] };
  },
  LXI: (ops) => ({ mnemonic: "LD", operands: [mapRP8080(ops[0]), ops[1]] }),
  LHLD: (ops) => ({ mnemonic: "LD", operands: [regOp("HL"), indirOp(formatOperandValue(ops[0]))] }),
  SHLD: (ops) => ({ mnemonic: "LD", operands: [indirOp(formatOperandValue(ops[0])), regOp("HL")] }),

  // ALU register ops
  ADD: (ops) => ({ mnemonic: "ADD", operands: [regOp("A"), mapReg8080(ops[0])] }),
  ADC: (ops) => ({ mnemonic: "ADC", operands: [regOp("A"), mapReg8080(ops[0])] }),
  SUB: (ops) => ({ mnemonic: "SUB", operands: [mapReg8080(ops[0])] }),
  SBB: (ops) => ({ mnemonic: "SBC", operands: [regOp("A"), mapReg8080(ops[0])] }),
  ANA: (ops) => ({ mnemonic: "AND", operands: [mapReg8080(ops[0])] }),
  XRA: (ops) => ({ mnemonic: "XOR", operands: [mapReg8080(ops[0])] }),
  ORA: (ops) => ({ mnemonic: "OR", operands: [mapReg8080(ops[0])] }),
  CMP: (ops) => ({ mnemonic: "CP", operands: [mapReg8080(ops[0])] }),

  // ALU immediate ops
  ADI: (ops) => ({ mnemonic: "ADD", operands: [regOp("A"), ops[0]] }),
  ACI: (ops) => ({ mnemonic: "ADC", operands: [regOp("A"), ops[0]] }),
  SUI: (ops) => ({ mnemonic: "SUB", operands: [ops[0]] }),
  SBI: (ops) => ({ mnemonic: "SBC", operands: [regOp("A"), ops[0]] }),
  ANI: (ops) => ({ mnemonic: "AND", operands: [ops[0]] }),
  XRI: (ops) => ({ mnemonic: "XOR", operands: [ops[0]] }),
  ORI: (ops) => ({ mnemonic: "OR", operands: [ops[0]] }),
  CPI: (ops) => ({ mnemonic: "CP", operands: [ops[0]] }),

  // Increment/decrement
  INR: (ops) => ({ mnemonic: "INC", operands: [mapReg8080(ops[0])] }),
  DCR: (ops) => ({ mnemonic: "DEC", operands: [mapReg8080(ops[0])] }),
  INX: (ops) => ({ mnemonic: "INC", operands: [mapRP8080(ops[0])] }),
  DCX: (ops) => ({ mnemonic: "DEC", operands: [mapRP8080(ops[0])] }),

  // 16-bit arithmetic
  DAD: (ops) => ({ mnemonic: "ADD", operands: [regOp("HL"), mapRP8080(ops[0])] }),

  // Stack
  PUSH: (ops) => ({ mnemonic: "PUSH", operands: [mapRP8080(ops[0])] }),
  POP: (ops) => ({ mnemonic: "POP", operands: [mapRP8080(ops[0])] }),

  // Jumps
  JMP: (ops) => ({ mnemonic: "JP", operands: ops }),
  JNZ: (ops) => ({ mnemonic: "JP", operands: [condOp("NZ"), ops[0]] }),
  JZ:  (ops) => ({ mnemonic: "JP", operands: [condOp("Z"), ops[0]] }),
  JNC: (ops) => ({ mnemonic: "JP", operands: [condOp("NC"), ops[0]] }),
  JC:  (ops) => ({ mnemonic: "JP", operands: [condOp("C"), ops[0]] }),
  JPO: (ops) => ({ mnemonic: "JP", operands: [condOp("PO"), ops[0]] }),
  JPE: (ops) => ({ mnemonic: "JP", operands: [condOp("PE"), ops[0]] }),
  JP:  (ops) => ({ mnemonic: "JP", operands: [condOp("P"), ops[0]] }),  // 8080 "jump if positive"
  JM:  (ops) => ({ mnemonic: "JP", operands: [condOp("M"), ops[0]] }),

  // Calls
  CALL: (ops) => ({ mnemonic: "CALL", operands: ops }),
  CNZ: (ops) => ({ mnemonic: "CALL", operands: [condOp("NZ"), ops[0]] }),
  CZ:  (ops) => ({ mnemonic: "CALL", operands: [condOp("Z"), ops[0]] }),
  CNC: (ops) => ({ mnemonic: "CALL", operands: [condOp("NC"), ops[0]] }),
  CC:  (ops) => ({ mnemonic: "CALL", operands: [condOp("C"), ops[0]] }),
  CPO: (ops) => ({ mnemonic: "CALL", operands: [condOp("PO"), ops[0]] }),
  CPE: (ops) => ({ mnemonic: "CALL", operands: [condOp("PE"), ops[0]] }),
  CP:  (ops) => ({ mnemonic: "CALL", operands: [condOp("P"), ops[0]] }),  // 8080 "call if positive"
  CM:  (ops) => ({ mnemonic: "CALL", operands: [condOp("M"), ops[0]] }),

  // Returns
  RET: () => ({ mnemonic: "RET", operands: [] }),
  RNZ: () => ({ mnemonic: "RET", operands: [condOp("NZ")] }),
  RZ:  () => ({ mnemonic: "RET", operands: [condOp("Z")] }),
  RNC: () => ({ mnemonic: "RET", operands: [condOp("NC")] }),
  RC:  () => ({ mnemonic: "RET", operands: [condOp("C")] }),
  RPO: () => ({ mnemonic: "RET", operands: [condOp("PO")] }),
  RPE: () => ({ mnemonic: "RET", operands: [condOp("PE")] }),
  RP:  () => ({ mnemonic: "RET", operands: [condOp("P")] }),   // 8080 "return if positive"
  RM:  () => ({ mnemonic: "RET", operands: [condOp("M")] }),

  // Rotate
  RLC: () => ({ mnemonic: "RLCA", operands: [] }),
  RRC: () => ({ mnemonic: "RRCA", operands: [] }),
  RAL: () => ({ mnemonic: "RLA", operands: [] }),
  RAR: () => ({ mnemonic: "RRA", operands: [] }),

  // Misc
  HLT: ()  => ({ mnemonic: "HALT", operands: [] }),
  CMA: ()  => ({ mnemonic: "CPL", operands: [] }),
  STC: ()  => ({ mnemonic: "SCF", operands: [] }),
  CMC: ()  => ({ mnemonic: "CCF", operands: [] }),
  NOP: ()  => ({ mnemonic: "NOP", operands: [] }),
  DAA: ()  => ({ mnemonic: "DAA", operands: [] }),
  DI:  ()  => ({ mnemonic: "DI", operands: [] }),
  EI:  ()  => ({ mnemonic: "EI", operands: [] }),
  PCHL: () => ({ mnemonic: "JP", operands: [indirOp("HL")] }),
  XTHL: () => ({ mnemonic: "EX", operands: [indirOp("SP"), regOp("HL")] }),
  XCHG: () => ({ mnemonic: "EX", operands: [regOp("DE"), regOp("HL")] }),
  SPHL: () => ({ mnemonic: "LD", operands: [regOp("SP"), regOp("HL")] }),

  // I/O
  IN: (ops) => ({ mnemonic: "IN", operands: [regOp("A"), indirOp(formatOperandValue(ops[0]))] }),
  OUT: (ops) => ({ mnemonic: "OUT", operands: [indirOp(formatOperandValue(ops[0])), regOp("A")] }),

  // RST: 8080 RST n (0-7) → Z80 RST n*8
  RST: (ops) => {
    const n = typeof ops[0].value === "number" ? ops[0].value : parseInt(String(ops[0].value), 10);
    if (!isNaN(n) && n >= 0 && n <= 7) {
      return { mnemonic: "RST", operands: [immOp(n * 8)] };
    }
    return { mnemonic: "RST", operands: ops };
  },

  // 8085-specific, and nothing a Z80 has: passed on, they were Z80 output with two 8085 instructions in it.
  RIM: () => null,
  SIM: () => null,
};

// ---------------------------------------------------------------------------
// Z80 → 8080 mapping table
// ---------------------------------------------------------------------------

/** Z80 condition code → 8080 conditional jump mnemonic */
const Z80_CC_TO_8080_JMP: Record<string, string> = {
  NZ: "JNZ", Z: "JZ", NC: "JNC", C: "JC", PO: "JPO", PE: "JPE", P: "JP", M: "JM",
};
/** The conditions a relative jump can test. */
const JR_CONDITIONS = new Set(["NZ", "Z", "NC", "C"]);
const Z80_CC_TO_8080_CALL: Record<string, string> = {
  NZ: "CNZ", Z: "CZ", NC: "CNC", C: "CC", PO: "CPO", PE: "CPE", P: "CP", M: "CM",
};
const Z80_CC_TO_8080_RET: Record<string, string> = {
  NZ: "RNZ", Z: "RZ", NC: "RNC", C: "RC", PO: "RPO", PE: "RPE", P: "RP", M: "RM",
};

/** Z80 ALU mnemonics that take 1 operand → 8080 equivalents */
const Z80_ALU1_TO_8080_REG: Record<string, string> = {
  SUB: "SUB", AND: "ANA", XOR: "XRA", OR: "ORA", CP: "CMP",
};
const Z80_ALU1_TO_8080_IMM: Record<string, string> = {
  SUB: "SUI", AND: "ANI", XOR: "XRI", OR: "ORI", CP: "CPI",
};

/** Z80 ALU mnemonics that take 2 operands (A,x) → 8080 equivalents */
const Z80_ALU2_TO_8080_REG: Record<string, string> = {
  ADD: "ADD", ADC: "ADC", SBC: "SBB",
};
const Z80_ALU2_TO_8080_IMM: Record<string, string> = {
  ADD: "ADI", ADC: "ACI", SBC: "SBI",
};

/** Z80-only instructions that have no 8080 equivalent */
const Z80_ONLY = new Set([
  "EXX", "DJNZ", "NEG", "RETI", "RETN",
  "LDI", "LDIR", "LDD", "LDDR", "CPI", "CPIR", "CPD", "CPDR",
  "INI", "INIR", "IND", "INDR", "OUTI", "OTIR", "OUTD", "OTDR",
  "RLD", "RRD", "IM",
  // CB-prefix shifts/rotates (not the same as 8080 rotate)
  "RLC", "RRC", "RL", "RR", "SLA", "SRA", "SRL", "SLL",
  // CB-prefix bit ops
  "BIT", "SET", "RES",
]);

function z80ToI8080Transform(mnemonic: string, ops: Operand[]): MappedInstruction | null {
  const mn = mnemonic.toUpperCase();

  // Z80-only instructions. A bare RLC is one of them: it is not RLCA, which
  // has its own line below, and no rule there takes it.
  if (Z80_ONLY.has(mn)) return null;
  // And so is anything on half of IX or IY: an 8080 has neither register.
  if (ops.some((op) => op.type === "register" && /^I[XY][HL]$/i.test(String(op.value)))) return null;

  // LD — the big one
  if (mn === "LD") {
    return mapZ80LD(ops);
  }

  // JP
  if (mn === "JP") {
    if (ops.length === 1) {
      // JP (HL) → PCHL
      const v = String(ops[0].value).toUpperCase();
      if (v === "(HL)" || ops[0].type === "indirect") {
        if (v === "(HL)") return { mnemonic: "PCHL", operands: [] };
        return null; // JP (IX) etc — Z80 only
      }
      // JP addr → JMP addr
      return { mnemonic: "JMP", operands: ops };
    }
    if (ops.length === 2) {
      // JP cc,addr
      const cc = String(ops[0].value).toUpperCase();
      const jmpMn = Z80_CC_TO_8080_JMP[cc];
      if (jmpMn) return { mnemonic: jmpMn, operands: [ops[1]] };
    }
    return null;
  }

  // JR: the 8080 has no relative jump and needs none here, since a JMP goes
  // to the same label. Not where the target is counted from the instruction
  // itself ($+3): a JMP is a byte longer, and the count would land elsewhere.
  if (mn === "JR") {
    const target = ops[ops.length - 1];
    if (!target || String(target.value).includes("$")) return null;
    if (ops.length === 1) return { mnemonic: "JMP", operands: ops };
    // JR has four conditions, of the eight a JP has.
    const cc = String(ops[0].value).toUpperCase();
    return ops.length === 2 && JR_CONDITIONS.has(cc) ? { mnemonic: Z80_CC_TO_8080_JMP[cc], operands: [target] } : null;
  }

  // CALL
  if (mn === "CALL") {
    if (ops.length === 1) return { mnemonic: "CALL", operands: ops };
    if (ops.length === 2) {
      const cc = String(ops[0].value).toUpperCase();
      const callMn = Z80_CC_TO_8080_CALL[cc];
      if (callMn) return { mnemonic: callMn, operands: [ops[1]] };
    }
    return null;
  }

  // RET
  if (mn === "RET") {
    if (ops.length === 0) return { mnemonic: "RET", operands: [] };
    if (ops.length === 1) {
      const cc = String(ops[0].value).toUpperCase();
      const retMn = Z80_CC_TO_8080_RET[cc];
      if (retMn) return { mnemonic: retMn, operands: [] };
    }
    return null;
  }

  // 8-bit ALU with 1 operand: SUB r, AND r, etc.
  if (mn in Z80_ALU1_TO_8080_REG && ops.length === 1) {
    const op = ops[0];
    // Through IX or IY: an 8080 has neither, and `AND (IX+5)` came out as `ANA (IX+5)`.
    if (op.type === "indirect" && !isThroughHl(op)) return null;
    if (op.type === "register" || op.type === "indirect") {
      return { mnemonic: Z80_ALU1_TO_8080_REG[mn], operands: [mapRegZ80(op)] };
    }
    // Immediate
    return { mnemonic: Z80_ALU1_TO_8080_IMM[mn], operands: [op] };
  }

  // 8-bit ALU with 2 operands: ADD A,r / ADC A,r / SBC A,r
  if (mn in Z80_ALU2_TO_8080_REG && ops.length === 2) {
    const first = String(ops[0].value).toUpperCase();
    if (first === "A") {
      const src = ops[1];
      if (src.type === "indirect" && !isThroughHl(src)) return null;
      if (src.type === "register" || src.type === "indirect") {
        return { mnemonic: Z80_ALU2_TO_8080_REG[mn], operands: [mapRegZ80(src)] };
      }
      // Immediate
      return { mnemonic: Z80_ALU2_TO_8080_IMM[mn], operands: [src] };
    }
    // ADD HL,rp → DAD rp
    if (first === "HL" && mn === "ADD") {
      return { mnemonic: "DAD", operands: [mapRPZ80(ops[1])] };
    }
    // ADC HL,rp / SBC HL,rp — Z80 only
    if (first === "HL") return null;
  }

  // INC / DEC
  if (mn === "INC" || mn === "DEC") {
    if (ops.length === 1) {
      const v = String(ops[0].value).toUpperCase();
      // 16-bit: INC BC → INX B
      if (v in RP_Z80_TO_8080) {
        return { mnemonic: mn === "INC" ? "INX" : "DCX", operands: [mapRPZ80(ops[0])] };
      }
      // IX/IY — Z80 only
      if (v === "IX" || v === "IY") return null;
      // Indexed (IX+d) — Z80 only
      if (ops[0].type === "indexed" || (ops[0].type === "indirect" && /I[XY]/i.test(v))) return null;
      // 8-bit: INC B → INR B
      return { mnemonic: mn === "INC" ? "INR" : "DCR", operands: [mapRegZ80(ops[0])] };
    }
    return null;
  }

  // PUSH / POP
  if (mn === "PUSH" || mn === "POP") {
    if (ops.length === 1) {
      const v = String(ops[0].value).toUpperCase();
      if (v === "IX" || v === "IY") return null; // Z80 only
      return { mnemonic: mn, operands: [mapRPZ80(ops[0])] };
    }
    return null;
  }

  // EX
  if (mn === "EX") {
    if (ops.length === 2) {
      const a = String(ops[0].value).toUpperCase();
      const b = String(ops[1].value).toUpperCase();
      if (a === "DE" && b === "HL") return { mnemonic: "XCHG", operands: [] };
      if (a === "(SP)" && b === "HL") return { mnemonic: "XTHL", operands: [] };
      // EX AF,AF' or EX (SP),IX — Z80 only
      return null;
    }
    return null;
  }

  // Rotate (no-operand forms — the 8080-compatible ones)
  if (mn === "RLCA") return { mnemonic: "RLC", operands: [] };
  if (mn === "RRCA") return { mnemonic: "RRC", operands: [] };
  if (mn === "RLA") return { mnemonic: "RAL", operands: [] };
  if (mn === "RRA") return { mnemonic: "RAR", operands: [] };

  // Misc
  if (mn === "HALT") return { mnemonic: "HLT", operands: [] };
  if (mn === "CPL") return { mnemonic: "CMA", operands: [] };
  if (mn === "SCF") return { mnemonic: "STC", operands: [] };
  if (mn === "CCF") return { mnemonic: "CMC", operands: [] };
  if (mn === "NOP") return { mnemonic: "NOP", operands: [] };
  if (mn === "DAA") return { mnemonic: "DAA", operands: [] };
  if (mn === "DI")  return { mnemonic: "DI", operands: [] };
  if (mn === "EI")  return { mnemonic: "EI", operands: [] };

  // I/O
  if (mn === "IN" && ops.length === 2) {
    const dst = String(ops[0].value).toUpperCase();
    // IN A,(n) → IN n. A port in a register, IN A,(C), is the Z80's alone:
    // it was let through with the register for a port.
    if (dst === "A" && ops[1].inner !== undefined) {
      return { mnemonic: "IN", operands: [extractIndirectValue(ops[1])] };
    }
    return null; // IN r,(C) — Z80 only
  }
  if (mn === "OUT" && ops.length === 2) {
    const src = String(ops[1].value).toUpperCase();
    // OUT (n),A → OUT n; OUT (C),A is the Z80's alone.
    if (src === "A" && ops[0].inner !== undefined) {
      return { mnemonic: "OUT", operands: [extractIndirectValue(ops[0])] };
    }
    return null; // OUT (C),r — Z80 only
  }

  // RST: Z80 RST nn → 8080 RST n (nn/8)
  if (mn === "RST" && ops.length === 1) {
    const v = typeof ops[0].value === "number" ? ops[0].value : parseInt(String(ops[0].value), 10);
    if (!isNaN(v) && v >= 0 && v <= 0x38 && v % 8 === 0) {
      return { mnemonic: "RST", operands: [immOp(v / 8)] };
    }
    return { mnemonic: "RST", operands: ops };
  }

  // Not recognized — likely Z80-only
  return null;
}

/** Handle Z80 LD instruction → 8080 equivalent */
function mapZ80LD(ops: Operand[]): MappedInstruction | null {
  if (ops.length !== 2) return null;
  const dst = String(ops[0].value).toUpperCase();
  const src = String(ops[1].value).toUpperCase();
  const dstType = ops[0].type;
  const srcType = ops[1].type;

  // LD SP,HL → SPHL
  if (dst === "SP" && src === "HL") return { mnemonic: "SPHL", operands: [] };

  // LD A,(BC) → LDAX B
  if (dst === "A" && src === "(BC)") return { mnemonic: "LDAX", operands: [regOp("B")] };
  if (dst === "A" && src === "(DE)") return { mnemonic: "LDAX", operands: [regOp("D")] };

  // LD (BC),A → STAX B
  if (dst === "(BC)" && src === "A") return { mnemonic: "STAX", operands: [regOp("B")] };
  if (dst === "(DE)" && src === "A") return { mnemonic: "STAX", operands: [regOp("D")] };

  // The four loads through an address. `inner` is what the parser found in
  // the brackets when that is an address - a number, a label, an expression -
  // and nothing when it is a register. These tested the operand's value for
  // being a number, which the text "(1234H)" never is, so none of them fired.
  const srcAddress = srcType === "indirect" ? ops[1].inner : undefined;
  const dstAddress = dstType === "indirect" ? ops[0].inner : undefined;

  // LD A,(nn) → LDA nn
  if (dst === "A" && srcAddress !== undefined) return { mnemonic: "LDA", operands: [immOp(srcAddress)] };

  // LD (nn),A → STA nn
  if (dstAddress !== undefined && src === "A") return { mnemonic: "STA", operands: [immOp(dstAddress)] };

  // LD HL,(nn) → LHLD nn
  if (dst === "HL" && srcAddress !== undefined) return { mnemonic: "LHLD", operands: [immOp(srcAddress)] };

  // LD (nn),HL → SHLD nn
  if (dstAddress !== undefined && src === "HL") return { mnemonic: "SHLD", operands: [immOp(dstAddress)] };

  // LD rp,nn → LXI rp,nn (16-bit register pair load)
  if (dst in RP_Z80_TO_8080 && isImmLike(ops[1])) {
    return { mnemonic: "LXI", operands: [mapRPZ80(ops[0]), ops[1]] };
  }

  // LD r,n → MVI r,n (8-bit register immediate load)
  if (isReg8OrHL(ops[0]) && isImmLike(ops[1])) {
    return { mnemonic: "MVI", operands: [mapRegZ80(ops[0]), ops[1]] };
  }

  // LD r,r' → MOV r,r' (register-to-register)
  if (isReg8OrHL(ops[0]) && isReg8OrHL(ops[1])) {
    return { mnemonic: "MOV", operands: [mapRegZ80(ops[0]), mapRegZ80(ops[1])] };
  }

  // LD I,A / LD R,A / LD A,I / LD A,R — Z80 only
  if (dst === "I" || dst === "R" || src === "I" || src === "R") return null;

  // LD (nn),rp (other than HL) — Z80 only (ED prefix)
  // LD rp,(nn) (other than HL) — Z80 only (ED prefix)
  // IX/IY loads — Z80 only
  return null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const REG8_SET = new Set(["A", "B", "C", "D", "E", "H", "L", "(HL)"]);

function isReg8OrHL(op: Operand): boolean {
  const v = String(op.value).toUpperCase();
  return (op.type === "register" || op.type === "indirect") && REG8_SET.has(v);
}

function isImmLike(op: Operand): boolean {
  // Labels arrive as "expression" now that registerNames is required, so the old
  // "register that is not really a register" clause is unreachable.
  return op.type === "immediate" || op.type === "address" || op.type === "expression";
}

function formatOperandValue(op: Operand): string {
  if (typeof op.value === "number") return String(op.value);
  return String(op.value);
}

/**
 * The port of `IN A,(n)` or `OUT (n),A`: what the parser found in the
 * brackets. It was read off the text with parseInt, which made port 0 of
 * `(0FEH)` and port 10 of `(10H)`.
 */
function extractIndirectValue(op: Operand): Operand {
  return op.inner !== undefined ? immOp(op.inner) : op;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export interface MapResult {
  nodes: ASTNode[];
  errors: string[];
}

/**
 * Map AST nodes from one CPU to another.
 * Currently supports i8080 ↔ z80 (and i8085 ↔ z80), and i8080 ↔ i8085.
 */
export function mapNodes(nodes: ASTNode[], fromCpu: CpuType, toCpu: CpuType): MapResult {
  const errors: string[] = [];

  // Determine direction
  const isFrom8080 = fromCpu === "i8080" || fromCpu === "i8085";
  const isTo8080 = toCpu === "i8080" || toCpu === "i8085";
  const isFromZ80 = fromCpu === "z80";
  const isToZ80 = toCpu === "z80";

  if (!(isFrom8080 && isToZ80) && !(isFromZ80 && isTo8080) && !(isFrom8080 && isTo8080)) {
    errors.push(`Cross-CPU conversion between ${fromCpu} and ${toCpu} is not supported`);
    return { nodes, errors };
  }

  // The 8080 and the 8085 are one instruction set, written one way: nothing
  // is mapped, but for the two instructions an 8080 has not. This pair was
  // called supported by the converter and "not supported" here.
  const between8080s = (node: ASTNode): NodeMapResult =>
    toCpu === "i8080" && node.type === "instruction" && /^(RIM|SIM)$/i.test(node.mnemonic ?? "") ? noEquivalent(node, node.mnemonic!.toUpperCase()) : { node };

  const mapFn = isFrom8080 && isTo8080 ? between8080s : (isFrom8080 && isToZ80) ? mapNode8080ToZ80 : mapNodeZ80To8080;
  const mappedNodes = nodes.map(node => {
    const result = mapFn(node);
    if (result.error) errors.push(result.error);
    return result.node;
  });

  return { nodes: mappedNodes, errors };
}

interface NodeMapResult {
  node: ASTNode;
  error?: string;
}

function mapNode8080ToZ80(node: ASTNode): NodeMapResult {
  if (node.type !== "instruction" || !node.mnemonic) {
    return { node };
  }

  const mn = node.mnemonic.toUpperCase();
  const transform = i8080ToZ80[mn];
  if (!transform) {
    return {
      node,
      error: `Line ${node.line}: Unknown 8080 mnemonic: ${mn}`,
    };
  }

  const result = transform(node.operands ?? []);
  if (!result) {
    return {
      node,
      error: `Line ${node.line}: Failed to convert: ${mn}`,
    };
  }

  return {
    node: {
      ...node,
      mnemonic: result.mnemonic,
      operands: result.operands,
    },
  };
}

/** An instruction the 8080 has not: left as a comment that says so, with the line's label and its own comment. */
function noEquivalent(node: ASTNode, mn: string): NodeMapResult {
  const operandStr = (node.operands ?? []).map(o => String(o.value)).join(",");
  // With the comment the line had: it went with the instruction, as its label did.
  const commentText = `; *** No 8080 equivalent: ${mn}${operandStr ? " " + operandStr : ""}${node.comment ? " " + node.comment : ""}`;
  return {
    node: {
      ...node,
      type: "comment",
      comment: commentText,
      mnemonic: undefined,
      operands: undefined,
    },
    error: `Line ${node.line}: No 8080 equivalent for ${mn}`,
  };
}

function mapNodeZ80To8080(node: ASTNode): NodeMapResult {
  if (node.type !== "instruction" || !node.mnemonic) {
    return { node };
  }

  const mn = node.mnemonic.toUpperCase();
  const result = z80ToI8080Transform(mn, node.operands ?? []);

  // Z80-only instruction — emit as comment
  if (!result) return noEquivalent(node, mn);

  return {
    node: {
      ...node,
      mnemonic: result.mnemonic,
      operands: result.operands,
    },
  };
}
