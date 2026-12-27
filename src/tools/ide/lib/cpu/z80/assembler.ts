/**
 * Z80 Assembler Opcode Table
 *
 * Maps Z80 assembly mnemonics and operand patterns to machine code bytes.
 * Implements the OpcodeTable interface used by the shared assembler framework.
 *
 * Covers all documented instructions including:
 * - DD/FD prefix (IX/IY indexed) instructions
 * - CB prefix (bit/shift/rotate) instructions
 * - ED prefix (block, 16-bit arithmetic, I/O) instructions
 * - All addressing modes and operand combinations
 *
 * And the undocumented ones the core runs and the disassembler prints: the
 * halves of IX and IY as registers, IN (C), OUT (C),0, SLL, and the DDCB
 * forms that copy their result to a register.
 */

import type { OpcodeTable, OpcodeEntry, ImmediateSpec } from "@/tools/ide/lib/core/assembler/opcodes/types";
import { imm8, imm16, rel8, opcodeEntry } from "@/tools/ide/lib/core/assembler/opcodes/helpers";

// ---------------------------------------------------------------------------
// 3-bit register encodings used throughout the Z80 instruction set
// ---------------------------------------------------------------------------
const REG8: Record<string, number> = {
  B: 0, C: 1, D: 2, E: 3, H: 4, L: 5, "(HL)": 6, A: 7,
};

/**
 * The halves of IX and IY. Behind a DD or FD prefix the codes of H and L mean
 * these instead, in the instructions that copy, load, count or do arithmetic
 * on an 8-bit register.
 */
const INDEX_HALVES: Record<string, { prefix: number; code: number }> = {
  IXH: { prefix: 0xDD, code: 4 }, IXL: { prefix: 0xDD, code: 5 },
  IYH: { prefix: 0xFD, code: 4 }, IYL: { prefix: 0xFD, code: 5 },
};

const REG16: Record<string, number> = { BC: 0, DE: 1, HL: 2, SP: 3 };
const REG16_AF: Record<string, number> = { BC: 0, DE: 1, HL: 2, AF: 3 };

const CONDITIONS: Record<string, number> = {
  NZ: 0, Z: 1, NC: 2, C: 3, PO: 4, PE: 5, P: 6, M: 7,
};

const JR_CONDITIONS: Record<string, number> = { NZ: 0, Z: 1, NC: 2, C: 3 };

const ALU_OPS: Record<string, number> = {
  ADD: 0, ADC: 1, SUB: 2, SBC: 3, AND: 4, XOR: 5, OR: 6, CP: 7,
};

const RST_VECTORS = [0x00, 0x08, 0x10, 0x18, 0x20, 0x28, 0x30, 0x38];

