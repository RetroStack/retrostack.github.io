/**
 * Motorola 6800 Arithmetic Logic Unit (ALU)
 *
 * Implements all 6800 arithmetic, logic, shift, rotate, and test operations
 * for both accumulators. Includes BCD adjustment (DAA), complement/negate,
 * and 16-bit index register comparison (CPX).
 */

import { M6800Registers } from "./registers";

export class M6800ALU {
  constructor(private regs: M6800Registers) {}

  /**
   * ADD — 8-bit addition without carry.
   * Sets H, N, Z, V, C.
   */
  add8(a: number, b: number): number {
    const sum = a + b;
    const result = sum & 0xFF;
    this.regs.flagH = ((a & 0x0F) + (b & 0x0F)) > 0x0F;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = ((~(a ^ b) & (a ^ result)) & 0x80) !== 0;
    this.regs.flagC = sum > 0xFF;
    return result;
  }

  /**
   * ADC — 8-bit addition with carry.
   * Sets H, N, Z, V, C.
   */
  adc8(a: number, b: number): number {
    const carry = this.regs.flagC ? 1 : 0;
    const sum = a + b + carry;
    const result = sum & 0xFF;
    this.regs.flagH = ((a & 0x0F) + (b & 0x0F) + carry) > 0x0F;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = ((~(a ^ b) & (a ^ result)) & 0x80) !== 0;
    this.regs.flagC = sum > 0xFF;
    return result;
  }

  /**
   * SUB — 8-bit subtraction without borrow.
   * Sets N, Z, V, C. (H not affected)
   */
  sub8(a: number, b: number): number {
    const diff = a - b;
    const result = diff & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = (((a ^ b) & (a ^ result)) & 0x80) !== 0;
    this.regs.flagC = diff < 0;
    return result;
  }

  /**
   * SBC — 8-bit subtraction with borrow (carry).
   * Sets N, Z, V, C. (H not affected)
   */
  sbc8(a: number, b: number): number {
    const borrow = this.regs.flagC ? 1 : 0;
    const diff = a - b - borrow;
    const result = diff & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = (((a ^ b) & (a ^ result)) & 0x80) !== 0;
    this.regs.flagC = diff < 0;
    return result;
  }

  /**
   * AND — Logical AND.
   * Sets N, Z. V=0.
   */
  and8(a: number, b: number): number {
    const result = (a & b) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = false;
    return result;
  }

  /**
   * ORA — Logical OR.
   * Sets N, Z. V=0.
   */
  ora8(a: number, b: number): number {
    const result = (a | b) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = false;
    return result;
  }

  /**
   * EOR — Logical exclusive OR.
   * Sets N, Z. V=0.
   */
  eor8(a: number, b: number): number {
    const result = (a ^ b) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = false;
    return result;
  }

  /**
   * CMP — Compare (subtract without storing result).
   * Sets N, Z, V, C.
   */
  cmp8(a: number, b: number): void {
    const diff = a - b;
    const result = diff & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = (((a ^ b) & (a ^ result)) & 0x80) !== 0;
    this.regs.flagC = diff < 0;
  }

  /**
   * INC — Increment by 1.
   * Sets N, Z, V. (C not affected)
   */
  inc8(val: number): number {
    const result = (val + 1) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = val === 0x7F;
    return result;
  }

  /**
   * DEC — Decrement by 1.
   * Sets N, Z, V. (C not affected)
   */
  dec8(val: number): number {
    const result = (val - 1) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = val === 0x80;
    return result;
  }

  /**
   * COM — One's complement.
   * Sets N, Z. V=0, C=1.
   */
  com8(val: number): number {
    const result = (~val) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = false;
    this.regs.flagC = true;
    return result;
  }

  /**
   * NEG — Two's complement (negate).
   * Sets N, Z, V, C.
   */
  neg8(val: number): number {
    const result = (0 - val) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = result === 0x80;
    this.regs.flagC = result !== 0;
    return result;
  }

  /**
   * TST — Test (set flags based on value).
   * Sets N, Z. V=0, C=0.
   */
  tst8(val: number): void {
    this.regs.flagN = (val & 0x80) !== 0;
    this.regs.flagZ = (val & 0xFF) === 0;
    this.regs.flagV = false;
    this.regs.flagC = false;
  }

