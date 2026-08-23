/**
 * MOS 6502 / 6510 Register File
 *
 * Defines the 6502 register set: accumulator (A), index registers (X, Y),
 * stack pointer (SP, 8-bit, stack at page 1), program counter (PC, 16-bit),
 * and processor status (P) with flags N, V, B, D, I, Z, C.
 *
 * Includes pushP/pullP methods for correct B-flag handling during interrupts
 * and stack operations.
 */

export const FLAG_C = 0x01;
export const FLAG_Z = 0x02;
export const FLAG_I = 0x04;
export const FLAG_D = 0x08;
export const FLAG_B = 0x10;
export const FLAG_U = 0x20; // Unused — always set
export const FLAG_V = 0x40;
export const FLAG_N = 0x80;

export class M6502Registers {
  a: number = 0;
  x: number = 0;
  y: number = 0;
  sp: number = 0xFD;
  pc: number = 0;
  p: number = FLAG_U | FLAG_I; // unused bit always set, I set on reset

  // --- Flag accessors ---

  get flagN(): boolean {
    return (this.p & FLAG_N) !== 0;
  }
  set flagN(v: boolean) {
    if (v) this.p |= FLAG_N;
    else this.p &= ~FLAG_N;
  }

  get flagV(): boolean {
    return (this.p & FLAG_V) !== 0;
  }
  set flagV(v: boolean) {
    if (v) this.p |= FLAG_V;
    else this.p &= ~FLAG_V;
  }

  get flagB(): boolean {
    return (this.p & FLAG_B) !== 0;
  }
  set flagB(v: boolean) {
    if (v) this.p |= FLAG_B;
    else this.p &= ~FLAG_B;
  }

  get flagD(): boolean {
    return (this.p & FLAG_D) !== 0;
  }
  set flagD(v: boolean) {
    if (v) this.p |= FLAG_D;
    else this.p &= ~FLAG_D;
  }

  get flagI(): boolean {
    return (this.p & FLAG_I) !== 0;
  }
  set flagI(v: boolean) {
    if (v) this.p |= FLAG_I;
    else this.p &= ~FLAG_I;
  }

  get flagZ(): boolean {
    return (this.p & FLAG_Z) !== 0;
  }
  set flagZ(v: boolean) {
    if (v) this.p |= FLAG_Z;
    else this.p &= ~FLAG_Z;
  }

  get flagC(): boolean {
    return (this.p & FLAG_C) !== 0;
  }
  set flagC(v: boolean) {
    if (v) this.p |= FLAG_C;
    else this.p &= ~FLAG_C;
  }

  /**
   * Push P to stack: B and U bits are set in the pushed value.
   * Used by PHP and BRK.
   */
  pushP(withBreak: boolean): number {
    let value = this.p | FLAG_U;
    if (withBreak) {
      value |= FLAG_B;
    } else {
      value &= ~FLAG_B;
    }
    return value;
  }

  /**
   * Pull P from stack: B and U bits are ignored from the pulled value.
   * B is cleared, U is always set.
   */
  pullP(value: number): void {
    this.p = (value | FLAG_U) & ~FLAG_B;
  }

  /** Set N and Z flags based on a value */
  setNZ(value: number): void {
    this.flagN = (value & 0x80) !== 0;
    this.flagZ = (value & 0xFF) === 0;
  }

  /** Reset to power-on / reset state */
  reset(): void {
    this.a = 0;
    this.x = 0;
    this.y = 0;
    this.sp = 0xFD;
    this.pc = 0;
    this.p = FLAG_U | FLAG_I;
  }
}
