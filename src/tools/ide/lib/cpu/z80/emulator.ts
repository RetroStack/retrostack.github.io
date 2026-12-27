/**
 * Z80 CPU Emulator
 *
 * Cycle-accurate Z80 CPU implementation conforming to the BusComponent/CpuComponent
 * interface. Executes all documented and undocumented Z80 instructions with correct
 * T-state timing.
 *
 * Features:
 * - Complete instruction set including CB/ED/DD/FD prefix groups
 * - Undocumented opcodes: IXH/IXL/IYH/IYL, SLL, DDCB copy-to-register
 * - Interrupt modes 0, 1, and 2 with NMI support
 * - HALT state with interrupt wake-up
 *
 * Usage: Instantiate with an id and Bus reference, then call step() repeatedly.
 */

import type { Bus, CpuComponent } from "@/tools/ide/lib/types/emulator";
import { Z80Registers, FLAG_C, FLAG_N, FLAG_PV, FLAG_H, FLAG_Z, FLAG_S, FLAG_F3, FLAG_F5 } from "./registers";
import { Z80ALU } from "./alu";
import { Prefix, decodePrefix, decodeFields, conditionMet } from "./decoder";
import { setNamedRegister, restoreRegisters, stateFlag, type RegisterWidths } from "@/tools/ide/lib/cpu/register-access";

export class Z80 implements CpuComponent {
  readonly id: string;
  readonly type = "z80-cpu";

  readonly registers: Z80Registers;
  readonly alu: Z80ALU;
  private bus: Bus;

  halted: boolean = false;
  private _eiPending: boolean = false; // EI delays one instruction

  constructor(id: string, bus: Bus) {
    this.id = id;
    this.bus = bus;
    this.registers = new Z80Registers();
    this.alu = new Z80ALU(this.registers);
  }

  setBus(bus: Bus): void {
    this.bus = bus;
  }

  get pc(): number {
    return this.registers.pc;
  }
  set pc(v: number) {
    this.registers.pc = v & 0xffff;
  }

  reset(): void {
    this.registers.reset();
    this.halted = false;
    this._eiPending = false;
  }

  /** Every register a debugger or a savestate may name. The pairs and the index halves
   *  are accessor properties, so assigning through them updates their component bytes. */
  private static readonly REGISTERS: RegisterWidths = {
    a: 8, f: 8, b: 8, c: 8, d: 8, e: 8, h: 8, l: 8,
    a_: 8, f_: 8, b_: 8, c_: 8, d_: 8, e_: 8, h_: 8, l_: 8,
    af: 16, bc: 16, de: 16, hl: 16,
    af_: 16, bc_: 16, de_: 16, hl_: 16,
    ix: 16, iy: 16, ixh: 8, ixl: 8, iyh: 8, iyl: 8,
    sp: 16, pc: 16, i: 8, r: 8, im: 8,
    iff1: 1, iff2: 1,
    // No program can read it, and BIT n,(HL) shows two bits of it in F: a
    // state saved without it came back giving other flags.
    memptr: 16,
  };

  getState(): Record<string, unknown> {
    const r = this.registers;
    return {
      a: r.a, f: r.f, b: r.b, c: r.c, d: r.d, e: r.e, h: r.h, l: r.l,
      a_: r.a_, f_: r.f_, b_: r.b_, c_: r.c_, d_: r.d_, e_: r.e_, h_: r.h_, l_: r.l_,
      ix: r.ix, iy: r.iy, sp: r.sp, pc: r.pc, i: r.i, r: r.r,
      iff1: r.iff1, iff2: r.iff2, im: r.im,
      memptr: r.memptr,
      halted: this.halted,
      // An EI whose effect is one instruction off: a state saved between the
      // two came back with interrupts off for good.
      eiPending: this._eiPending,
    };
  }

  setRegister(name: string, value: number): boolean {
    // The interrupt mode is 0, 1 or 2. It was a byte like any other, and in
    // mode 3 an INT was taken for nothing: interrupts went off and no
    // routine was entered.
    if (name.toLowerCase() === "im" && (value < 0 || value > 2)) return false;
    return setNamedRegister(this.registers, Z80.REGISTERS, name, value);
  }

  setState(state: Record<string, unknown>): void {
    restoreRegisters(this.registers, Z80.REGISTERS, state);
    this.registers.im = Math.min(this.registers.im, 2);
    this.halted = stateFlag(state, "halted", this.halted);
    // The state's, and none where the state has no word of it: what this CPU
    // was waiting to do is no part of the machine being put back.
    this._eiPending = stateFlag(state, "eiPending", false);
  }

  // --- Memory helpers ---

  private fetchByte(): number {
    const v = this.bus.readByte(this.registers.pc);
    this.registers.pc = (this.registers.pc + 1) & 0xffff;
    return v;
  }

  private fetchWord(): number {
    const lo = this.fetchByte();
    const hi = this.fetchByte();
    return (hi << 8) | lo;
  }

