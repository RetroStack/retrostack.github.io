/**
 * Z80 Arithmetic Logic Unit (ALU)
 *
 * Implements all Z80 arithmetic, logic, shift, rotate, and bit test operations
 * with correct flag behavior including undocumented F3/F5 flags.
 * Supports 8-bit and 16-bit operations, BCD (DAA), and block instruction flags.
 */

import {
  Z80Registers,
  FLAG_C,
  FLAG_N,
  FLAG_PV,
  FLAG_F3,
  FLAG_H,
  FLAG_F5,
  FLAG_Z,
  FLAG_S,
} from "./registers";

/** Precomputed parity table: true if even number of set bits */
const PARITY_TABLE: boolean[] = new Array(256);
for (let i = 0; i < 256; i++) {
  let bits = 0;
  let v = i;
  while (v) {
    bits += v & 1;
    v >>= 1;
  }
  PARITY_TABLE[i] = (bits & 1) === 0;
}

/** Compute S, Z, F5, F3 flags from an 8-bit result */
function szf53(result: number): number {
  return (
    (result & FLAG_S) | // S = bit 7
    (result === 0 ? FLAG_Z : 0) | // Z
    (result & FLAG_F5) | // F5 = bit 5
    (result & FLAG_F3) // F3 = bit 3
  );
}

export class Z80ALU {
  private reg: Z80Registers;

  constructor(registers: Z80Registers) {
    this.reg = registers;
  }

  // ---- 8-bit arithmetic ----

  /** 8-bit add: result = a + b + carry. Sets all flags. Returns 8-bit result. */
  add8(a: number, b: number, carry: boolean = false): number {
    const c = carry ? 1 : 0;
    const sum = a + b + c;
    const result = sum & 0xff;

    this.reg.f =
      szf53(result) |
      ((a ^ result ^ b) & FLAG_H) | // half-carry
      (((~(a ^ b) & (a ^ result)) & 0x80) ? FLAG_PV : 0) | // overflow
      (sum > 0xff ? FLAG_C : 0);
    // N = 0

    return result;
  }

  /** 8-bit subtract: result = a - b - carry. Sets all flags (N=1). Returns 8-bit result. */
  sub8(a: number, b: number, carry: boolean = false): number {
    const c = carry ? 1 : 0;
    const diff = a - b - c;
    const result = diff & 0xff;

    this.reg.f =
      szf53(result) |
      ((a ^ result ^ b) & FLAG_H) | // half-carry (borrow)
      ((((a ^ b) & (a ^ result)) & 0x80) ? FLAG_PV : 0) | // overflow
      FLAG_N | // N = 1
      (diff < 0 ? FLAG_C : 0);

    return result;
  }

  /** AND A, value */
  and8(value: number): void {
    this.reg.a = this.reg.a & value;
    const r = this.reg.a;
    this.reg.f = szf53(r) | FLAG_H | (PARITY_TABLE[r] ? FLAG_PV : 0);
  }

  /** OR A, value */
  or8(value: number): void {
    this.reg.a = this.reg.a | value;
    const r = this.reg.a;
    this.reg.f = szf53(r) | (PARITY_TABLE[r] ? FLAG_PV : 0);
  }

  /** XOR A, value */
  xor8(value: number): void {
    this.reg.a = this.reg.a ^ value;
    const r = this.reg.a;
    this.reg.f = szf53(r) | (PARITY_TABLE[r] ? FLAG_PV : 0);
  }

  /** CP A, value — compare (subtract without storing). F3/F5 from operand, not result. */
  cp8(value: number): void {
    const a = this.reg.a;
    const diff = a - value;
    const result = diff & 0xff;

    this.reg.f =
      (result & FLAG_S) | // S from result
      (result === 0 ? FLAG_Z : 0) | // Z from result
      (value & FLAG_F5) | // F5 from operand
      ((a ^ result ^ value) & FLAG_H) | // H
      (value & FLAG_F3) | // F3 from operand
      ((((a ^ value) & (a ^ result)) & 0x80) ? FLAG_PV : 0) | // overflow
      FLAG_N |
      (diff < 0 ? FLAG_C : 0);
  }

