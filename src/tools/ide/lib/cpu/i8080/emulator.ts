/**
 * Intel 8080 CPU Emulator
 *
 * Complete implementation of the Intel 8080 instruction set with correct
 * T-state timing. Serves as the base class for the 8085 extension.
 *
 * Features:
 * - All 256 opcodes with Intel mnemonics
 * - Single maskable interrupt (INT) with EI/DI control
 * - One-instruction delay after EI before interrupts are recognized
 * - HALT state with interrupt wake-up
 */

import type { Bus, CpuComponent } from "@/tools/ide/lib/types/emulator";
import { I8080Registers, FLAG_CY, FLAG_AC, parity } from "./registers";
import { OPCODES_8080, type OpcodeEntry } from "./decoder";
import { setNamedRegister, restoreRegisters, stateFlag, type RegisterWidths } from "@/tools/ide/lib/cpu/register-access";

export class I8080 implements CpuComponent {
  readonly id: string;
  readonly type: string = "i8080-cpu";

  regs: I8080Registers;
  protected bus: Bus;
  halted: boolean = false;
  protected interruptEnabled: boolean = false;
  /** EI has a one-instruction delay before interrupts are enabled */
  protected eiPending: boolean = false;
  /** How many T-states each opcode takes. The 8085 runs the same instructions to a table of its own. */
  protected readonly opcodes: readonly OpcodeEntry[] = OPCODES_8080;

  constructor(id: string, bus: Bus) {
    this.id = id;
    this.bus = bus;
    this.regs = new I8080Registers();
  }

  setBus(bus: Bus): void {
    this.bus = bus;
  }

  get pc(): number {
    return this.regs.pc;
  }
  set pc(v: number) {
    this.regs.pc = v & 0xffff;
  }

  reset(): void {
    this.regs.reset();
    this.halted = false;
    this.interruptEnabled = false;
    this.eiPending = false;
  }

  protected static readonly REGISTERS: RegisterWidths = {
    a: 8, f: 8, b: 8, c: 8, d: 8, e: 8, h: 8, l: 8,
    af: 16, psw: 16, bc: 16, de: 16, hl: 16,
    sp: 16, pc: 16,
  };

  setRegister(name: string, value: number): boolean {
    const set = setNamedRegister(this.regs, I8080.REGISTERS, name, value);
    // F has bits that are no flags, as POP PSW keeps them: written by name it was stored as given.
    this.regs.sanitizeFlags();
    return set;
  }

  setState(state: Record<string, unknown>): void {
    restoreRegisters(this.regs, I8080.REGISTERS, state);
    this.regs.sanitizeFlags();
    this.halted = stateFlag(state, "halted", this.halted);
    this.interruptEnabled = stateFlag(state, "inte", this.interruptEnabled);
    // The state's, and off where an older state has no word of it: what this
    // CPU was waiting to do is no part of the machine being put back.
    this.eiPending = stateFlag(state, "eiPending", false);
  }

  getState(): Record<string, unknown> {
    return {
      a: this.regs.a,
      f: this.regs.f,
      b: this.regs.b,
      c: this.regs.c,
      d: this.regs.d,
      e: this.regs.e,
      h: this.regs.h,
      l: this.regs.l,
      sp: this.regs.sp,
      pc: this.regs.pc,
      halted: this.halted,
      inte: this.interruptEnabled,
      // An EI whose instruction has run and whose effect is one instruction
      // off. Left out, a state saved between the two came back with
      // interrupts off for good.
      eiPending: this.eiPending,
    };
  }

  // --- Memory access helpers ---

  protected fetchByte(): number {
    const v = this.bus.readByte(this.regs.pc);
    this.regs.pc = (this.regs.pc + 1) & 0xffff;
    return v;
  }

  protected fetchWord(): number {
    const lo = this.bus.readByte(this.regs.pc);
    this.regs.pc = (this.regs.pc + 1) & 0xffff;
    const hi = this.bus.readByte(this.regs.pc);
    this.regs.pc = (this.regs.pc + 1) & 0xffff;
    return (hi << 8) | lo;
  }