  private fetchDisplacement(): number {
    const d = this.fetchByte();
    return d > 127 ? d - 256 : d;
  }

  private pushWord(value: number): void {
    this.registers.sp = (this.registers.sp - 2) & 0xffff;
    this.bus.writeWord(this.registers.sp, value);
  }

  private popWord(): number {
    const v = this.bus.readWord(this.registers.sp);
    this.registers.sp = (this.registers.sp + 2) & 0xffff;
    return v;
  }

  // --- Register access by index ---

  /** Get 8-bit register by index (0=B, 1=C, 2=D, 3=E, 4=H, 5=L, 6=(HL), 7=A) */
  private getReg8(idx: number, prefix: Prefix, displacement?: number): number {
    const r = this.registers;
    switch (idx) {
      case 0: return r.b;
      case 1: return r.c;
      case 2: return r.d;
      case 3: return r.e;
      case 4:
        if (prefix === Prefix.DD) return r.ixh;
        if (prefix === Prefix.FD) return r.iyh;
        return r.h;
      case 5:
        if (prefix === Prefix.DD) return r.ixl;
        if (prefix === Prefix.FD) return r.iyl;
        return r.l;
      case 6: {
        if (prefix === Prefix.DD) {
          const addr = (r.ix + (displacement ?? 0)) & 0xffff;
          r.memptr = addr;
          return this.bus.readByte(addr);
        }
        if (prefix === Prefix.FD) {
          const addr = (r.iy + (displacement ?? 0)) & 0xffff;
          r.memptr = addr;
          return this.bus.readByte(addr);
        }
        return this.bus.readByte(r.hl);
      }
      case 7: return r.a;
      default: return 0;
    }
  }

  /** Set 8-bit register by index */
  private setReg8(idx: number, value: number, prefix: Prefix, displacement?: number): void {
    const r = this.registers;
    const v = value & 0xff;
    switch (idx) {
      case 0: r.b = v; break;
      case 1: r.c = v; break;
      case 2: r.d = v; break;
      case 3: r.e = v; break;
      case 4:
        if (prefix === Prefix.DD) { r.ixh = v; break; }
        if (prefix === Prefix.FD) { r.iyh = v; break; }
        r.h = v; break;
      case 5:
        if (prefix === Prefix.DD) { r.ixl = v; break; }
        if (prefix === Prefix.FD) { r.iyl = v; break; }
        r.l = v; break;
      case 6: {
        if (prefix === Prefix.DD) {
          const addr = (r.ix + (displacement ?? 0)) & 0xffff;
          r.memptr = addr;
          this.bus.writeByte(addr, v);
          break;
        }
        if (prefix === Prefix.FD) {
          const addr = (r.iy + (displacement ?? 0)) & 0xffff;
          r.memptr = addr;
          this.bus.writeByte(addr, v);
          break;
        }
        this.bus.writeByte(r.hl, v);
        break;
      }
      case 7: r.a = v; break;
    }
  }

  /** Get 16-bit register pair by index (0=BC, 1=DE, 2=HL/IX/IY, 3=SP) */
  private getReg16(p: number, prefix: Prefix): number {
    const r = this.registers;
    switch (p) {
      case 0: return r.bc;
      case 1: return r.de;
      case 2:
        if (prefix === Prefix.DD) return r.ix;
        if (prefix === Prefix.FD) return r.iy;
        return r.hl;
      case 3: return r.sp;
      default: return 0;
    }
  }

  /** Set 16-bit register pair by index */
  private setReg16(p: number, value: number, prefix: Prefix): void {
    const v = value & 0xffff;
    const r = this.registers;
    switch (p) {
      case 0: r.bc = v; break;
      case 1: r.de = v; break;
      case 2:
        if (prefix === Prefix.DD) { r.ix = v; break; }
        if (prefix === Prefix.FD) { r.iy = v; break; }
        r.hl = v; break;
      case 3: r.sp = v; break;
    }
  }

  /** Get 16-bit register pair for PUSH/POP (0=BC, 1=DE, 2=HL/IX/IY, 3=AF) */
  private getReg16AF(p: number, prefix: Prefix): number {
    if (p === 3) return this.registers.af;
    return this.getReg16(p, prefix);
  }

  private setReg16AF(p: number, value: number, prefix: Prefix): void {
    if (p === 3) {
      this.registers.af = value & 0xffff;
      return;
    }
    this.setReg16(p, value, prefix);
  }

  /** Get the HL/IX/IY value based on prefix */
  private getHLIdx(prefix: Prefix): number {
    if (prefix === Prefix.DD) return this.registers.ix;
    if (prefix === Prefix.FD) return this.registers.iy;
    return this.registers.hl;
  }

  private setHLIdx(prefix: Prefix, value: number): void {
    const v = value & 0xffff;
    if (prefix === Prefix.DD) { this.registers.ix = v; return; }
    if (prefix === Prefix.FD) { this.registers.iy = v; return; }
    this.registers.hl = v;
  }

  // --- ALU dispatch by y field ---