const CB_SHIFTS: Record<string, number> = {
  RLC: 0, RRC: 1, RL: 2, RR: 3, SLA: 4, SRA: 5, SLL: 6, SRL: 7,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// A structural subset of the canonical Operand in @/tools/ide/lib/types/assembler, kept local because
// this table is also driven directly by unit tests with hand-built operand literals.
type Operand = { type: string; value: string | number; inner?: string | number; displacement?: string | number };

function isReg8(op: Operand): boolean {
  return (op.type === "register" || op.type === "indirect") &&
    typeof op.value === "string" && op.value in REG8;
}

function isReg16(op: Operand): boolean {
  return op.type === "register" && typeof op.value === "string" && op.value in REG16;
}

/**
 * An indirect operand that denotes a plain address — `(0x1234)`, `($8004)`, `(BUF)`.
 *
 * The parser sets `inner` only when nothing inside the parentheses is a register name, so
 * `(HL)`, `(C)` and `(IX+5)` are excluded and keep their existing string-matching paths.
 * These guards used to test `typeof value === "number"`, which parseIndirect could never
 * satisfy — it always produced a formatted string — leaving LD A,(nn), LD (nn),A,
 * LD HL,(nn), LD rp,(nn), IN A,(n) and OUT (n),A unassemblable from source.
 */
function isMemPtr(op: Operand): boolean {
  return op.type === "indirect" && op.inner !== undefined;
}

/** Check if operand is an immediate/address value (number, expression, or label) */
function isImm(op: Operand): boolean {
  // The "identifier tagged as register" fallback that used to live here is gone:
  // registerNames is required on every SyntaxProfile, so labels arrive as "expression".
  return op.type === "immediate" || op.type === "address" || op.type === "expression";
}

function isIndirect(op: Operand, name: string): boolean {
  return op.type === "indirect" && typeof op.value === "string" &&
    op.value.toUpperCase() === name;
}

function isCondition(op: Operand): boolean {
  return typeof op.value === "string" && op.value in CONDITIONS;
}

function isJrCondition(op: Operand): boolean {
  return typeof op.value === "string" && op.value in JR_CONDITIONS;
}

function regVal(op: Operand): string {
  return (typeof op.value === "string" ? op.value.toUpperCase() : String(op.value));
}

/** Check if operand is IX or IY */
function isIndexReg(op: Operand): "IX" | "IY" | null {
  const v = regVal(op);
  if (v === "IX") return "IX";
  if (v === "IY") return "IY";
  return null;
}

/** DD or FD prefix for IX/IY */
function ixPrefix(reg: "IX" | "IY"): number {
  return reg === "IX" ? 0xDD : 0xFD;
}

/** An (IX+d) or (IY+d) operand. `late` when the displacement is for codegen to fill in: `disp` is 0 until then. */
interface Indexed {
  reg: "IX" | "IY";
  disp: number;
  late: boolean;
}

/** Check if operand is (IX+d) or (IY+d), return { reg, displacement } or null */
function parseIndexed(op: Operand): Indexed | null {
  if (op.type !== "indirect" || typeof op.value !== "string") return null;
  const match = op.value.toUpperCase().match(/^\(I([XY])(.*)\)$/);
  if (!match) return null;
  const reg = ("I" + match[1]) as "IX" | "IY";
  if (match[2] === "") return { reg, disp: 0, late: false };
  // The parser's reading of what is added, or - for an operand built without
  // the parser - the decimal number written there.
  const literal = match[2].match(/^\s*([+-]\s*\d+)$/);
  const disp = op.displacement ?? (literal ? parseInt(literal[1].replace(/\s/g, ""), 10) : undefined);
  if (disp === undefined) return null;
  // A number that fits goes straight into the instruction. A symbol or an
  // expression has no value yet, and a number that does not fit is codegen's
  // to refuse by name; both leave a 0 there for it.
  if (typeof disp === "number" && disp >= -128 && disp <= 127) return { reg, disp, late: false };
  return op.displacement === undefined ? null : { reg, disp: 0, late: true };
}

/**
 * An indexed instruction's entry. `bytes` has the displacement third: after
 * the prefix and the opcode (or the CB). `operandIndex` is the indexed operand.
 */
function indexedEntry(idx: Indexed, operandIndex: number, bytes: number[], cycles: number, more: ImmediateSpec[] = []): OpcodeEntry {
  const specs = idx.late ? [{ operandIndex, size: 0, displacementAt: 2 }, ...more] : more;
  return entry(bytes, cycles, specs.length > 0 ? specs : undefined);
}

/** The register code of a DDCB copy target: any 8-bit register except (HL). */
function copyRegister(op: Operand): number | null {
  if (op.type !== "register" || typeof op.value !== "string") return null;
  const code = REG8[op.value.toUpperCase()];
  return code === undefined || code === 6 ? null : code;
}

/** The half of IX or IY an operand names, if it names one. */
function indexHalf(op: Operand): { prefix: number; code: number } | undefined {
  return op.type === "register" ? INDEX_HALVES[regVal(op)] : undefined;
}

/**
 * The codes of two 8-bit registers of which one at least is half of an index
 * register, and the prefix they go behind; null where the two cannot be in
 * one instruction. Behind the prefix H and L are not themselves and (HL) is
 * (IX+d), and one prefix names one index register.
 */
function withIndexHalf(ops: Operand[]): { prefix: number; codes: number[] } | null {
  let prefix: number | null = null;
  const codes: number[] = [];
  for (const op of ops) {
    const half = indexHalf(op);
    if (half && prefix !== null && prefix !== half.prefix) return null;
    const code = half ? half.code : copyRegister(op);
    if (code === null || (!half && (code === 4 || code === 5))) return null;
    if (half) prefix = half.prefix;
    codes.push(code);
  }
  return prefix === null ? null : { prefix, codes };
}

// entry() is an alias for opcodeEntry() from shared helpers
const entry = opcodeEntry;

// ---------------------------------------------------------------------------
// Z80OpcodeTable
// ---------------------------------------------------------------------------

/**
 * Every mnemonic `lookup` has a branch for: those it names itself, and the
 * keys of the two tables it reads. A test holds this to the names in the
 * source, so one added to `lookup` and not here is caught.
 */
const MNEMONICS: ReadonlySet<string> = new Set([
  ..."ADC ADD BIT CALL CCF CPD CPDR CPI CPIR CPL DAA DEC DI DJNZ EI EX EXX HALT IM IN INC IND INDR INI INIR JP JR LD LDD LDDR LDI LDIR".split(" "),
  ..."NEG NOP OTDR OTIR OUT OUTD OUTI POP PUSH RES RET RETI RETN RLA RLCA RLD RRA RRCA RRD RST SBC SCF SET".split(" "),
  ...Object.keys(ALU_OPS),
  ...Object.keys(CB_SHIFTS),
]);

export class Z80OpcodeTable implements OpcodeTable {
  knowsMnemonic(mnemonic: string): boolean {
    return MNEMONICS.has(mnemonic.toUpperCase());
  }

  lookup(mnemonic: string, operands: Operand[]): OpcodeEntry | null {
    const m = mnemonic.toUpperCase();
    const ops = operands;
    const n = ops.length;

    // --- No-operand instructions ---
    if (n === 0) {
      switch (m) {
        case "NOP":   return entry([0x00], 4);
        case "RLCA":  return entry([0x07], 4);
        case "RRCA":  return entry([0x0F], 4);
        case "RLA":   return entry([0x17], 4);
        case "RRA":   return entry([0x1F], 4);
        case "DAA":   return entry([0x27], 4);
        case "CPL":   return entry([0x2F], 4);
        case "SCF":   return entry([0x37], 4);
        case "CCF":   return entry([0x3F], 4);
        case "HALT":  return entry([0x76], 4);
        case "DI":    return entry([0xF3], 4);
        case "EI":    return entry([0xFB], 4);
        case "EXX":   return entry([0xD9], 4);
        case "RET":   return entry([0xC9], 10);
        case "RETI":  return entry([0xED, 0x4D], 14);
        case "RETN":  return entry([0xED, 0x45], 14);
        case "NEG":   return entry([0xED, 0x44], 8);
        case "RLD":   return entry([0xED, 0x6F], 18);
        case "RRD":   return entry([0xED, 0x67], 18);
        // Block instructions
        case "LDI":   return entry([0xED, 0xA0], 16);
        case "LDIR":  return entry([0xED, 0xB0], 16, undefined, 21);
        case "LDD":   return entry([0xED, 0xA8], 16);
        case "LDDR":  return entry([0xED, 0xB8], 16, undefined, 21);
        case "CPI":   return entry([0xED, 0xA1], 16);
        case "CPIR":  return entry([0xED, 0xB1], 16, undefined, 21);
        case "CPD":   return entry([0xED, 0xA9], 16);
        case "CPDR":  return entry([0xED, 0xB9], 16, undefined, 21);
        // I/O block
        case "INI":   return entry([0xED, 0xA2], 16);
        case "INIR":  return entry([0xED, 0xB2], 16, undefined, 21);
        case "IND":   return entry([0xED, 0xAA], 16);
        case "INDR":  return entry([0xED, 0xBA], 16, undefined, 21);
        case "OUTI":  return entry([0xED, 0xA3], 16);
        case "OTIR":  return entry([0xED, 0xB3], 16, undefined, 21);
        case "OUTD":  return entry([0xED, 0xAB], 16);
        case "OTDR":  return entry([0xED, 0xBB], 16, undefined, 21);
      }
    }

    // --- The halves of IX and IY: an instruction that names one is theirs or is none ---
    if (ops.some((op) => indexHalf(op))) return this.lookupIndexHalves(m, ops);

    // --- IX/IY indexed instructions (checked before LD/ALU for precedence) ---
    {
      const ixResult = this.lookupIndexed(m, ops);
      if (ixResult) return ixResult;
    }

    // --- LD ---
    if (m === "LD") return this.lookupLD(ops);

    // --- 16-bit arithmetic (must come before 8-bit ALU) ---
    if (m === "ADD" && n === 2 && regVal(ops[0]) === "HL" && isReg16(ops[1])) {
      const rp = REG16[regVal(ops[1])];
      return entry([0x09 | (rp << 4)], 11);
    }
    if (m === "ADC" && n === 2 && regVal(ops[0]) === "HL" && isReg16(ops[1])) {
      const rp = REG16[regVal(ops[1])];
      return entry([0xED, 0x4A | (rp << 4)], 15);
    }
    if (m === "SBC" && n === 2 && regVal(ops[0]) === "HL" && isReg16(ops[1])) {
      const rp = REG16[regVal(ops[1])];
      return entry([0xED, 0x42 | (rp << 4)], 15);
    }

    // --- 8-bit ALU: ADD, ADC, SUB, SBC, AND, XOR, OR, CP ---
    if (m in ALU_OPS) return this.lookupALU(m, ops);

    // --- INC / DEC ---
    if (m === "INC" || m === "DEC") return this.lookupIncDec(m, ops);

    // --- PUSH / POP ---
    if (m === "PUSH" && n === 1) {
      const v = regVal(ops[0]);
      if (v in REG16_AF) return entry([0xC5 | (REG16_AF[v] << 4)], 11);
    }
    if (m === "POP" && n === 1) {
      const v = regVal(ops[0]);
      if (v in REG16_AF) return entry([0xC1 | (REG16_AF[v] << 4)], 10);
    }

    // --- EX ---
    if (m === "EX") return this.lookupEX(ops);

    // --- JP ---
    if (m === "JP") {
      if (n === 1) {
        // JP (HL)
        if (isIndirect(ops[0], "(HL)")) return entry([0xE9], 4);
        // JP nn
        if (isImm(ops[0])) return entry([0xC3], 10, imm16(0));
      }
      if (n === 2 && isCondition(ops[0]) && isImm(ops[1])) {
        const cc = CONDITIONS[regVal(ops[0])];
        return entry([0xC2 | (cc << 3)], 10, imm16(1));
      }
    }

    // --- JR ---
    if (m === "JR") {
      if (n === 1 && isImm(ops[0])) return entry([0x18], 12, rel8(0));
      if (n === 2 && isJrCondition(ops[0]) && isImm(ops[1])) {
        const cc = JR_CONDITIONS[regVal(ops[0])];
        return entry([0x20 | (cc << 3)], 7, rel8(1), 12);
      }
    }

    // --- DJNZ ---
    if (m === "DJNZ" && n === 1 && isImm(ops[0])) {
      return entry([0x10], 8, rel8(0), 13);
    }

    // --- CALL ---
    if (m === "CALL") {
      if (n === 1 && isImm(ops[0])) return entry([0xCD], 17, imm16(0));
      if (n === 2 && isCondition(ops[0]) && isImm(ops[1])) {
        const cc = CONDITIONS[regVal(ops[0])];
        return entry([0xC4 | (cc << 3)], 10, imm16(1), 17);
      }
    }

    // --- RET cc ---
    if (m === "RET" && n === 1 && isCondition(ops[0])) {
      const cc = CONDITIONS[regVal(ops[0])];
      return entry([0xC0 | (cc << 3)], 5, undefined, 11);
    }

    // --- RST ---
    if (m === "RST" && n === 1 && isImm(ops[0])) {
      // A symbolic vector cannot be resolved here — lookup has no symbol table — and
      // substituting 0 (as this used to) silently assembles RST 0. Returning null
      // reports "invalid operands" instead.
      if (typeof ops[0].value !== "number") return null;
      const idx = RST_VECTORS.indexOf(ops[0].value);
      if (idx >= 0) return entry([0xC7 | (idx << 3)], 11);
    }

    // --- CB rotation/shift group ---
    if (m in CB_SHIFTS) {
      if (n === 1 && isReg8(ops[0])) {
        const shift = CB_SHIFTS[m];
        const r = REG8[regVal(ops[0])];
        const cycles = regVal(ops[0]) === "(HL)" ? 15 : 8;
        return entry([0xCB, (shift << 3) | r], cycles);
      }
    }

    // --- BIT / SET / RES ---
    if (m === "BIT" || m === "SET" || m === "RES") {
      if (n === 2 && isImm(ops[0]) && isReg8(ops[1])) {
        // The bit number is baked into the opcode; a symbol would have silently become 0.
        if (typeof ops[0].value !== "number") return null;
        const bit = ops[0].value;
        if (bit < 0 || bit > 7) return null;
        const r = REG8[regVal(ops[1])];
        let base: number;
        if (m === "BIT") base = 0x40;
        else if (m === "RES") base = 0x80;
        else base = 0xC0; // SET
        const cycles = regVal(ops[1]) === "(HL)"
          ? (m === "BIT" ? 12 : 15)
          : 8;
        return entry([0xCB, base | (bit << 3) | r], cycles);
      }
    }

    // --- I/O ---
    if (m === "IN") return this.lookupIN(ops);
    if (m === "OUT") return this.lookupOUT(ops);

    // --- IM ---
    if (m === "IM" && n === 1 && isImm(ops[0])) {
      if (typeof ops[0].value !== "number") return null;
      const mode = ops[0].value;
      if (mode === 0) return entry([0xED, 0x46], 8);
      if (mode === 1) return entry([0xED, 0x56], 8);
      if (mode === 2) return entry([0xED, 0x5E], 8);
    }

    return null;
  }

  // =========================================================================
  // LD
  // =========================================================================
  private lookupLD(ops: Operand[]): OpcodeEntry | null {
    if (ops.length !== 2) return null;
    const [dst, src] = ops;
    const dv = regVal(dst);
    const sv = regVal(src);

    // LD r, r'   (not (HL),(HL) which is HALT)
    if (isReg8(dst) && isReg8(src)) {
      if (dv === "(HL)" && sv === "(HL)") return null; // HALT, not LD
      const d = REG8[dv];
      const s = REG8[sv];
      const cycles = (dv === "(HL)" || sv === "(HL)") ? 7 : 4;
      return entry([0x40 | (d << 3) | s], cycles);
    }

    // LD r, n
    if (isReg8(dst) && isImm(src)) {
      const d = REG8[dv];
      const cycles = dv === "(HL)" ? 10 : 7;
      return entry([0x06 | (d << 3)], cycles, imm8(1));
    }

    // LD A,(BC)
    if (dv === "A" && isIndirect(src, "(BC)")) return entry([0x0A], 7);
    // LD A,(DE)
    if (dv === "A" && isIndirect(src, "(DE)")) return entry([0x1A], 7);
    // LD (BC),A
    if (isIndirect(dst, "(BC)") && sv === "A") return entry([0x02], 7);
    // LD (DE),A
    if (isIndirect(dst, "(DE)") && sv === "A") return entry([0x12], 7);

    // LD A,(nn) and LD (nn),A via address-indirect pattern
    if (dv === "A" && isMemPtr(src)) {
      return entry([0x3A], 13, imm16(1));
    }
    if (isMemPtr(dst) && sv === "A") {
      return entry([0x32], 13, imm16(0));
    }

    // LD rp, nn
    if (isReg16(dst) && isImm(src)) {
      const rp = REG16[dv];
      return entry([0x01 | (rp << 4)], 10, imm16(1));
    }

    // LD SP,HL
    if (dv === "SP" && sv === "HL") return entry([0xF9], 6);

    // LD HL,(nn)
    if (dv === "HL" && isMemPtr(src)) {
      return entry([0x2A], 16, imm16(1));
    }
    // LD (nn),HL
    if (isMemPtr(dst) && sv === "HL") {
      return entry([0x22], 16, imm16(0));
    }

    // LD rp,(nn)  [ED prefix] — for BC, DE, SP
    if (isReg16(dst) && dv !== "HL" && isMemPtr(src)) {
      const rp = REG16[dv];
      return entry([0xED, 0x4B | (rp << 4)], 20, imm16(1));
    }
    // LD (nn),rp  [ED prefix] — for BC, DE, SP
    if (isMemPtr(dst) && isReg16(src) && sv !== "HL") {
      const rp = REG16[sv];
      return entry([0xED, 0x43 | (rp << 4)], 20, imm16(0));
    }

    // LD A,I / LD A,R
    if (dv === "A" && sv === "I") return entry([0xED, 0x57], 9);
    if (dv === "A" && sv === "R") return entry([0xED, 0x5F], 9);
    // LD I,A / LD R,A
    if (dv === "I" && sv === "A") return entry([0xED, 0x47], 9);
    if (dv === "R" && sv === "A") return entry([0xED, 0x4F], 9);

    return null;
  }

  // =========================================================================
  // 8-bit ALU: ADD A,r / ADC A,r / SUB r / SBC A,r / AND r / etc.
  // =========================================================================
  private lookupALU(m: string, ops: Operand[]): OpcodeEntry | null {
    const aluIdx = ALU_OPS[m];
    if (aluIdx === undefined) return null;

    // Normalise: SUB r / AND r / XOR r / OR r / CP r  have 1 operand
    //            ADD A,r / ADC A,r / SBC A,r          have 2 operands (first is A)
    let src: Operand;
    if (ops.length === 2) {
      // ADD A,r  / ADC A,r  / SBC A,r
      if (regVal(ops[0]) !== "A") {
        // ADD HL,rp handled elsewhere; other 16-bit handled elsewhere
        return null;
      }
      src = ops[1];
    } else if (ops.length === 1) {
      src = ops[0];
    } else {
      return null;
    }

    // ALU r
    if (isReg8(src)) {
      const r = REG8[regVal(src)];
      const cycles = regVal(src) === "(HL)" ? 7 : 4;
      return entry([0x80 | (aluIdx << 3) | r], cycles);
    }

    // ALU n
    if (isImm(src)) {
      return entry([0xC6 | (aluIdx << 3)], 7, imm8(ops.length === 2 ? 1 : 0));
    }

    return null;
  }

  // =========================================================================
  // INC / DEC
  // =========================================================================
  private lookupIncDec(m: string, ops: Operand[]): OpcodeEntry | null {
    if (ops.length !== 1) return null;
    const op = ops[0];
    const v = regVal(op);
    const isInc = m === "INC";

    // INC/DEC r (8-bit)
    if (isReg8(op)) {
      const r = REG8[v];
      const base = isInc ? 0x04 : 0x05;
      const cycles = v === "(HL)" ? 11 : 4;
      return entry([base | (r << 3)], cycles);
    }

    // INC/DEC rp (16-bit)
    if (isReg16(op)) {
      const rp = REG16[v];
      const base = isInc ? 0x03 : 0x0B;
      return entry([base | (rp << 4)], 6);
    }

    return null;
  }

  // =========================================================================
  // EX
  // =========================================================================
  private lookupEX(ops: Operand[]): OpcodeEntry | null {
    if (ops.length !== 2) return null;
    const a = regVal(ops[0]);
    const b = regVal(ops[1]);

    if (a === "DE" && b === "HL") return entry([0xEB], 4);
    if (a === "AF" && b === "AF'") return entry([0x08], 4);
    if (a === "(SP)" && b === "HL") return entry([0xE3], 19);

    return null;
  }

  // =========================================================================
  // IN
  // =========================================================================
  private lookupIN(ops: Operand[]): OpcodeEntry | null {
    // IN (C), also written IN F,(C): the port is read for its flags and the byte kept nowhere. Undocumented.
    if (ops.length === 1 && isIndirect(ops[0], "(C)")) return entry([0xED, 0x70], 12);
    if (ops.length !== 2) return null;
    if (regVal(ops[0]) === "F" && isIndirect(ops[1], "(C)")) return entry([0xED, 0x70], 12);

    // IN A,(n)
    if (regVal(ops[0]) === "A" && isMemPtr(ops[1])) {
      return entry([0xDB], 11, imm8(1));
    }

    // IN r,(C)
    if (isReg8(ops[0]) && isIndirect(ops[1], "(C)")) {
      const r = REG8[regVal(ops[0])];
      return entry([0xED, 0x40 | (r << 3)], 12);
    }

    return null;
  }

  // =========================================================================
  // OUT
  // =========================================================================
  private lookupOUT(ops: Operand[]): OpcodeEntry | null {
    if (ops.length !== 2) return null;

    // OUT (n),A
    if (isMemPtr(ops[0]) && regVal(ops[1]) === "A") {
      return entry([0xD3], 11, imm8(0));
    }

    // OUT (C),r
    if (isIndirect(ops[0], "(C)") && isReg8(ops[1])) {
      const r = REG8[regVal(ops[1])];
      return entry([0xED, 0x41 | (r << 3)], 12);
    }

    // OUT (C),0: a zero and no other number, the code being (HL)'s, which has no meaning here. Undocumented.
    if (isIndirect(ops[0], "(C)") && isImm(ops[1]) && ops[1].value === 0) return entry([0xED, 0x71], 12);

    return null;
  }

  // =========================================================================
  // The halves of IX and IY as 8-bit registers (undocumented)
  // =========================================================================
  private lookupIndexHalves(m: string, ops: Operand[]): OpcodeEntry | null {
    // Each is the plain instruction on H or L, behind the prefix, and four states longer for it.
    if (m === "LD" && ops.length === 2) {
      const half = indexHalf(ops[0]);
      // LD IXH,n
      if (half && isImm(ops[1])) return entry([half.prefix, 0x06 | (half.code << 3)], 11, imm8(1));
      // LD r,r'
      const pair = withIndexHalf(ops);
      return pair && entry([pair.prefix, 0x40 | (pair.codes[0] << 3) | pair.codes[1]], 8);
    }

    // INC IXH / DEC IXH
    if ((m === "INC" || m === "DEC") && ops.length === 1) {
      const half = indexHalf(ops[0])!;
      return entry([half.prefix, (m === "INC" ? 0x04 : 0x05) | (half.code << 3)], 8);
    }

    // ADD A,IXH / SUB IXH and the rest of the eight, with A written or not
    if (m in ALU_OPS) {
      const written = ops.length === 2 && regVal(ops[0]) === "A" ? ops[1] : ops.length === 1 ? ops[0] : undefined;
      const half = written && indexHalf(written);
      return half ? entry([half.prefix, 0x80 | (ALU_OPS[m] << 3) | half.code], 8) : null;
    }

    return null;
  }

  // =========================================================================
  // IX/IY indexed instructions
  // =========================================================================
  private lookupIndexed(m: string, ops: Operand[]): OpcodeEntry | null {
    const n = ops.length;

    // LD IX,nn / LD IY,nn
    if (m === "LD" && n === 2) {
      const ix = isIndexReg(ops[0]);
      if (ix && isImm(ops[1])) {
        return entry([ixPrefix(ix), 0x21], 14, imm16(1));
      }
      // LD SP,IX / LD SP,IY
      if (regVal(ops[0]) === "SP" && isIndexReg(ops[1])) {
        return entry([ixPrefix(isIndexReg(ops[1])!), 0xF9], 10);
      }
      // LD (nn),IX / LD (nn),IY
      if (isMemPtr(ops[0]) && isIndexReg(ops[1])) {
        return entry([ixPrefix(isIndexReg(ops[1])!), 0x22], 20, imm16(0));
      }
      // LD IX,(nn) / LD IY,(nn)
      const ixLoad = isIndexReg(ops[0]);
      if (ixLoad && isMemPtr(ops[1])) {
        return entry([ixPrefix(ixLoad), 0x2A], 20, imm16(1));
      }
      // LD r,(IX+d)
      if (isReg8(ops[0]) && regVal(ops[0]) !== "(HL)") {
        const idx = parseIndexed(ops[1]);
        if (idx) {
          const r = REG8[regVal(ops[0])];
          return indexedEntry(idx, 1, [ixPrefix(idx.reg), 0x46 | (r << 3), idx.disp & 0xFF], 19);
        }
      }
      // LD (IX+d),r
      if (n === 2) {
        const idx = parseIndexed(ops[0]);
        if (idx && isReg8(ops[1]) && regVal(ops[1]) !== "(HL)") {
          const r = REG8[regVal(ops[1])];
          return indexedEntry(idx, 0, [ixPrefix(idx.reg), 0x70 | r, idx.disp & 0xFF], 19);
        }
        // LD (IX+d),n
        if (idx && isImm(ops[1])) {
          return indexedEntry(idx, 0, [ixPrefix(idx.reg), 0x36, idx.disp & 0xFF], 19, imm8(1));
        }
      }
    }

    // PUSH IX / PUSH IY
    if (m === "PUSH" && n === 1) {
      const ix = isIndexReg(ops[0]);
      if (ix) return entry([ixPrefix(ix), 0xE5], 15);
    }

    // POP IX / POP IY
    if (m === "POP" && n === 1) {
      const ix = isIndexReg(ops[0]);
      if (ix) return entry([ixPrefix(ix), 0xE1], 14);
    }

    // INC IX / INC IY / DEC IX / DEC IY
    if ((m === "INC" || m === "DEC") && n === 1) {
      const ix = isIndexReg(ops[0]);
      if (ix) return entry([ixPrefix(ix), m === "INC" ? 0x23 : 0x2B], 10);
      // INC (IX+d) / DEC (IX+d)
      const idx = parseIndexed(ops[0]);
      if (idx) return indexedEntry(idx, 0, [ixPrefix(idx.reg), m === "INC" ? 0x34 : 0x35, idx.disp & 0xFF], 23);
    }

    // ADD IX,rp / ADD IY,rp
    if (m === "ADD" && n === 2) {
      const ix = isIndexReg(ops[0]);
      if (ix) {
        const v = regVal(ops[1]);
        const rpMap: Record<string, number> = { BC: 0, DE: 1, [ix]: 2, SP: 3 };
        if (v in rpMap) return entry([ixPrefix(ix), 0x09 | (rpMap[v] << 4)], 15);
      }
    }

    // JP (IX) / JP (IY)
    if (m === "JP" && n === 1) {
      if (isIndirect(ops[0], "(IX)")) return entry([0xDD, 0xE9], 8);
      if (isIndirect(ops[0], "(IY)")) return entry([0xFD, 0xE9], 8);
    }

    // EX (SP),IX / EX (SP),IY
    if (m === "EX" && n === 2 && isIndirect(ops[0], "(SP)")) {
      const ix = isIndexReg(ops[1]);
      if (ix) return entry([ixPrefix(ix), 0xE3], 23);
    }

    // 8-bit ALU with (IX+d): ADD A,(IX+d), SUB (IX+d), etc.
    if (m in ALU_OPS) {
      const aluCode = ALU_OPS[m];
      if (n === 2 && regVal(ops[0]) === "A") {
        const idx = parseIndexed(ops[1]);
        if (idx) return indexedEntry(idx, 1, [ixPrefix(idx.reg), 0x86 | (aluCode << 3), idx.disp & 0xFF], 19);
      }
      if (n === 1) {
        const idx = parseIndexed(ops[0]);
        if (idx) return indexedEntry(idx, 0, [ixPrefix(idx.reg), 0x86 | (aluCode << 3), idx.disp & 0xFF], 19);
      }
    }

    // BIT/SET/RES b,(IX+d) — plus the undocumented SET/RES b,(IX+d),r copy forms, where
    // the low three bits of the opcode name a register that also receives the result.
    if ((m === "BIT" || m === "SET" || m === "RES") && (n === 2 || (n === 3 && m !== "BIT"))) {
      if (isImm(ops[0])) {
        const idx = parseIndexed(ops[1]);
        if (idx) {
          if (typeof ops[0].value !== "number") return null;
          const bit = ops[0].value;
          // A byte has bits 0 to 7, as the plain form asks. Any other went
          // into the opcode as it was: SET 8,(IX+0) assembled as SET 0.
          if (!Number.isInteger(bit) || bit < 0 || bit > 7) return null;
          const target = n === 3 ? copyRegister(ops[2]) : 6;
          if (target === null) return null;
          // Group bits only; the register field (6 = memory form, else the copy target)
          // is ORed in below.
          let base = 0;
          if (m === "BIT") base = 0x40;
          else if (m === "RES") base = 0x80;
          else base = 0xC0;
          return indexedEntry(idx, 1, [ixPrefix(idx.reg), 0xCB, idx.disp & 0xFF, base | (bit << 3) | target], m === "BIT" ? 20 : 23);
        }
      }
    }

    // CB-prefix shifts on (IX+d): RLC (IX+d), etc. — and the undocumented RLC (IX+d),r.
    if (m in CB_SHIFTS && (n === 1 || n === 2)) {
      const idx = parseIndexed(ops[0]);
      if (idx) {
        const shift = CB_SHIFTS[m];
        const target = n === 2 ? copyRegister(ops[1]) : 6;
        if (target === null) return null;
        return indexedEntry(idx, 0, [ixPrefix(idx.reg), 0xCB, idx.disp & 0xFF, target | (shift << 3)], 23);
      }
    }

    return null;
  }
}