  protected pushWord(value: number): void {
    this.regs.sp = (this.regs.sp - 1) & 0xffff;
    this.bus.writeByte(this.regs.sp, (value >> 8) & 0xff);
    this.regs.sp = (this.regs.sp - 1) & 0xffff;
    this.bus.writeByte(this.regs.sp, value & 0xff);
  }

  protected popWord(): number {
    const lo = this.bus.readByte(this.regs.sp);
    this.regs.sp = (this.regs.sp + 1) & 0xffff;
    const hi = this.bus.readByte(this.regs.sp);
    this.regs.sp = (this.regs.sp + 1) & 0xffff;
    return (hi << 8) | lo;
  }

  // --- Register access by encoding ---

  /** Get register value by 3-bit encoding: B=0, C=1, D=2, E=3, H=4, L=5, M=6, A=7 */
  protected getReg(r: number): number {
    switch (r) {
      case 0: return this.regs.b;
      case 1: return this.regs.c;
      case 2: return this.regs.d;
      case 3: return this.regs.e;
      case 4: return this.regs.h;
      case 5: return this.regs.l;
      case 6: return this.bus.readByte(this.regs.hl);
      case 7: return this.regs.a;
      default: return 0;
    }
  }

  protected setReg(r: number, value: number): void {
    const v = value & 0xff;
    switch (r) {
      case 0: this.regs.b = v; break;
      case 1: this.regs.c = v; break;
      case 2: this.regs.d = v; break;
      case 3: this.regs.e = v; break;
      case 4: this.regs.h = v; break;
      case 5: this.regs.l = v; break;
      case 6: this.bus.writeByte(this.regs.hl, v); break;
      case 7: this.regs.a = v; break;
    }
  }

  /** Get 16-bit register pair by 2-bit encoding: BC=0, DE=1, HL=2, SP=3 */
  protected getRP(rp: number): number {
    switch (rp) {
      case 0: return this.regs.bc;
      case 1: return this.regs.de;
      case 2: return this.regs.hl;
      case 3: return this.regs.sp;
      default: return 0;
    }
  }

  protected setRP(rp: number, value: number): void {
    const v = value & 0xffff;
    switch (rp) {
      case 0: this.regs.bc = v; break;
      case 1: this.regs.de = v; break;
      case 2: this.regs.hl = v; break;
      case 3: this.regs.sp = v; break;
    }
  }

  // --- ALU operations ---

  protected add(value: number, carry: number = 0): void {
    const a = this.regs.a;
    const result = a + value + carry;
    const result8 = result & 0xff;

    this.regs.flagCY = result > 0xff;
    this.regs.flagAC = ((a & 0x0f) + (value & 0x0f) + carry) > 0x0f;
    this.regs.a = result8;
    this.regs.setSZP(result8);
  }

  protected sub(value: number, borrow: number = 0): void {
    const a = this.regs.a;
    const result = a - value - borrow;
    const result8 = result & 0xff;

    this.regs.flagCY = result < 0;
    this.regs.flagAC = ((a & 0x0f) - (value & 0x0f) - borrow) >= 0;
    this.regs.a = result8;
    this.regs.setSZP(result8);
  }

  protected ana(value: number): void {
    // ANA sets AC to the OR of bit 3 of the operands (8080 behavior)
    const a = this.regs.a;
    this.regs.flagAC = ((a | value) & 0x08) !== 0;
    this.regs.a = (a & value) & 0xff;
    this.regs.flagCY = false;
    this.regs.setSZP(this.regs.a);
  }

  protected xra(value: number): void {
    this.regs.a = (this.regs.a ^ value) & 0xff;
    this.regs.flagCY = false;
    this.regs.flagAC = false;
    this.regs.setSZP(this.regs.a);
  }

  protected ora(value: number): void {
    this.regs.a = (this.regs.a | value) & 0xff;
    this.regs.flagCY = false;
    this.regs.flagAC = false;
    this.regs.setSZP(this.regs.a);
  }