  private aluOp(y: number, value: number): void {
    const r = this.registers;
    switch (y) {
      case 0: r.a = this.alu.add8(r.a, value); break;         // ADD
      case 1: r.a = this.alu.add8(r.a, value, r.flagC); break; // ADC
      case 2: r.a = this.alu.sub8(r.a, value); break;         // SUB
      case 3: r.a = this.alu.sub8(r.a, value, r.flagC); break; // SBC
      case 4: this.alu.and8(value); break;                      // AND
      case 5: this.alu.xor8(value); break;                      // XOR
      case 6: this.alu.or8(value); break;                       // OR
      case 7: this.alu.cp8(value); break;                       // CP
    }
  }

  // --- CB-prefix shift/rotate dispatch ---

  private cbShiftOp(y: number, value: number): number {
    switch (y) {
      case 0: return this.alu.rlc(value);
      case 1: return this.alu.rrc(value);
      case 2: return this.alu.rl(value);
      case 3: return this.alu.rr(value);
      case 4: return this.alu.sla(value);
      case 5: return this.alu.sra(value);
      case 6: return this.alu.sll(value); // undocumented SLL
      case 7: return this.alu.srl(value);
      default: return value;
    }
  }

  // --- Main step ---

  step(): number {
    if (this.halted) {
      this.registers.incR();
      return 4; // NOP while halted
    }

    let prefix = Prefix.NONE;
    let tStates = 0;
    let displacement: number | undefined;

    // Handle EI delay from previous instruction
    const wasEiPending = this._eiPending;
    if (wasEiPending) {
      this._eiPending = false;
      this.registers.iff1 = true;
      this.registers.iff2 = true;
    }

    // Prefix loop
    while (true) {
      const opcode = this.fetchByte();
      this.registers.incR();

      const newPrefix = decodePrefix(opcode, prefix);
      if (newPrefix !== null) {
        // If we already had a DD or FD prefix that is now being overridden,
        // that overridden prefix still cost 4 T-states for its fetch. A CB
        // after it overrides nothing: the two are one instruction, whose
        // count is the whole of it, and the 4 was added to that as well.
        if ((prefix === Prefix.DD || prefix === Prefix.FD) && newPrefix !== Prefix.DDCB && newPrefix !== Prefix.FDCB) {
          tStates += 4;
        }

        prefix = newPrefix;

        // For DDCB/FDCB, read displacement and opcode, then execute.
        // The executeDDFDCB returns the full T-state count for the entire instruction.
        if (prefix === Prefix.DDCB || prefix === Prefix.FDCB) {
          displacement = this.fetchDisplacement();
          const cbOpcode = this.fetchByte();
          tStates += this.executeDDFDCB(prefix, displacement, cbOpcode);
          return tStates;
        }

        continue;
      }

      // Not a prefix — execute the instruction
      if (prefix === Prefix.CB) {
        tStates += this.executeCB(opcode);
      } else if (prefix === Prefix.ED) {
        tStates += this.executeED(opcode);
      } else {
        // NONE, DD, or FD prefix
        // For DD/FD with (HL) access, we need the displacement
        const indexed = prefix === Prefix.DD || prefix === Prefix.FD;
        if (indexed && this.needsDisplacement(opcode)) {
          displacement = this.fetchDisplacement();
        }
        tStates += this.executeMain(opcode, prefix, displacement);
        // The DD/FD fetch costs 4 T-states of its own. The (IX+d) memory forms return
        // their documented whole-instruction counts (19/23); everything else — IXH/IXL
        // register forms, IX/IY as a 16-bit register, and an inert prefix in front of an
        // instruction it does not affect — is the unprefixed count plus the prefix.
        if (indexed && displacement === undefined) tStates += 4;
      }

      return tStates;
    }
  }

  /** Check if an opcode in DD/FD mode needs a displacement byte fetched first */
  private needsDisplacement(opcode: number): boolean {
    const { x, y, z } = decodeFields(opcode);

    // 0x76 sits in the LD r,r' block where both operands would be (HL), but it is HALT
    // and carries no operand — a DD/FD in front of it is inert and fetches nothing.
    if (opcode === 0x76) return false;
    // LD r, (IX+d) and LD (IX+d), r  — x=1, src or dst index 6
    if (x === 1 && (y === 6 || z === 6)) return true;
    // LD (IX+d), n — 0x36
    if (opcode === 0x36) return true;
    // ALU A, (IX+d) — x=2, z=6
    if (x === 2 && z === 6) return true;
    // INC/DEC (IX+d) — 0x34, 0x35
    if (opcode === 0x34 || opcode === 0x35) return true;
    // ALU A, (IX+d) immediate pattern in x=3 doesn't use (HL)

    return false;
  }

  // --- Main (unprefixed / DD / FD) instruction execution ---

