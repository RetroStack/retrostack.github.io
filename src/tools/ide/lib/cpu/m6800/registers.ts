/**
 * Motorola 6800 Register File
 *
 * Defines the 6800 register set with its unique dual-accumulator architecture:
 * ACCA (A) and ACCB (B), 16-bit index register (IX), stack pointer (SP),
 * program counter (PC), and Condition Code Register (CCR) with flags H,I,N,Z,V,C.
 *
 * The dual-accumulator design is the 6800's distinguishing feature — most operations
 * can target either accumulator, doubling the available register workspace.
 */

export const FLAG_C = 0x01;
export const FLAG_V = 0x02;
export const FLAG_Z = 0x04;
export const FLAG_N = 0x08;
export const FLAG_I = 0x10;
export const FLAG_H = 0x20;
/** Bits 6 and 7 are always 1 on the 6800 */
export const FLAG_ALWAYS = 0xC0;

export class M6800Registers {
  /** Accumulator A */
  a: number = 0;
  /** Accumulator B */
  b: number = 0;
  /** Index register (16-bit) */
  ix: number = 0;
  /** Stack pointer (16-bit) */
  sp: number = 0;
  /** Program counter (16-bit) */
  pc: number = 0;
  /** Condition Code Register */
  ccr: number = FLAG_ALWAYS | FLAG_I;

  // --- Flag accessors ---

  get flagC(): boolean {
    return (this.ccr & FLAG_C) !== 0;
  }
  set flagC(v: boolean) {
    if (v) this.ccr |= FLAG_C;
    else this.ccr &= ~FLAG_C;
  }

  get flagV(): boolean {
    return (this.ccr & FLAG_V) !== 0;
  }
  set flagV(v: boolean) {
    if (v) this.ccr |= FLAG_V;
    else this.ccr &= ~FLAG_V;
  }

  get flagZ(): boolean {
    return (this.ccr & FLAG_Z) !== 0;
  }
  set flagZ(v: boolean) {
    if (v) this.ccr |= FLAG_Z;
    else this.ccr &= ~FLAG_Z;
  }

  get flagN(): boolean {
    return (this.ccr & FLAG_N) !== 0;
  }
  set flagN(v: boolean) {
    if (v) this.ccr |= FLAG_N;
    else this.ccr &= ~FLAG_N;
  }

  get flagI(): boolean {
    return (this.ccr & FLAG_I) !== 0;
  }
  set flagI(v: boolean) {
    if (v) this.ccr |= FLAG_I;
    else this.ccr &= ~FLAG_I;
  }

  get flagH(): boolean {
    return (this.ccr & FLAG_H) !== 0;
  }
  set flagH(v: boolean) {
    if (v) this.ccr |= FLAG_H;
    else this.ccr &= ~FLAG_H;
  }

  /** Set N and Z flags based on an 8-bit value */
  setNZ(value: number): void {
    this.flagN = (value & 0x80) !== 0;
    this.flagZ = (value & 0xFF) === 0;
  }

  /** Ensure bits 6-7 are always set */
  normalizeCCR(): void {
    this.ccr = (this.ccr | FLAG_ALWAYS) & 0xFF;
  }

  /** Reset to power-on state */
  reset(): void {
    this.a = 0;
    this.b = 0;
    this.ix = 0;
    this.sp = 0;
    this.pc = 0;
    this.ccr = FLAG_ALWAYS | FLAG_I;
  }
}