  protected cmp(value: number): void {
    const a = this.regs.a;
    const result = a - value;

    this.regs.flagCY = result < 0;
    this.regs.flagAC = ((a & 0x0f) - (value & 0x0f)) >= 0;
    this.regs.setSZP(result & 0xff);
  }

  protected inr(value: number): number {
    const result = (value + 1) & 0xff;
    this.regs.flagAC = (value & 0x0f) === 0x0f;
    this.regs.setSZP(result);
    // CY not affected
    return result;
  }

  protected dcr(value: number): number {
    const result = (value - 1) & 0xff;
    this.regs.flagAC = (value & 0x0f) !== 0x00;
    this.regs.setSZP(result);
    // CY not affected
    return result;
  }

  // --- Condition evaluation ---

  /** Evaluate condition code: NZ=0, Z=1, NC=2, C=3, PO=4, PE=5, P=6, M=7 */
  protected evalCondition(cc: number): boolean {
    switch (cc) {
      case 0: return !this.regs.flagZ;   // NZ
      case 1: return this.regs.flagZ;    // Z
      case 2: return !this.regs.flagCY;  // NC
      case 3: return this.regs.flagCY;   // C
      case 4: return !this.regs.flagP;   // PO (parity odd)
      case 5: return this.regs.flagP;    // PE (parity even)
      case 6: return !this.regs.flagS;   // P  (positive)
      case 7: return this.regs.flagS;    // M  (minus)
      default: return false;
    }
  }

  // --- Main execution ---

  step(): number {
    if (this.halted) {
      return 4; // NOP-equivalent while halted
    }

    // Process pending EI (one-instruction delay)
    const wasEiPending = this.eiPending;
    if (this.eiPending) {
      this.eiPending = false;
      this.interruptEnabled = true;
    }

    const opcode = this.fetchByte();
    const tStates = this.execute(opcode);

    return tStates;
  }