  private executeMain(opcode: number, prefix: Prefix, displacement?: number): number {
    const r = this.registers;
    const { x, y, z, p, q } = decodeFields(opcode);

    switch (x) {
      case 0:
        return this.executeMain0(y, z, p, q, opcode, prefix, displacement);
      case 1:
        // LD r, r' (or HALT)
        if (y === 6 && z === 6) {
          // HALT
          this.halted = true;
          return 4;
        }
        // LD r[y], r[z]
        // For DD/FD: if both src and dst are not 6, use prefix for H/L substitution
        // If either is 6 (memory), use displacement but don't substitute H/L in the other operand
        if (z === 6 || y === 6) {
          const val = this.getReg8(z, z === 6 ? prefix : Prefix.NONE, displacement);
          this.setReg8(y, val, y === 6 ? prefix : Prefix.NONE, displacement);
          if (prefix !== Prefix.NONE && (z === 6 || y === 6)) return 19; // DD/FD + (IX+d)
          return z === 6 || y === 6 ? 7 : 4;
        }
        {
          const val = this.getReg8(z, prefix, displacement);
          this.setReg8(y, val, prefix, displacement);
          return 4;
        }

      case 2:
        // ALU A, r[z]
        {
          const val = this.getReg8(z, prefix, displacement);
          this.aluOp(y, val);
          if (prefix !== Prefix.NONE && z === 6) return 19;
          return z === 6 ? 7 : 4;
        }

      case 3:
        return this.executeMain3(y, z, p, q, opcode, prefix, displacement);

      default:
        return 4; // NOP for unknown
    }
  }

  /** x=0 instructions */
  private executeMain0(
    y: number, z: number, p: number, q: number,
    opcode: number, prefix: Prefix, displacement?: number
  ): number {
    const r = this.registers;

    switch (z) {
      case 0:
        switch (y) {
          case 0: return 4; // NOP
          case 1: // EX AF, AF'
            r.exchangeAF();
            return 4;
          case 2: { // DJNZ d
            const d = this.fetchDisplacement();
            r.b = (r.b - 1) & 0xff;
            if (r.b !== 0) {
              r.pc = (r.pc + d) & 0xffff;
              r.memptr = r.pc;
              return 13;
            }
            return 8;
          }
          case 3: { // JR d
            const d = this.fetchDisplacement();
            r.pc = (r.pc + d) & 0xffff;
            r.memptr = r.pc;
            return 12;
          }
          default: { // JR cc, d (y=4..7 -> cc=0..3: NZ, Z, NC, C)
            const d = this.fetchDisplacement();
            if (conditionMet(y - 4, r.f)) {
              r.pc = (r.pc + d) & 0xffff;
              r.memptr = r.pc;
              return 12;
            }
            return 7;
          }
        }

      case 1:
        if (q === 0) {
          // LD rp, nn
          const nn = this.fetchWord();
          this.setReg16(p, nn, prefix);
          return 10;
        } else {
          // ADD HL, rp
          const hl = this.getHLIdx(prefix);
          // Under DD/FD the rp=2 slot is the index register itself (ADD IX,IX), not HL.
          const rp = this.getReg16(p, prefix);
          const result = this.alu.add16(hl, rp);
          this.setHLIdx(prefix, result);
          r.memptr = (hl + 1) & 0xffff;
          return 11;
        }

      case 2: {
        // LD indirect loads
        if (q === 0) {
          switch (p) {
            case 0: // LD (BC), A
              this.bus.writeByte(r.bc, r.a);
              r.memptr = ((r.a << 8) | ((r.bc + 1) & 0xff));
              return 7;
            case 1: // LD (DE), A
              this.bus.writeByte(r.de, r.a);
              r.memptr = ((r.a << 8) | ((r.de + 1) & 0xff));
              return 7;
            case 2: { // LD (nn), HL/IX/IY
              const nn = this.fetchWord();
              this.bus.writeWord(nn, this.getHLIdx(prefix));
              r.memptr = (nn + 1) & 0xffff;
              return 16;
            }
            case 3: { // LD (nn), A
              const nn = this.fetchWord();
              this.bus.writeByte(nn, r.a);
              r.memptr = ((r.a << 8) | ((nn + 1) & 0xff));
              return 13;
            }
          }
        } else {
          switch (p) {
            case 0: // LD A, (BC)
              r.a = this.bus.readByte(r.bc);
              r.memptr = (r.bc + 1) & 0xffff;
              return 7;
            case 1: // LD A, (DE)
              r.a = this.bus.readByte(r.de);
              r.memptr = (r.de + 1) & 0xffff;
              return 7;
            case 2: { // LD HL/IX/IY, (nn)
              const nn = this.fetchWord();
              this.setHLIdx(prefix, this.bus.readWord(nn));
              r.memptr = (nn + 1) & 0xffff;
              return 16;
            }
            case 3: { // LD A, (nn)
              const nn = this.fetchWord();
              r.a = this.bus.readByte(nn);
              r.memptr = (nn + 1) & 0xffff;
              return 13;
            }
          }
        }
        return 4;
      }

      case 3:
        if (q === 0) {
          // INC rp
          this.setReg16(p, (this.getReg16(p, prefix) + 1) & 0xffff, prefix);
          return 6;
        } else {
          // DEC rp
          this.setReg16(p, (this.getReg16(p, prefix) - 1) & 0xffff, prefix);
          return 6;
        }

      case 4: {
        // INC r[y]
        const val = this.getReg8(y, prefix, displacement);
        const result = this.alu.inc8(val);
        this.setReg8(y, result, prefix, displacement);
        if (prefix !== Prefix.NONE && y === 6) return 23;
        return y === 6 ? 11 : 4;
      }

      case 5: {
        // DEC r[y]
        const val = this.getReg8(y, prefix, displacement);
        const result = this.alu.dec8(val);
        this.setReg8(y, result, prefix, displacement);
        if (prefix !== Prefix.NONE && y === 6) return 23;
        return y === 6 ? 11 : 4;
      }

      case 6: {
        // LD r[y], n
        const n = this.fetchByte();
        this.setReg8(y, n, prefix, displacement);
        if (prefix !== Prefix.NONE && y === 6) return 19;
        return y === 6 ? 10 : 7;
      }

      case 7:
        switch (y) {
          case 0: this.alu.rlca(); return 4;
          case 1: this.alu.rrca(); return 4;
          case 2: this.alu.rla(); return 4;
          case 3: this.alu.rra(); return 4;
          case 4: this.alu.daa(); return 4;
          case 5: // CPL
            r.a = (~r.a) & 0xff;
            r.f = (r.f & (FLAG_S | FLAG_Z | FLAG_PV | FLAG_C)) |
                  (r.a & FLAG_F5) | (r.a & FLAG_F3) | FLAG_H | FLAG_N;
            return 4;
          case 6: // SCF
            r.f = (r.f & (FLAG_S | FLAG_Z | FLAG_PV)) |
                  (r.a & FLAG_F5) | (r.a & FLAG_F3) | FLAG_C;
            return 4;
          case 7: // CCF
            r.f = (r.f & (FLAG_S | FLAG_Z | FLAG_PV)) |
                  (r.a & FLAG_F5) | (r.a & FLAG_F3) |
                  ((r.f & FLAG_C) ? FLAG_H : 0) |
                  ((r.f & FLAG_C) ? 0 : FLAG_C);
            return 4;
        }
        return 4;

      default:
        return 4;
    }
  }