  /** INC 8-bit: returns result, sets flags (C unchanged) */
  inc8(value: number): number {
    const result = (value + 1) & 0xff;
    this.reg.f =
      szf53(result) |
      (value === 0x7f ? FLAG_PV : 0) | // overflow: 7F -> 80
      ((result & 0x0f) === 0 ? FLAG_H : 0) | // half-carry
      (this.reg.f & FLAG_C); // C unchanged
    return result;
  }

  /** DEC 8-bit: returns result, sets flags (C unchanged) */
  dec8(value: number): number {
    const result = (value - 1) & 0xff;
    this.reg.f =
      szf53(result) |
      (value === 0x80 ? FLAG_PV : 0) | // overflow: 80 -> 7F
      ((value & 0x0f) === 0 ? FLAG_H : 0) | // half-borrow
      FLAG_N |
      (this.reg.f & FLAG_C); // C unchanged
    return result;
  }

  // ---- 16-bit arithmetic ----

  /** ADD HL, rp — 16-bit add. Only sets H, N=0, C. F3/F5 from high byte of result. */
  add16(a: number, b: number): number {
    const sum = a + b;
    const result = sum & 0xffff;
    const highByte = (result >> 8) & 0xff;

    this.reg.f =
      (this.reg.f & (FLAG_S | FLAG_Z | FLAG_PV)) | // S, Z, PV unchanged
      (highByte & FLAG_F5) | // F5 from high byte
      (((a ^ result ^ b) >> 8) & FLAG_H) | // half-carry from bit 11
      (highByte & FLAG_F3) | // F3 from high byte
      (sum > 0xffff ? FLAG_C : 0);
    // N = 0

    return result;
  }

  /** ADC HL, rp — 16-bit add with carry. Sets all flags. */
  adc16(a: number, b: number): number {
    const c = this.reg.f & FLAG_C ? 1 : 0;
    const sum = a + b + c;
    const result = sum & 0xffff;
    const highByte = (result >> 8) & 0xff;

    this.reg.f =
      (highByte & FLAG_S) | // S from bit 15
      (result === 0 ? FLAG_Z : 0) |
      (highByte & FLAG_F5) |
      (((a ^ result ^ b) >> 8) & FLAG_H) |
      (highByte & FLAG_F3) |
      (((~(a ^ b) & (a ^ result)) >> 8) & 0x80 ? FLAG_PV : 0) | // overflow
      (sum > 0xffff ? FLAG_C : 0);

    return result;
  }

  /** SBC HL, rp — 16-bit subtract with carry. Sets all flags. */
  sbc16(a: number, b: number): number {
    const c = this.reg.f & FLAG_C ? 1 : 0;
    const diff = a - b - c;
    const result = diff & 0xffff;
    const highByte = (result >> 8) & 0xff;

    this.reg.f =
      (highByte & FLAG_S) |
      (result === 0 ? FLAG_Z : 0) |
      (highByte & FLAG_F5) |
      (((a ^ result ^ b) >> 8) & FLAG_H) |
      (highByte & FLAG_F3) |
      ((((a ^ b) & (a ^ result)) >> 8) & 0x80 ? FLAG_PV : 0) |
      FLAG_N |
      (diff < 0 ? FLAG_C : 0);

    return result;
  }

  // ---- DAA ----