  protected execute(opcode: number): number {
    const r = this.regs;

    // Decode fields
    const dst = (opcode >> 3) & 7;  // bits 5-3
    const src = opcode & 7;         // bits 2-0
    const rp = (opcode >> 4) & 3;   // bits 5-4
    const cc = (opcode >> 3) & 7;   // bits 5-3 (condition code)

    const opcodeInfo = this.opcodes[opcode];
    let tStates = opcodeInfo.tStates;

    switch (opcode) {
      // --- NOP and undocumented NOPs ---
      case 0x00: case 0x08: case 0x10: case 0x18:
      case 0x20: case 0x28: case 0x30: case 0x38:
        break;

      // --- LXI rp, d16 ---
      case 0x01: case 0x11: case 0x21: case 0x31: {
        const word = this.fetchWord();
        this.setRP(rp, word);
        break;
      }

      // --- STAX B ---
      case 0x02:
        this.bus.writeByte(r.bc, r.a);
        break;

      // --- INX rp ---
      case 0x03: case 0x13: case 0x23: case 0x33:
        this.setRP(rp, (this.getRP(rp) + 1) & 0xffff);
        break;

      // --- INR r ---
      case 0x04: case 0x0c: case 0x14: case 0x1c:
      case 0x24: case 0x2c: case 0x34: case 0x3c:
        this.setReg(dst, this.inr(this.getReg(dst)));
        break;

      // --- DCR r ---
      case 0x05: case 0x0d: case 0x15: case 0x1d:
      case 0x25: case 0x2d: case 0x35: case 0x3d:
        this.setReg(dst, this.dcr(this.getReg(dst)));
        break;

      // --- MVI r, d8 ---
      case 0x06: case 0x0e: case 0x16: case 0x1e:
      case 0x26: case 0x2e: case 0x36: case 0x3e: {
        const byte = this.fetchByte();
        this.setReg(dst, byte);
        break;
      }

      // --- RLC ---
      case 0x07: {
        const bit7 = (r.a >> 7) & 1;
        r.a = ((r.a << 1) | bit7) & 0xff;
        r.flagCY = bit7 === 1;
        break;
      }

      // --- DAD rp ---
      case 0x09: case 0x19: case 0x29: case 0x39: {
        const result = r.hl + this.getRP(rp);
        r.flagCY = result > 0xffff;
        r.hl = result & 0xffff;
        break;
      }

      // --- LDAX B ---
      case 0x0a:
        r.a = this.bus.readByte(r.bc);
        break;

      // --- DCX rp ---
      case 0x0b: case 0x1b: case 0x2b: case 0x3b:
        this.setRP(rp, (this.getRP(rp) - 1) & 0xffff);
        break;

      // --- RRC ---
      case 0x0f: {
        const bit0 = r.a & 1;
        r.a = ((r.a >> 1) | (bit0 << 7)) & 0xff;
        r.flagCY = bit0 === 1;
        break;
      }

      // --- STAX D ---
      case 0x12:
        this.bus.writeByte(r.de, r.a);
        break;

      // --- RAL (rotate left through carry) ---
      case 0x17: {
        const oldCY = r.flagCY ? 1 : 0;
        r.flagCY = (r.a & 0x80) !== 0;
        r.a = ((r.a << 1) | oldCY) & 0xff;
        break;
      }

      // --- LDAX D ---
      case 0x1a:
        r.a = this.bus.readByte(r.de);
        break;

      // --- RAR (rotate right through carry) ---
      case 0x1f: {
        const oldCY = r.flagCY ? 0x80 : 0;
        r.flagCY = (r.a & 1) !== 0;
        r.a = ((r.a >> 1) | oldCY) & 0xff;
        break;
      }

      // --- SHLD addr ---
      case 0x22: {
        const addr = this.fetchWord();
        this.bus.writeWord(addr, r.hl);
        break;
      }

      // --- DAA ---
      case 0x27: {
        let a = r.a;
        let cy = r.flagCY;
        let correction = 0;

        if (r.flagAC || (a & 0x0f) > 9) {
          correction = 0x06;
        }
        if (cy || a > 0x99 || (a > 0x8f && (a & 0x0f) > 9)) {
          correction |= 0x60;
          cy = true;
        }

        r.flagAC = ((a & 0x0f) + (correction & 0x0f)) > 0x0f;
        a = (a + correction) & 0xff;
        r.a = a;
        r.flagCY = cy;
        r.setSZP(a);
        break;
      }

      // --- LHLD addr ---
      case 0x2a: {
        const addr = this.fetchWord();
        r.hl = this.bus.readWord(addr);
        break;
      }

      // --- CMA ---
      case 0x2f:
        r.a = (~r.a) & 0xff;
        break;

      // --- STA addr ---
      case 0x32: {
        const addr = this.fetchWord();
        this.bus.writeByte(addr, r.a);
        break;
      }

      // --- STC ---
      case 0x37:
        r.flagCY = true;
        break;

      // --- LDA addr ---
      case 0x3a: {
        const addr = this.fetchWord();
        r.a = this.bus.readByte(addr);
        break;
      }

      // --- CMC ---
      case 0x3f:
        r.flagCY = !r.flagCY;
        break;

      // --- MOV dst, src (0x40-0x75, 0x77-0x7F) ---
      case 0x40: case 0x41: case 0x42: case 0x43: case 0x44: case 0x45: case 0x46: case 0x47:
      case 0x48: case 0x49: case 0x4a: case 0x4b: case 0x4c: case 0x4d: case 0x4e: case 0x4f:
      case 0x50: case 0x51: case 0x52: case 0x53: case 0x54: case 0x55: case 0x56: case 0x57:
      case 0x58: case 0x59: case 0x5a: case 0x5b: case 0x5c: case 0x5d: case 0x5e: case 0x5f:
      case 0x60: case 0x61: case 0x62: case 0x63: case 0x64: case 0x65: case 0x66: case 0x67:
      case 0x68: case 0x69: case 0x6a: case 0x6b: case 0x6c: case 0x6d: case 0x6e: case 0x6f:
      case 0x70: case 0x71: case 0x72: case 0x73: case 0x74: case 0x75:       case 0x77:
      case 0x78: case 0x79: case 0x7a: case 0x7b: case 0x7c: case 0x7d: case 0x7e: case 0x7f:
        this.setReg(dst, this.getReg(src));
        break;

      // --- HLT ---
      case 0x76:
        this.halted = true;
        break;

      // --- ADD r ---
      case 0x80: case 0x81: case 0x82: case 0x83:
      case 0x84: case 0x85: case 0x86: case 0x87:
        this.add(this.getReg(src));
        break;

      // --- ADC r ---
      case 0x88: case 0x89: case 0x8a: case 0x8b:
      case 0x8c: case 0x8d: case 0x8e: case 0x8f:
        this.add(this.getReg(src), r.flagCY ? 1 : 0);
        break;

      // --- SUB r ---
      case 0x90: case 0x91: case 0x92: case 0x93:
      case 0x94: case 0x95: case 0x96: case 0x97:
        this.sub(this.getReg(src));
        break;

      // --- SBB r ---
      case 0x98: case 0x99: case 0x9a: case 0x9b:
      case 0x9c: case 0x9d: case 0x9e: case 0x9f:
        this.sub(this.getReg(src), r.flagCY ? 1 : 0);
        break;

      // --- ANA r ---
      case 0xa0: case 0xa1: case 0xa2: case 0xa3:
      case 0xa4: case 0xa5: case 0xa6: case 0xa7:
        this.ana(this.getReg(src));
        break;

      // --- XRA r ---
      case 0xa8: case 0xa9: case 0xaa: case 0xab:
      case 0xac: case 0xad: case 0xae: case 0xaf:
        this.xra(this.getReg(src));
        break;

      // --- ORA r ---
      case 0xb0: case 0xb1: case 0xb2: case 0xb3:
      case 0xb4: case 0xb5: case 0xb6: case 0xb7:
        this.ora(this.getReg(src));
        break;

      // --- CMP r ---
      case 0xb8: case 0xb9: case 0xba: case 0xbb:
      case 0xbc: case 0xbd: case 0xbe: case 0xbf:
        this.cmp(this.getReg(src));
        break;

      // --- Rcc (conditional return) ---
      case 0xc0: case 0xc8: case 0xd0: case 0xd8:
      case 0xe0: case 0xe8: case 0xf0: case 0xf8: {
        if (this.evalCondition(cc)) {
          r.pc = this.popWord();
          tStates = opcodeInfo.tStates;
        } else {
          tStates = opcodeInfo.tStatesNotTaken!;
        }
        break;
      }

      // --- POP rp ---
      case 0xc1: { // POP B
        r.bc = this.popWord();
        break;
      }
      case 0xd1: { // POP D
        r.de = this.popWord();
        break;
      }
      case 0xe1: { // POP H
        r.hl = this.popWord();
        break;
      }
      case 0xf1: { // POP PSW
        r.af = this.popWord();
        break;
      }

      // --- Jcc (conditional jump) ---
      case 0xc2: case 0xca: case 0xd2: case 0xda:
      case 0xe2: case 0xea: case 0xf2: case 0xfa: {
        const addr = this.fetchWord();
        if (this.evalCondition(cc)) {
          r.pc = addr;
        } else if (opcodeInfo.tStatesNotTaken !== undefined) {
          // The 8080 takes its 10 T-states whether it jumps or not; the 8085's table has a shorter count for not.
          tStates = opcodeInfo.tStatesNotTaken;
        }
        break;
      }

      // --- JMP ---
      case 0xc3:
      case 0xcb: // undocumented JMP
        r.pc = this.fetchWord();
        break;

      // --- Ccc (conditional call) ---
      case 0xc4: case 0xcc: case 0xd4: case 0xdc:
      case 0xe4: case 0xec: case 0xf4: case 0xfc: {
        const addr = this.fetchWord();
        if (this.evalCondition(cc)) {
          this.pushWord(r.pc);
          r.pc = addr;
          tStates = opcodeInfo.tStates;
        } else {
          tStates = opcodeInfo.tStatesNotTaken!;
        }
        break;
      }

      // --- PUSH rp ---
      case 0xc5: // PUSH B
        this.pushWord(r.bc);
        break;
      case 0xd5: // PUSH D
        this.pushWord(r.de);
        break;
      case 0xe5: // PUSH H
        this.pushWord(r.hl);
        break;
      case 0xf5: // PUSH PSW
        r.sanitizeFlags();
        this.pushWord(r.af);
        break;

      // --- ADI d8 ---
      case 0xc6:
        this.add(this.fetchByte());
        break;

      // --- RST n ---
      case 0xc7: case 0xcf: case 0xd7: case 0xdf:
      case 0xe7: case 0xef: case 0xf7: case 0xff: {
        const vec = opcode & 0x38; // RST vector: n * 8
        this.pushWord(r.pc);
        r.pc = vec;
        break;
      }

      // --- RET ---
      case 0xc9:
      case 0xd9: // undocumented RET
        r.pc = this.popWord();
        break;

      // --- CALL ---
      case 0xcd:
      case 0xdd: case 0xed: case 0xfd: { // undocumented CALL
        const addr = this.fetchWord();
        this.pushWord(r.pc);
        r.pc = addr;
        break;
      }

      // --- ACI d8 ---
      case 0xce:
        this.add(this.fetchByte(), r.flagCY ? 1 : 0);
        break;

      // --- OUT d8 ---
      case 0xd3: {
        const port = this.fetchByte();
        this.bus.ioWrite(port, r.a);
        break;
      }

      // --- SUI d8 ---
      case 0xd6:
        this.sub(this.fetchByte());
        break;

      // --- IN d8 ---
      case 0xdb: {
        const port = this.fetchByte();
        r.a = this.bus.ioRead(port);
        break;
      }

      // --- SBI d8 ---
      case 0xde:
        this.sub(this.fetchByte(), r.flagCY ? 1 : 0);
        break;

      // --- XTHL ---
      case 0xe3: {
        const lo = this.bus.readByte(r.sp);
        const hi = this.bus.readByte((r.sp + 1) & 0xffff);
        this.bus.writeByte(r.sp, r.l);
        this.bus.writeByte((r.sp + 1) & 0xffff, r.h);
        r.l = lo;
        r.h = hi;
        break;
      }

      // --- ANI d8 ---
      case 0xe6:
        this.ana(this.fetchByte());
        break;

      // --- PCHL ---
      case 0xe9:
        r.pc = r.hl;
        break;

      // --- XCHG ---
      case 0xeb: {
        const tmp = r.de;
        r.de = r.hl;
        r.hl = tmp;
        break;
      }

      // --- XRI d8 ---
      case 0xee:
        this.xra(this.fetchByte());
        break;

      // --- DI ---
      case 0xf3:
        this.interruptEnabled = false;
        this.eiPending = false;
        break;

      // --- ORI d8 ---
      case 0xf6:
        this.ora(this.fetchByte());
        break;

      // --- SPHL ---
      case 0xf9:
        r.sp = r.hl;
        break;

      // --- EI ---
      case 0xfb:
        this.eiPending = true;
        break;

      // --- CPI d8 ---
      case 0xfe:
        this.cmp(this.fetchByte());
        break;

      // --- JP a16 (jump if positive) handled in Jcc block above (0xF2) ---
      // --- CP a16 (call if positive) handled in Ccc block above (0xF4) ---

      default:
        // Treat unknown as NOP
        break;
    }

    return tStates;
  }

  handleInterrupts(): number {
    if (!this.interruptEnabled) {
      return 0;
    }

    if (this.bus.checkInterrupts()) {
      this.interruptEnabled = false;
      this.eiPending = false;
      this.halted = false;

      // 8080 reads an instruction from the data bus during interrupt acknowledge.
      // Typically RST instruction. We simulate by reading from ioRead(0xFF)
      // which conventionally provides the interrupt vector instruction.
      // Default behavior: execute RST 7 (0xFF) if bus just signals interrupt.
      // For a more accurate emulation, the bus would place the instruction byte.
      // Here we use a simple model: push PC and jump to vector 0x38 (RST 7).
      this.pushWord(this.regs.pc);
      this.regs.pc = 0x38;

      return 11;
    }

    return 0;
  }
}