  /** x=3 instructions */
  private executeMain3(
    y: number, z: number, p: number, q: number,
    opcode: number, prefix: Prefix, displacement?: number
  ): number {
    const r = this.registers;

    switch (z) {
      case 0: {
        // RET cc
        if (conditionMet(y, r.f)) {
          r.pc = this.popWord();
          r.memptr = r.pc;
          return 11;
        }
        return 5;
      }

      case 1:
        if (q === 0) {
          // POP rp2
          this.setReg16AF(p, this.popWord(), prefix);
          return 10;
        } else {
          switch (p) {
            case 0: // RET
              r.pc = this.popWord();
              r.memptr = r.pc;
              return 10;
            case 1: // EXX
              r.exchangeMain();
              return 4;
            case 2: // JP (HL/IX/IY)
              r.pc = this.getHLIdx(prefix);
              return 4;
            case 3: // LD SP, HL/IX/IY
              r.sp = this.getHLIdx(prefix);
              return 6;
          }
        }
        return 4;

      case 2: {
        // JP cc, nn
        const nn = this.fetchWord();
        r.memptr = nn;
        if (conditionMet(y, r.f)) {
          r.pc = nn;
        }
        return 10;
      }

      case 3:
        switch (y) {
          case 0: { // JP nn
            const nn = this.fetchWord();
            r.pc = nn;
            r.memptr = nn;
            return 10;
          }
          case 1: // CB prefix — handled in prefix loop, shouldn't reach here
            return 4;
          case 2: { // OUT (n), A
            const port = this.fetchByte();
            const fullPort = (r.a << 8) | port;
            this.bus.ioWrite(fullPort, r.a);
            r.memptr = ((r.a << 8) | ((port + 1) & 0xff));
            return 11;
          }
          case 3: { // IN A, (n)
            const port = this.fetchByte();
            const fullPort = (r.a << 8) | port;
            r.a = this.bus.ioRead(fullPort);
            r.memptr = (fullPort + 1) & 0xffff;
            return 11;
          }
          case 4: { // EX (SP), HL/IX/IY
            const hl = this.getHLIdx(prefix);
            const sp = this.bus.readWord(r.sp);
            this.bus.writeWord(r.sp, hl);
            this.setHLIdx(prefix, sp);
            r.memptr = sp;
            return 19;
          }
          case 5: { // EX DE, HL
            const tmp = r.de;
            r.de = r.hl;
            r.hl = tmp;
            return 4;
          }
          case 6: // DI
            r.iff1 = false;
            r.iff2 = false;
            return 4;
          case 7: // EI
            // EI delays enabling interrupts by one instruction
            this._eiPending = true;
            return 4;
        }
        return 4;

      case 4: {
        // CALL cc, nn
        const nn = this.fetchWord();
        r.memptr = nn;
        if (conditionMet(y, r.f)) {
          this.pushWord(r.pc);
          r.pc = nn;
          return 17;
        }
        return 10;
      }

      case 5:
        if (q === 0) {
          // PUSH rp2
          this.pushWord(this.getReg16AF(p, prefix));
          return 11;
        } else {
          if (p === 0) {
            // CALL nn
            const nn = this.fetchWord();
            r.memptr = nn;
            this.pushWord(r.pc);
            r.pc = nn;
            return 17;
          }
          // DD, ED, FD prefixes handled in prefix loop
          return 4;
        }

      case 6: {
        // ALU A, n (immediate)
        const n = this.fetchByte();
        this.aluOp(y, n);
        return 7;
      }

      case 7: {
        // RST y*8
        this.pushWord(r.pc);
        r.pc = y * 8;
        r.memptr = r.pc;
        return 11;
      }

      default:
        return 4;
    }
  }