  /** Decimal Adjust Accumulator */
  daa(): void {
    let a = this.reg.a;
    let correction = 0;
    let carry = false;

    if (this.reg.f & FLAG_H || (a & 0x0f) > 9) {
      correction |= 0x06;
    }
    if (this.reg.f & FLAG_C || a > 0x99) {
      correction |= 0x60;
      carry = true;
    }

    if (this.reg.f & FLAG_N) {
      a = (a - correction) & 0xff;
      this.reg.f =
        szf53(a) |
        (PARITY_TABLE[a] ? FLAG_PV : 0) |
        FLAG_N |
        (carry ? FLAG_C : 0) |
        ((this.reg.a ^ a) & FLAG_H);
    } else {
      a = (a + correction) & 0xff;
      this.reg.f =
        szf53(a) |
        (PARITY_TABLE[a] ? FLAG_PV : 0) |
        (carry ? FLAG_C : 0) |
        ((this.reg.a ^ a) & FLAG_H);
    }

    this.reg.a = a;
  }

  // ---- Accumulator rotates (don't touch S, Z, PV) ----

  /** RLCA — rotate A left circular */
  rlca(): void {
    const a = this.reg.a;
    const bit7 = (a >> 7) & 1;
    this.reg.a = ((a << 1) | bit7) & 0xff;
    this.reg.f =
      (this.reg.f & (FLAG_S | FLAG_Z | FLAG_PV)) |
      (this.reg.a & FLAG_F5) |
      (this.reg.a & FLAG_F3) |
      bit7; // carry = old bit 7
  }

  /** RRCA — rotate A right circular */
  rrca(): void {
    const a = this.reg.a;
    const bit0 = a & 1;
    this.reg.a = ((a >> 1) | (bit0 << 7)) & 0xff;
    this.reg.f =
      (this.reg.f & (FLAG_S | FLAG_Z | FLAG_PV)) |
      (this.reg.a & FLAG_F5) |
      (this.reg.a & FLAG_F3) |
      bit0; // carry = old bit 0
  }

  /** RLA — rotate A left through carry */
  rla(): void {
    const a = this.reg.a;
    const oldCarry = this.reg.f & FLAG_C ? 1 : 0;
    const bit7 = (a >> 7) & 1;
    this.reg.a = ((a << 1) | oldCarry) & 0xff;
    this.reg.f =
      (this.reg.f & (FLAG_S | FLAG_Z | FLAG_PV)) |
      (this.reg.a & FLAG_F5) |
      (this.reg.a & FLAG_F3) |
      bit7;
  }

  /** RRA — rotate A right through carry */
  rra(): void {
    const a = this.reg.a;
    const oldCarry = this.reg.f & FLAG_C ? 1 : 0;
    const bit0 = a & 1;
    this.reg.a = ((a >> 1) | (oldCarry << 7)) & 0xff;
    this.reg.f =
      (this.reg.f & (FLAG_S | FLAG_Z | FLAG_PV)) |
      (this.reg.a & FLAG_F5) |
      (this.reg.a & FLAG_F3) |
      bit0;
  }

  // ---- CB-prefix shifts/rotates (set all flags) ----

  private cbFlags(result: number): number {
    return szf53(result) | (PARITY_TABLE[result] ? FLAG_PV : 0);
  }

  /** RLC — rotate left circular */
  rlc(v: number): number {
    const bit7 = (v >> 7) & 1;
    const result = ((v << 1) | bit7) & 0xff;
    this.reg.f = this.cbFlags(result) | bit7;
    return result;
  }

  /** RRC — rotate right circular */
  rrc(v: number): number {
    const bit0 = v & 1;
    const result = ((v >> 1) | (bit0 << 7)) & 0xff;
    this.reg.f = this.cbFlags(result) | bit0;
    return result;
  }

  /** RL — rotate left through carry */
  rl(v: number): number {
    const oldCarry = this.reg.f & FLAG_C ? 1 : 0;
    const bit7 = (v >> 7) & 1;
    const result = ((v << 1) | oldCarry) & 0xff;
    this.reg.f = this.cbFlags(result) | bit7;
    return result;
  }

