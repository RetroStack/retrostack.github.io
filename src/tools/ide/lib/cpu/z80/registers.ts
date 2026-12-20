/**
 * Z80 CPU Register File
 *
 * Defines the complete Z80 register set: main registers (A,F,B,C,D,E,H,L),
 * alternate registers (A',F',B',C',D',E',H',L'), index registers (IX,IY),
 * special registers (SP,PC,I,R), and interrupt state (IFF1,IFF2,IM).
 *
 * Provides 16-bit pair accessors, flag bit manipulation, and exchange operations.
 */

export const FLAG_C = 0x01;
export const FLAG_N = 0x02;
export const FLAG_PV = 0x04;
export const FLAG_F3 = 0x08;
export const FLAG_H = 0x10;
export const FLAG_F5 = 0x20;
export const FLAG_Z = 0x40;
export const FLAG_S = 0x80;

export class Z80Registers {
  // Main registers
  a: number = 0xff;
  f: number = 0xff;
  b: number = 0;
  c: number = 0;
  d: number = 0;
  e: number = 0;
  h: number = 0;
  l: number = 0;

  // Alternate registers
  a_: number = 0;
  f_: number = 0;
  b_: number = 0;
  c_: number = 0;
  d_: number = 0;
  e_: number = 0;
  h_: number = 0;
  l_: number = 0;

  // Index registers (16-bit)
  ix: number = 0;
  iy: number = 0;

  // Special registers
  sp: number = 0xffff;
  pc: number = 0;
  i: number = 0;
  r: number = 0;

  // Interrupt state
  iff1: boolean = false;
  iff2: boolean = false;
  im: number = 0; // 0, 1, or 2

  // Internal: MEMPTR / WZ register (undocumented internal register)
  memptr: number = 0;

  // --- 16-bit pair accessors ---

  get af(): number {
    return (this.a << 8) | this.f;
  }
  set af(v: number) {
    this.a = (v >> 8) & 0xff;
    this.f = v & 0xff;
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

  // The alternate set's pairs, which the debugger shows and edits as words.
  get af_(): number {
    return (this.a_ << 8) | this.f_;
  }
  set af_(v: number) {
    this.a_ = (v >> 8) & 0xff;
    this.f_ = v & 0xff;
  }

  get bc_(): number {
    return (this.b_ << 8) | this.c_;
  }
  set bc_(v: number) {
    this.b_ = (v >> 8) & 0xff;
    this.c_ = v & 0xff;
  }

  get de_(): number {
    return (this.d_ << 8) | this.e_;
  }
  set de_(v: number) {
    this.d_ = (v >> 8) & 0xff;
    this.e_ = v & 0xff;
  }

  get hl_(): number {
    return (this.h_ << 8) | this.l_;
  }
  set hl_(v: number) {
    this.h_ = (v >> 8) & 0xff;
    this.l_ = v & 0xff;
  }

  // IX high/low
  get ixh(): number {
    return (this.ix >> 8) & 0xff;
  }
  set ixh(v: number) {
    this.ix = ((v & 0xff) << 8) | (this.ix & 0xff);
  }

  get ixl(): number {
    return this.ix & 0xff;
  }
  set ixl(v: number) {
    this.ix = (this.ix & 0xff00) | (v & 0xff);
  }

  // IY high/low
  get iyh(): number {
    return (this.iy >> 8) & 0xff;
  }
  set iyh(v: number) {
    this.iy = ((v & 0xff) << 8) | (this.iy & 0xff);
  }

  get iyl(): number {
    return this.iy & 0xff;
  }
  set iyl(v: number) {
    this.iy = (this.iy & 0xff00) | (v & 0xff);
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

  get flagF5(): boolean {
    return (this.f & FLAG_F5) !== 0;
  }
  set flagF5(v: boolean) {
    if (v) this.f |= FLAG_F5;
    else this.f &= ~FLAG_F5;
  }

  get flagH(): boolean {
    return (this.f & FLAG_H) !== 0;
  }
  set flagH(v: boolean) {
    if (v) this.f |= FLAG_H;
    else this.f &= ~FLAG_H;
  }

  get flagF3(): boolean {
    return (this.f & FLAG_F3) !== 0;
  }
  set flagF3(v: boolean) {
    if (v) this.f |= FLAG_F3;
    else this.f &= ~FLAG_F3;
  }

  get flagPV(): boolean {
    return (this.f & FLAG_PV) !== 0;
  }
  set flagPV(v: boolean) {
    if (v) this.f |= FLAG_PV;
    else this.f &= ~FLAG_PV;
  }

  get flagN(): boolean {
    return (this.f & FLAG_N) !== 0;
  }
  set flagN(v: boolean) {
    if (v) this.f |= FLAG_N;
    else this.f &= ~FLAG_N;
  }

  get flagC(): boolean {
    return (this.f & FLAG_C) !== 0;
  }
  set flagC(v: boolean) {
    if (v) this.f |= FLAG_C;
    else this.f &= ~FLAG_C;
  }

  // --- Exchange operations ---

  /** EX AF, AF' */
  exchangeAF(): void {
    let tmp: number;
    tmp = this.a; this.a = this.a_; this.a_ = tmp;
    tmp = this.f; this.f = this.f_; this.f_ = tmp;
  }

  /** EXX — exchange BC, DE, HL with BC', DE', HL' */
  exchangeMain(): void {
    let tmp: number;
    tmp = this.b; this.b = this.b_; this.b_ = tmp;
    tmp = this.c; this.c = this.c_; this.c_ = tmp;
    tmp = this.d; this.d = this.d_; this.d_ = tmp;
    tmp = this.e; this.e = this.e_; this.e_ = tmp;
    tmp = this.h; this.h = this.h_; this.h_ = tmp;
    tmp = this.l; this.l = this.l_; this.l_ = tmp;
  }

  /** Reset all registers to power-on state */
  reset(): void {
    this.a = 0xff;
    this.f = 0xff;
    this.b = 0;
    this.c = 0;
    this.d = 0;
    this.e = 0;
    this.h = 0;
    this.l = 0;

    this.a_ = 0;
    this.f_ = 0;
    this.b_ = 0;
    this.c_ = 0;
    this.d_ = 0;
    this.e_ = 0;
    this.h_ = 0;
    this.l_ = 0;

    this.ix = 0;
    this.iy = 0;
    this.sp = 0xffff;
    this.pc = 0;
    this.i = 0;
    this.r = 0;

    this.iff1 = false;
    this.iff2 = false;
    this.im = 0;
    this.memptr = 0;
  }

  /** Increment R register (bits 0-6 increment, bit 7 preserved) */
  incR(): void {
    this.r = (this.r & 0x80) | ((this.r + 1) & 0x7f);
  }
}