  // --- CB prefix execution ---

  private executeCB(opcode: number): number {
    const { x, y, z } = decodeFields(opcode);

    switch (x) {
      case 0: {
        // Shift/rotate r[z]
        const val = this.getReg8(z, Prefix.NONE);
        const result = this.cbShiftOp(y, val);
        this.setReg8(z, result, Prefix.NONE);
        return z === 6 ? 15 : 8;
      }
      case 1: {
        // BIT y, r[z]. With (HL) the two undocumented flags are bits 11 and
        // 13 of MEMPTR, which this instruction does not set: they are what
        // the last one to use it left. They were taken from the byte tested.
        const val = this.getReg8(z, Prefix.NONE);
        this.alu.bit(y, val, z === 6 ? (this.registers.memptr >> 8) & 0xff : undefined);
        return z === 6 ? 12 : 8;
      }
      case 2: {
        // RES y, r[z]
        const val = this.getReg8(z, Prefix.NONE);
        this.setReg8(z, val & ~(1 << y), Prefix.NONE);
        return z === 6 ? 15 : 8;
      }
      case 3: {
        // SET y, r[z]
        const val = this.getReg8(z, Prefix.NONE);
        this.setReg8(z, val | (1 << y), Prefix.NONE);
        return z === 6 ? 15 : 8;
      }
      default:
        return 8;
    }
  }

  // --- DDCB / FDCB prefix execution ---

  private executeDDFDCB(prefix: Prefix, displacement: number, opcode: number): number {
    const { x, y, z } = decodeFields(opcode);
    const r = this.registers;

    const baseReg = prefix === Prefix.DDCB ? r.ix : r.iy;
    const addr = (baseReg + displacement) & 0xffff;
    r.memptr = addr;
    const val = this.bus.readByte(addr);

    switch (x) {
      case 0: {
        // Shift/rotate (IX/IY+d), optionally copy to register
        const result = this.cbShiftOp(y, val);
        this.bus.writeByte(addr, result);
        // Undocumented: if z != 6, copy result to register
        if (z !== 6) this.setReg8(z, result, Prefix.NONE);
        return 23;
      }
      case 1: {
        // BIT y, (IX/IY+d)
        // F3/F5 from high byte of address
        this.alu.bit(y, val, (addr >> 8) & 0xff);
        return 20;
      }
      case 2: {
        // RES y, (IX/IY+d), optionally copy to register
        const result = val & ~(1 << y);
        this.bus.writeByte(addr, result);
        if (z !== 6) this.setReg8(z, result, Prefix.NONE);
        return 23;
      }
      case 3: {
        // SET y, (IX/IY+d), optionally copy to register
        const result = val | (1 << y);
        this.bus.writeByte(addr, result);
        if (z !== 6) this.setReg8(z, result, Prefix.NONE);
        return 23;
      }
      default:
        return 23;
    }
  }

  // --- ED prefix execution ---