  /** RR — rotate right through carry */
  rr(v: number): number {
    const oldCarry = this.reg.f & FLAG_C ? 1 : 0;
    const bit0 = v & 1;
    const result = ((v >> 1) | (oldCarry << 7)) & 0xff;
    this.reg.f = this.cbFlags(result) | bit0;
    return result;
  }

  /** SLA — shift left arithmetic (bit 0 = 0) */
  sla(v: number): number {
    const bit7 = (v >> 7) & 1;
    const result = (v << 1) & 0xff;
    this.reg.f = this.cbFlags(result) | bit7;
    return result;
  }

  /** SRA — shift right arithmetic (bit 7 preserved) */
  sra(v: number): number {
    const bit0 = v & 1;
    const result = ((v >> 1) | (v & 0x80)) & 0xff;
    this.reg.f = this.cbFlags(result) | bit0;
    return result;
  }

  /** SRL — shift right logical (bit 7 = 0) */
  srl(v: number): number {
    const bit0 = v & 1;
    const result = (v >> 1) & 0xff;
    this.reg.f = this.cbFlags(result) | bit0;
    return result;
  }

  /** SLL — undocumented: shift left, set bit 0 to 1 */
  sll(v: number): number {
    const bit7 = (v >> 7) & 1;
    const result = ((v << 1) | 1) & 0xff;
    this.reg.f = this.cbFlags(result) | bit7;
    return result;
  }

  // ---- Bit operations ----

  /**
   * BIT b, r — test bit.
   * Z set if bit is 0. S set if bit 7 tested and is 1.
   * H=1, N=0, PV=copy of Z. F3/F5 from value (the operand).
   * For indexed BIT, caller should pass the high byte of the address as `f53source`,
   * and for BIT b,(HL) the high byte of MEMPTR.
   */
  bit(b: number, value: number, f53source?: number): void {
    const tested = value & (1 << b);
    const src = f53source !== undefined ? f53source : value;
    this.reg.f =
      (tested === 0 ? FLAG_Z | FLAG_PV : 0) | // Z and PV=Z
      (b === 7 && tested ? FLAG_S : 0) | // S if bit 7 tested and set
      FLAG_H |
      (src & FLAG_F5) |
      (src & FLAG_F3) |
      (this.reg.f & FLAG_C); // C unchanged
  }

  // ---- NEG ----

  /** NEG — A = 0 - A */
  neg(): void {
    const old = this.reg.a;
    const result = (0 - old) & 0xff;
    this.reg.a = result;
    this.reg.f =
      szf53(result) |
      ((0 ^ result ^ old) & FLAG_H) |
      (old === 0x80 ? FLAG_PV : 0) |
      FLAG_N |
      (old !== 0 ? FLAG_C : 0);
  }

  // ---- BCD rotate (RLD, RRD) ----

  /** RLD — rotate left digit through A and (HL) */
  rld(memVal: number): number {
    const a = this.reg.a;
    const result = ((memVal << 4) | (a & 0x0f)) & 0xff;
    this.reg.a = (a & 0xf0) | ((memVal >> 4) & 0x0f);
    this.reg.f =
      szf53(this.reg.a) |
      (PARITY_TABLE[this.reg.a] ? FLAG_PV : 0) |
      (this.reg.f & FLAG_C);
    return result;
  }

  /** RRD — rotate right digit through A and (HL) */
  rrd(memVal: number): number {
    const a = this.reg.a;
    const result = ((a << 4) | ((memVal >> 4) & 0x0f)) & 0xff;
    this.reg.a = (a & 0xf0) | (memVal & 0x0f);
    this.reg.f =
      szf53(this.reg.a) |
      (PARITY_TABLE[this.reg.a] ? FLAG_PV : 0) |
      (this.reg.f & FLAG_C);
    return result;
  }

  // ---- Parity helper (exposed for block I/O) ----

  parity(v: number): boolean {
    return PARITY_TABLE[v & 0xff];
  }
}