  /**
   * CLR — Clear (returns 0).
   * Sets Z=1, N=0, V=0, C=0.
   */
  clr(): number {
    this.regs.flagN = false;
    this.regs.flagZ = true;
    this.regs.flagV = false;
    this.regs.flagC = false;
    return 0;
  }

  /**
   * ASL — Arithmetic Shift Left.
   * Bit 7 -> C, 0 -> bit 0.
   * Sets N, Z, V, C.
   */
  asl8(val: number): number {
    this.regs.flagC = (val & 0x80) !== 0;
    const result = (val << 1) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = this.regs.flagN !== this.regs.flagC;
    return result;
  }

  /**
   * ASR — Arithmetic Shift Right.
   * Bit 0 -> C, bit 7 preserved.
   * Sets N, Z, V, C.
   */
  asr8(val: number): number {
    this.regs.flagC = (val & 0x01) !== 0;
    const result = ((val >> 1) | (val & 0x80)) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = this.regs.flagN !== this.regs.flagC;
    return result;
  }

  /**
   * LSR — Logical Shift Right.
   * Bit 0 -> C, 0 -> bit 7.
   * Sets N(=0), Z, V, C.
   */
  lsr8(val: number): number {
    this.regs.flagC = (val & 0x01) !== 0;
    const result = (val >> 1) & 0x7F;
    this.regs.flagN = false;
    this.regs.flagZ = result === 0;
    this.regs.flagV = this.regs.flagN !== this.regs.flagC;
    return result;
  }

  /**
   * ROL — Rotate Left through Carry.
   * Bit 7 -> C, old C -> bit 0.
   * Sets N, Z, V, C.
   */
  rol8(val: number): number {
    const oldCarry = this.regs.flagC ? 1 : 0;
    this.regs.flagC = (val & 0x80) !== 0;
    const result = ((val << 1) | oldCarry) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = this.regs.flagN !== this.regs.flagC;
    return result;
  }

  /**
   * ROR — Rotate Right through Carry.
   * Bit 0 -> C, old C -> bit 7.
   * Sets N, Z, V, C.
   */
  ror8(val: number): number {
    const oldCarry = this.regs.flagC ? 0x80 : 0;
    this.regs.flagC = (val & 0x01) !== 0;
    const result = ((val >> 1) | oldCarry) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = this.regs.flagN !== this.regs.flagC;
    return result;
  }

  /**
   * BIT — Bit test (AND but discard result).
   * Sets N, Z. V=0.
   */
  bit8(a: number, b: number): void {
    const result = (a & b) & 0xFF;
    this.regs.flagN = (result & 0x80) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = false;
  }

  /**
   * DAA — Decimal Adjust Accumulator A.
   * Adjusts ACCA to valid BCD after addition.
   * Uses H and C flags. Sets N, Z, C (V undefined).
   */
  daa(): void {
    let a = this.regs.a;
    let correction = 0;
    let carry = this.regs.flagC;

    if (this.regs.flagH || (a & 0x0F) > 9) {
      correction |= 0x06;
    }
    if (carry || a > 0x99 || (a > 0x93 && (a & 0x0F) > 9)) {
      correction |= 0x60;
      carry = true;
    }

    a = (a + correction) & 0xFF;
    this.regs.flagN = (a & 0x80) !== 0;
    this.regs.flagZ = a === 0;
    this.regs.flagC = carry;
    this.regs.a = a;
  }

  /**
   * CPX — Compare Index Register (16-bit).
   * Sets N, Z, V based on IX - value.
   */
  cpx(ix: number, value: number): void {
    const diff = ix - value;
    const result = diff & 0xFFFF;
    this.regs.flagN = (result & 0x8000) !== 0;
    this.regs.flagZ = result === 0;
    this.regs.flagV = (((ix ^ value) & (ix ^ result)) & 0x8000) !== 0;
  }

  /**
   * ADD16 — 16-bit addition (for INX/DEX).
   * Only sets Z flag.
   */
  add16(a: number, b: number): number {
    const result = (a + b) & 0xFFFF;
    this.regs.flagZ = result === 0;
    return result;
  }
}