  private executeED(opcode: number): number {
    const r = this.registers;
    const { x, y, z, p, q } = decodeFields(opcode);

    if (x === 1) {
      switch (z) {
        case 0: {
          // IN r[y], (C) — or IN F,(C) if y=6
          const val = this.bus.ioRead(r.bc);
          r.memptr = (r.bc + 1) & 0xffff;
          // Set flags for IN
          const flags = (val & FLAG_S) | (val === 0 ? FLAG_Z : 0) |
            (val & FLAG_F5) | (val & FLAG_F3) |
            (this.alu.parity(val) ? FLAG_PV : 0) |
            (r.f & FLAG_C);
          r.f = flags;
          if (y !== 6) {
            this.setReg8(y, val, Prefix.NONE);
          }
          return 12;
        }

        case 1: {
          // OUT (C), r[y] — or OUT (C), 0 if y=6
          const val = y === 6 ? 0 : this.getReg8(y, Prefix.NONE);
          this.bus.ioWrite(r.bc, val);
          r.memptr = (r.bc + 1) & 0xffff;
          return 12;
        }

        case 2:
          if (q === 0) {
            // SBC HL, rp
            const hl = r.hl;
            const rp = this.getReg16(p, Prefix.NONE);
            r.hl = this.alu.sbc16(hl, rp);
            r.memptr = (hl + 1) & 0xffff;
            return 15;
          } else {
            // ADC HL, rp
            const hl = r.hl;
            const rp = this.getReg16(p, Prefix.NONE);
            r.hl = this.alu.adc16(hl, rp);
            r.memptr = (hl + 1) & 0xffff;
            return 15;
          }

        case 3:
          if (q === 0) {
            // LD (nn), rp
            const nn = this.fetchWord();
            this.bus.writeWord(nn, this.getReg16(p, Prefix.NONE));
            r.memptr = (nn + 1) & 0xffff;
            return 20;
          } else {
            // LD rp, (nn)
            const nn = this.fetchWord();
            this.setReg16(p, this.bus.readWord(nn), Prefix.NONE);
            r.memptr = (nn + 1) & 0xffff;
            return 20;
          }

        case 4:
          // NEG (and undocumented mirrors)
          this.alu.neg();
          return 8;

        case 5:
          if (y === 1) {
            // RETI
            r.pc = this.popWord();
            r.iff1 = r.iff2;
            r.memptr = r.pc;
            return 14;
          } else {
            // RETN (and undocumented mirrors)
            r.pc = this.popWord();
            r.iff1 = r.iff2;
            r.memptr = r.pc;
            return 14;
          }

        case 6:
          // IM 0/1/2 (and undocumented mirrors)
          switch (y & 3) {
            case 0: case 1: r.im = 0; break;
            case 2: r.im = 1; break;
            case 3: r.im = 2; break;
          }
          return 8;

        case 7:
          switch (y) {
            case 0: // LD I, A
              r.i = r.a;
              return 9;
            case 1: // LD R, A
              r.r = r.a;
              return 9;
            case 2: { // LD A, I
              r.a = r.i;
              r.f = (r.i & FLAG_S) | (r.i === 0 ? FLAG_Z : 0) |
                (r.i & FLAG_F5) | (r.i & FLAG_F3) |
                (r.iff2 ? FLAG_PV : 0) |
                (r.f & FLAG_C);
              return 9;
            }
            case 3: { // LD A, R
              r.a = r.r;
              r.f = (r.r & FLAG_S) | (r.r === 0 ? FLAG_Z : 0) |
                (r.r & FLAG_F5) | (r.r & FLAG_F3) |
                (r.iff2 ? FLAG_PV : 0) |
                (r.f & FLAG_C);
              return 9;
            }
            case 4: { // RRD
              const memVal = this.bus.readByte(r.hl);
              const result = this.alu.rrd(memVal);
              this.bus.writeByte(r.hl, result);
              r.memptr = (r.hl + 1) & 0xffff;
              return 18;
            }
            case 5: { // RLD
              const memVal = this.bus.readByte(r.hl);
              const result = this.alu.rld(memVal);
              this.bus.writeByte(r.hl, result);
              r.memptr = (r.hl + 1) & 0xffff;
              return 18;
            }
            case 6: return 8; // NOP (undocumented)
            case 7: return 8; // NOP (undocumented)
          }
          return 8;

        default:
          return 8;
      }
    }

    if (x === 2 && y >= 4 && z <= 3) {
      // Block instructions
      return this.executeBlock(y, z);
    }

    // x=0 or x=3: NOP (undocumented ED instructions)
    return 8;
  }

  // --- Block instructions ---

