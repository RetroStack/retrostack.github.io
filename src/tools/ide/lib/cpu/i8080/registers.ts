/**
 * Intel 8080 / 8085 Register File (shared)
 *
 * Defines the register set shared by 8080 and 8085 processors: accumulator (A),
 * flags (S, Z, AC, P, CY), general-purpose registers (B, C, D, E, H, L),
 * stack pointer (SP), and program counter (PC).
 *
 * Includes 16-bit pair accessors (BC, DE, HL, PSW), precomputed parity table,
 * and flag byte sanitization enforcing the fixed 8080 bit pattern.
 */

export const FLAG_CY = 0x01;
export const FLAG_ONE = 0x02; // always 1
export const FLAG_P = 0x04;
export const FLAG_AC = 0x10;
export const FLAG_Z = 0x40;
export const FLAG_S = 0x80;

/** Mask of settable flag bits: S, Z, AC, P, CY */
export const FLAGS_MASK = FLAG_S | FLAG_Z | FLAG_AC | FLAG_P | FLAG_CY;

/** Bits that are always set in the flags register */
export const FLAGS_ALWAYS_SET = FLAG_ONE; // bit 1
/** Bits that are always clear in the flags register */
export const FLAGS_ALWAYS_CLEAR = 0x28; // bits 5 and 3

/** Precomputed parity table: true if even parity (even number of 1-bits) */
const PARITY_TABLE = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  let bits = i;
  bits ^= bits >> 4;
  bits ^= bits >> 2;
  bits ^= bits >> 1;
  PARITY_TABLE[i] = (bits & 1) === 0 ? 1 : 0;
}

/** Returns true if the byte has even parity */
export function parity(value: number): boolean {
  return PARITY_TABLE[value & 0xff] === 1;
}

export class I8080Registers {
  // Main registers
  a: number = 0;
  f: number = FLAG_ONE; // flags byte — bit 1 always 1
  b: number = 0;
  c: number = 0;
  d: number = 0;
  e: number = 0;
  h: number = 0;
  l: number = 0;

  // Special registers
  sp: number = 0;
  pc: number = 0;

  // Interrupt flip-flop
  inte: boolean = false;

  // --- 16-bit pair accessors ---

  get af(): number {
    return (this.a << 8) | this.f;
  }
  set af(v: number) {
    this.a = (v >> 8) & 0xff;
    // Enforce always-set / always-clear bits
    this.f = (v & FLAGS_MASK) | FLAGS_ALWAYS_SET;
  }

  /** PSW is synonym for AF (A + Flags) */
  get psw(): number {
    return this.af;
  }
  set psw(v: number) {
    this.af = v;
  }

  get bc(): number {
    return (this.b << 8) | this.c;
  }
  set bc(v: number) {
    this.b = (v >> 8) & 0xff;
    this.c = v & 0xff;
  }

  get de(): number {
    return (this.d << 8) | this.e;
  }
  set de(v: number) {
    this.d = (v >> 8) & 0xff;
    this.e = v & 0xff;
  }

  get hl(): number {
    return (this.h << 8) | this.l;
  }
  set hl(v: number) {
    this.h = (v >> 8) & 0xff;
    this.l = v & 0xff;
  }

  // --- Flag bit accessors ---

  get flagS(): boolean {
    return (this.f & FLAG_S) !== 0;
  }
  set flagS(v: boolean) {
    if (v) this.f |= FLAG_S;
    else this.f &= ~FLAG_S;
  }

  get flagZ(): boolean {
    return (this.f & FLAG_Z) !== 0;
  }
  set flagZ(v: boolean) {
    if (v) this.f |= FLAG_Z;
    else this.f &= ~FLAG_Z;
  }

  get flagAC(): boolean {
    return (this.f & FLAG_AC) !== 0;
  }
  set flagAC(v: boolean) {
    if (v) this.f |= FLAG_AC;
    else this.f &= ~FLAG_AC;
  }

  get flagP(): boolean {
    return (this.f & FLAG_P) !== 0;
  }
  set flagP(v: boolean) {
    if (v) this.f |= FLAG_P;
    else this.f &= ~FLAG_P;
  }

  get flagCY(): boolean {
    return (this.f & FLAG_CY) !== 0;
  }
  set flagCY(v: boolean) {
    if (v) this.f |= FLAG_CY;
    else this.f &= ~FLAG_CY;
  }

  /**
   * Set S, Z, P flags from an 8-bit result.
   * Does NOT touch AC or CY.
   */
  setSZP(value: number): void {
    const v = value & 0xff;
    this.flagS = (v & 0x80) !== 0;
    this.flagZ = v === 0;
    this.flagP = parity(v);
  }

  /** Sanitize flag register to enforce fixed bits */
  sanitizeFlags(): void {
    this.f = (this.f & FLAGS_MASK) | FLAGS_ALWAYS_SET;
  }

  /** Reset to power-on state */
  reset(): void {
    this.a = 0;
    this.f = FLAG_ONE;
    this.b = 0;
    this.c = 0;
    this.d = 0;
    this.e = 0;
    this.h = 0;
    this.l = 0;
    this.sp = 0;
    this.pc = 0;
    this.inte = false;
  }
}