  private executeBlock(y: number, z: number): number {
    const r = this.registers;

    switch (z) {
      case 0: {
        // LDI (y=4), LDD (y=5), LDIR (y=6), LDDR (y=7)
        const val = this.bus.readByte(r.hl);
        this.bus.writeByte(r.de, val);

        const inc = (y & 1) === 0 ? 1 : -1;
        r.hl = (r.hl + inc) & 0xffff;
        r.de = (r.de + inc) & 0xffff;
        r.bc = (r.bc - 1) & 0xffff;

        const n = (val + r.a) & 0xff;
        r.f = (r.f & (FLAG_S | FLAG_Z | FLAG_C)) |
          (r.bc !== 0 ? FLAG_PV : 0) |
          (n & FLAG_F3) |
          ((n & 0x02) ? FLAG_F5 : 0);

        if (y >= 6 && r.bc !== 0) {
          // Repeat: LDIR / LDDR
          r.pc = (r.pc - 2) & 0xffff;
          r.memptr = (r.pc + 1) & 0xffff;
          return 21;
        }
        return 16;
      }

      case 1: {
        // CPI (y=4), CPD (y=5), CPIR (y=6), CPDR (y=7)
        const val = this.bus.readByte(r.hl);
        const diff = (r.a - val) & 0xff;
        const hf = (r.a ^ val ^ diff) & FLAG_H;

        const inc = (y & 1) === 0 ? 1 : -1;
        r.hl = (r.hl + inc) & 0xffff;
        r.bc = (r.bc - 1) & 0xffff;

        const n = (diff - (hf ? 1 : 0)) & 0xff;
        r.f = (diff & FLAG_S) |
          (diff === 0 ? FLAG_Z : 0) |
          hf |
          (n & FLAG_F3) |
          ((n & 0x02) ? FLAG_F5 : 0) |
          (r.bc !== 0 ? FLAG_PV : 0) |
          FLAG_N |
          (r.f & FLAG_C);

        r.memptr = (r.memptr + inc) & 0xffff;

        if (y >= 6 && r.bc !== 0 && diff !== 0) {
          r.pc = (r.pc - 2) & 0xffff;
          r.memptr = (r.pc + 1) & 0xffff;
          return 21;
        }
        return 16;
      }

      case 2: {
        // INI (y=4), IND (y=5), INIR (y=6), INDR (y=7)
        const portAddr = r.bc; // save BC before B is decremented
        const val = this.bus.ioRead(portAddr);
        this.bus.writeByte(r.hl, val);

        r.b = (r.b - 1) & 0xff;
        const inc = (y & 1) === 0 ? 1 : -1;
        r.hl = (r.hl + inc) & 0xffff;

        r.memptr = (portAddr + inc) & 0xffff;
        const k = val + ((r.c + inc) & 0xff);
        r.f = (r.b & FLAG_S) |
          (r.b === 0 ? FLAG_Z : 0) |
          (r.b & FLAG_F5) |
          (r.b & FLAG_F3) |
          ((k > 255) ? (FLAG_H | FLAG_C) : 0) |
          (this.alu.parity((k & 7) ^ r.b) ? FLAG_PV : 0) |
          ((val & 0x80) ? FLAG_N : 0);

        if (y >= 6 && r.b !== 0) {
          r.pc = (r.pc - 2) & 0xffff;
          return 21;
        }
        return 16;
      }

      case 3: {
        // OUTI (y=4), OUTD (y=5), OTIR (y=6), OTDR (y=7)
        const val = this.bus.readByte(r.hl);
        r.b = (r.b - 1) & 0xff;
        this.bus.ioWrite(r.bc, val);

        const inc = (y & 1) === 0 ? 1 : -1;
        r.hl = (r.hl + inc) & 0xffff;

        r.memptr = (r.bc + inc) & 0xffff;
        const k = val + r.l;
        r.f = (r.b & FLAG_S) |
          (r.b === 0 ? FLAG_Z : 0) |
          (r.b & FLAG_F5) |
          (r.b & FLAG_F3) |
          ((k > 255) ? (FLAG_H | FLAG_C) : 0) |
          (this.alu.parity((k & 7) ^ r.b) ? FLAG_PV : 0) |
          ((val & 0x80) ? FLAG_N : 0);

        if (y >= 6 && r.b !== 0) {
          r.pc = (r.pc - 2) & 0xffff;
          return 21;
        }
        return 16;
      }

      default:
        return 8;
    }
  }

  // --- Interrupt handling ---

  triggerNmi(): number {
    const r = this.registers;
    // An EI that is still waiting has run: its interrupts are on in IFF2,
    // for RETN to put back, and it is not left to turn them on inside this
    // routine, which its first instruction used to do.
    if (this._eiPending) {
      this._eiPending = false;
      r.iff1 = true;
    }
    this.halted = false;
    r.iff2 = r.iff1; // preserve IFF1 in IFF2
    r.iff1 = false;
    this.pushWord(r.pc);
    r.pc = 0x0066;
    r.memptr = r.pc;
    r.incR();
    return 11;
  }

  handleInterrupts(): number {
    const r = this.registers;

    // NMI check (edge-triggered, highest priority)
    if (this.bus.checkNmi()) return this.triggerNmi();

    // INT check. Not straight after an EI, which holds it off for one more
    // instruction: with interrupts already on, one was taken there, and the
    // routine's first instruction then turned them on again.
    if (r.iff1 && !this._eiPending && this.bus.checkInterrupts()) {
      this.halted = false;
      r.iff1 = false;
      r.iff2 = false;
      r.incR();

      switch (r.im) {
        case 0:
          // IM 0: execute instruction on data bus (typically RST 38h)
          this.pushWord(r.pc);
          r.pc = 0x0038;
          r.memptr = r.pc;
          return 13;

        case 1:
          // IM 1: RST 38h
          this.pushWord(r.pc);
          r.pc = 0x0038;
          r.memptr = r.pc;
          return 13;

        case 2: {
          // IM 2: vectored interrupt
          this.pushWord(r.pc);
          const vector = (r.i << 8) | 0xff; // data bus typically 0xFF
          r.pc = this.bus.readWord(vector);
          r.memptr = r.pc;
          return 19;
        }

        default:
          return 0;
      }
    }

    return 0;
  }
}
