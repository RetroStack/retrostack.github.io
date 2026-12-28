/**
 * Motorola 6800 CPU Emulator
 *
 * Emulation of the Motorola 6800 processor with its distinctive
 * dual-accumulator (ACCA/ACCB) architecture and memory-mapped I/O. Time is
 * counted by the instruction: `step()` runs one whole instruction and returns
 * the cycles it takes, from the opcode table. Nothing happens between them.
 *
 * Features:
 * - Every opcode of spec.ts (198), each with its instruction's cycle count
 * - Big-endian interrupt vectors (high byte first at $FFF8-$FFFF)
 * - WAI (Wait for Interrupt) with pre-pushed register optimization
 * - SWI (Software Interrupt) for debugger/monitor integration
 * - IRQ and NMI handling with automatic register stacking
 *
 * Note: The 6800 stores 16-bit values and interrupt vectors in big-endian format,
 * unlike the little-endian 6502 and Z80. Use readVector() for correct vector reading.
 */

import type { Bus, CpuComponent } from "@/tools/ide/lib/types/emulator";
import { M6800Registers, FLAG_ALWAYS } from "./registers";
import { M6800ALU } from "./alu";
import { OPCODES, AddrMode } from "./decoder";
import { setNamedRegister, restoreRegisters, stateFlag, type RegisterWidths } from "@/tools/ide/lib/cpu/register-access";

/** Interrupt vector addresses (big-endian storage) */
const VEC_IRQ   = 0xFFF8;
const VEC_SWI   = 0xFFFA;
const VEC_NMI   = 0xFFFC;
const VEC_RESET = 0xFFFE;

export class M6800CPU implements CpuComponent {
  readonly type = "m6800-cpu";

  readonly regs = new M6800Registers();
  readonly alu = new M6800ALU(this.regs);

  halted = false;
  private waiPending = false;

  constructor(
    public readonly id: string,
    private bus: Bus,
  ) {}

  setBus(bus: Bus): void {
    this.bus = bus;
  }

  // --- CpuComponent interface ---

  get pc(): number {
    return this.regs.pc;
  }
  set pc(v: number) {
    this.regs.pc = v & 0xFFFF;
  }

  /**
   * Read a 16-bit big-endian vector from the given address.
   * The 6800 stores vectors in big-endian (high byte at lower address).
   */
  readVector(addr: number): number {
    const hi = this.bus.readByte(addr);
    const lo = this.bus.readByte(addr + 1);
    return (hi << 8) | lo;
  }

  /** Read a big-endian 16-bit word from the instruction stream */
  private readWord16BE(addr: number): number {
    const hi = this.bus.readByte(addr);
    const lo = this.bus.readByte((addr + 1) & 0xFFFF);
    return (hi << 8) | lo;
  }

  reset(): void {
    this.regs.reset();
    this.halted = false;
    this.waiPending = false;
    this.regs.pc = this.readVector(VEC_RESET);
  }

  private static readonly REGISTERS: RegisterWidths = {
    a: 8, b: 8, ccr: 8, ix: 16, sp: 16, pc: 16,
  };

  setRegister(name: string, value: number): boolean {
    const set = setNamedRegister(this.regs, M6800CPU.REGISTERS, name, value);
    // The CCR's top two bits are always 1, as TAP keeps them: written by name they could be cleared.
    this.regs.normalizeCCR();
    return set;
  }

  setState(state: Record<string, unknown>): void {
    restoreRegisters(this.regs, M6800CPU.REGISTERS, state);
    this.regs.normalizeCCR();
    this.halted = stateFlag(state, "halted", this.halted);
    this.waiPending = stateFlag(state, "wai", this.waiPending);
  }

  getState(): Record<string, unknown> {
    return {
      a: this.regs.a,
      b: this.regs.b,
      ix: this.regs.ix,
      sp: this.regs.sp,
      pc: this.regs.pc,
      ccr: this.regs.ccr,
      halted: this.halted,
      wai: this.waiPending,
    };
  }

  // --- Stack operations ---

  private pushByte(value: number): void {
    this.bus.writeByte(this.regs.sp, value & 0xFF);
    this.regs.sp = (this.regs.sp - 1) & 0xFFFF;
  }

  private pullByte(): number {
    this.regs.sp = (this.regs.sp + 1) & 0xFFFF;
    return this.bus.readByte(this.regs.sp);
  }

  private pushWord(value: number): void {
    this.pushByte(value & 0xFF);        // low byte first (pushed at higher address)
    this.pushByte((value >> 8) & 0xFF); // high byte second (pushed at lower address)
  }

  private pullWord(): number {
    const hi = this.pullByte();
    const lo = this.pullByte();
    return (hi << 8) | lo;
  }

  /** Push all registers for interrupt entry */
  private pushAllRegs(): void {
    this.pushWord(this.regs.pc);
    this.pushWord(this.regs.ix);
    this.pushByte(this.regs.a);
    this.pushByte(this.regs.b);
    this.pushByte(this.regs.ccr);
  }

  /** Pull all registers for RTI */
  private pullAllRegs(): void {
    this.regs.ccr = this.pullByte() | FLAG_ALWAYS;
    this.regs.b = this.pullByte();
    this.regs.a = this.pullByte();
    this.regs.ix = this.pullWord();
    this.regs.pc = this.pullWord();
  }

  // --- Addressing mode helpers ---

  private fetchByte(): number {
    const val = this.bus.readByte(this.regs.pc);
    this.regs.pc = (this.regs.pc + 1) & 0xFFFF;
    return val;
  }

  private fetchSignedByte(): number {
    const val = this.fetchByte();
    return val > 127 ? val - 256 : val;
  }

  /** Fetch effective address based on addressing mode */
  private getEffectiveAddr(mode: AddrMode): number {
    switch (mode) {
      case AddrMode.DIR:
        return this.fetchByte();
      case AddrMode.EXT:
        return this.fetchWord();
      case AddrMode.IDX:
        return (this.regs.ix + this.fetchByte()) & 0xFFFF;
      default:
        return 0;
    }
  }

  /** Fetch a 16-bit big-endian word from the instruction stream */
  private fetchWord(): number {
    const hi = this.fetchByte();
    const lo = this.fetchByte();
    return (hi << 8) | lo;
  }

  /** Read operand value based on addressing mode */
  private readOperand8(mode: AddrMode): number {
    if (mode === AddrMode.IMM) {
      return this.fetchByte();
    }
    const addr = this.getEffectiveAddr(mode);
    return this.bus.readByte(addr);
  }

  /** Read 16-bit operand (for CPX, LDS, LDX) */
  private readOperand16(mode: AddrMode): number {
    if (mode === AddrMode.IMM16) {
      return this.fetchWord();
    }
    const addr = this.getEffectiveAddr(mode);
    return this.readWord16BE(addr);
  }

  /** Write 16-bit big-endian to memory */
  private writeWord16BE(addr: number, value: number): void {
    this.bus.writeByte(addr, (value >> 8) & 0xFF);
    this.bus.writeByte((addr + 1) & 0xFFFF, value & 0xFF);
  }

  // --- Branch condition helpers ---

  private branchCondition(mnemonic: string): boolean {
    const r = this.regs;
    switch (mnemonic) {
      case "BRA": return true;
      case "BEQ": return r.flagZ;
      case "BNE": return !r.flagZ;
      case "BCC": return !r.flagC;
      case "BCS": return r.flagC;
      case "BPL": return !r.flagN;
      case "BMI": return r.flagN;
      case "BVC": return !r.flagV;
      case "BVS": return r.flagV;
      case "BGE": return r.flagN === r.flagV;
      case "BLT": return r.flagN !== r.flagV;
      case "BGT": return !r.flagZ && (r.flagN === r.flagV);
      case "BLE": return r.flagZ || (r.flagN !== r.flagV);
      case "BHI": return !r.flagC && !r.flagZ;
      case "BLS": return r.flagC || r.flagZ;
      default: return false;
    }
  }

  // --- Load/Store helpers ---

  private load8(value: number): number {
    this.regs.flagN = (value & 0x80) !== 0;
    this.regs.flagZ = (value & 0xFF) === 0;
    this.regs.flagV = false;
    return value & 0xFF;
  }

  private store8(mode: AddrMode, value: number): void {
    const addr = this.getEffectiveAddr(mode);
    this.bus.writeByte(addr, value & 0xFF);
    this.regs.flagN = (value & 0x80) !== 0;
    this.regs.flagZ = (value & 0xFF) === 0;
    this.regs.flagV = false;
  }

  private load16(value: number): number {
    this.regs.flagN = (value & 0x8000) !== 0;
    this.regs.flagZ = (value & 0xFFFF) === 0;
    this.regs.flagV = false;
    return value & 0xFFFF;
  }

  private store16(mode: AddrMode, value: number): void {
    const addr = this.getEffectiveAddr(mode);
    this.writeWord16BE(addr, value);
    this.regs.flagN = (value & 0x8000) !== 0;
    this.regs.flagZ = (value & 0xFFFF) === 0;
    this.regs.flagV = false;
  }

  // --- Execute one instruction ---

  step(): number {
    if (this.halted) {
      return 1;
    }

    const opcode = this.fetchByte();
    const entry = OPCODES[opcode];
    const { mnemonic, mode, cycles } = entry;

    switch (mnemonic) {
      // --- NOP ---
      case "NOP":
        break;

      // --- Flag control ---
      case "TAP":
        this.regs.ccr = (this.regs.a | FLAG_ALWAYS) & 0xFF;
        break;
      case "TPA":
        this.regs.a = this.regs.ccr;
        break;
      case "CLC": this.regs.flagC = false; break;
      case "SEC": this.regs.flagC = true;  break;
      case "CLV": this.regs.flagV = false; break;
      case "SEV": this.regs.flagV = true;  break;
      case "CLI": this.regs.flagI = false; break;
      case "SEI": this.regs.flagI = true;  break;

      // --- Transfer / Accumulator ---
      case "TAB":
        this.regs.b = this.regs.a;
        this.regs.flagN = (this.regs.b & 0x80) !== 0;
        this.regs.flagZ = this.regs.b === 0;
        this.regs.flagV = false;
        break;
      case "TBA":
        this.regs.a = this.regs.b;
        this.regs.flagN = (this.regs.a & 0x80) !== 0;
        this.regs.flagZ = this.regs.a === 0;
        this.regs.flagV = false;
        break;
      case "ABA":
        this.regs.a = this.alu.add8(this.regs.a, this.regs.b);
        break;
      case "SBA":
        this.regs.a = this.alu.sub8(this.regs.a, this.regs.b);
        break;
      case "CBA":
        this.alu.cmp8(this.regs.a, this.regs.b);
        break;

      // --- Index/Stack transfers ---
      case "INX":
        this.regs.ix = this.alu.add16(this.regs.ix, 1);
        break;
      case "DEX":
        this.regs.ix = this.alu.add16(this.regs.ix, -1);
        break;
      case "INS":
        this.regs.sp = (this.regs.sp + 1) & 0xFFFF;
        break;
      case "DES":
        this.regs.sp = (this.regs.sp - 1) & 0xFFFF;
        break;
      case "TSX":
        this.regs.ix = (this.regs.sp + 1) & 0xFFFF;
        break;
      case "TXS":
        this.regs.sp = (this.regs.ix - 1) & 0xFFFF;
        break;

      // --- Stack operations ---
      case "PSHA": this.pushByte(this.regs.a); break;
      case "PSHB": this.pushByte(this.regs.b); break;
      case "PULA": this.regs.a = this.pullByte(); break;
      case "PULB": this.regs.b = this.pullByte(); break;

      // --- DAA ---
      case "DAA":
        this.alu.daa();
        break;

      // --- Branches ---
      case "BRA": case "BEQ": case "BNE": case "BCC": case "BCS":
      case "BPL": case "BMI": case "BVC": case "BVS": case "BGE":
      case "BLT": case "BGT": case "BLE": case "BHI": case "BLS": {
        const offset = this.fetchSignedByte();
        if (this.branchCondition(mnemonic)) {
          this.regs.pc = (this.regs.pc + offset) & 0xFFFF;
        }
        break;
      }
      case "BSR": {
        const offset = this.fetchSignedByte();
        this.pushWord(this.regs.pc);
        this.regs.pc = (this.regs.pc + offset) & 0xFFFF;
        break;
      }

      // --- Jump/Call ---
      case "JMP": {
        if (mode === AddrMode.IDX) {
          const addr = (this.regs.ix + this.fetchByte()) & 0xFFFF;
          this.regs.pc = addr;
        } else {
          // Extended
          this.regs.pc = this.fetchWord();
        }
        break;
      }
      case "JSR": {
        const addr = this.getEffectiveAddr(mode);
        this.pushWord(this.regs.pc);
        this.regs.pc = addr;
        break;
      }
      case "RTS":
        this.regs.pc = this.pullWord();
        break;
      case "RTI":
        this.pullAllRegs();
        break;

      // --- SWI ---
      case "SWI":
        this.pushAllRegs();
        this.regs.flagI = true;
        this.regs.pc = this.readVector(VEC_SWI);
        break;

      // --- WAI ---
      case "WAI":
        this.pushAllRegs();
        this.waiPending = true;
        this.halted = true;
        break;

      // --- Accumulator A unary ---
      case "NEGA": this.regs.a = this.alu.neg8(this.regs.a); break;
      case "COMA": this.regs.a = this.alu.com8(this.regs.a); break;
      case "LSRA": this.regs.a = this.alu.lsr8(this.regs.a); break;
      case "RORA": this.regs.a = this.alu.ror8(this.regs.a); break;
      case "ASRA": this.regs.a = this.alu.asr8(this.regs.a); break;
      case "ASLA": this.regs.a = this.alu.asl8(this.regs.a); break;
      case "ROLA": this.regs.a = this.alu.rol8(this.regs.a); break;
      case "DECA": this.regs.a = this.alu.dec8(this.regs.a); break;
      case "INCA": this.regs.a = this.alu.inc8(this.regs.a); break;
      case "TSTA": this.alu.tst8(this.regs.a); break;
      case "CLRA": this.regs.a = this.alu.clr(); break;

      // --- Accumulator B unary ---
      case "NEGB": this.regs.b = this.alu.neg8(this.regs.b); break;
      case "COMB": this.regs.b = this.alu.com8(this.regs.b); break;
      case "LSRB": this.regs.b = this.alu.lsr8(this.regs.b); break;
      case "RORB": this.regs.b = this.alu.ror8(this.regs.b); break;
      case "ASRB": this.regs.b = this.alu.asr8(this.regs.b); break;
      case "ASLB": this.regs.b = this.alu.asl8(this.regs.b); break;
      case "ROLB": this.regs.b = this.alu.rol8(this.regs.b); break;
      case "DECB": this.regs.b = this.alu.dec8(this.regs.b); break;
      case "INCB": this.regs.b = this.alu.inc8(this.regs.b); break;
      case "TSTB": this.alu.tst8(this.regs.b); break;
      case "CLRB": this.regs.b = this.alu.clr(); break;

      // --- Memory read-modify-write (indexed and extended) ---
      case "NEG": {
        const addr = this.getEffectiveAddr(mode);
        this.bus.writeByte(addr, this.alu.neg8(this.bus.readByte(addr)));
        break;
      }
      case "COM": {
        const addr = this.getEffectiveAddr(mode);
        this.bus.writeByte(addr, this.alu.com8(this.bus.readByte(addr)));
        break;
      }
      case "LSR": {
        const addr = this.getEffectiveAddr(mode);
        this.bus.writeByte(addr, this.alu.lsr8(this.bus.readByte(addr)));
        break;
      }
      case "ROR": {
        const addr = this.getEffectiveAddr(mode);
        this.bus.writeByte(addr, this.alu.ror8(this.bus.readByte(addr)));
        break;
      }
      case "ASR": {
        const addr = this.getEffectiveAddr(mode);
        this.bus.writeByte(addr, this.alu.asr8(this.bus.readByte(addr)));
        break;
      }
      case "ASL": {
        const addr = this.getEffectiveAddr(mode);
        this.bus.writeByte(addr, this.alu.asl8(this.bus.readByte(addr)));
        break;
      }
      case "ROL": {
        const addr = this.getEffectiveAddr(mode);
        this.bus.writeByte(addr, this.alu.rol8(this.bus.readByte(addr)));
        break;
      }
      case "DEC": {
        const addr = this.getEffectiveAddr(mode);
        this.bus.writeByte(addr, this.alu.dec8(this.bus.readByte(addr)));
        break;
      }
      case "INC": {
        const addr = this.getEffectiveAddr(mode);
        this.bus.writeByte(addr, this.alu.inc8(this.bus.readByte(addr)));
        break;
      }
      case "TST": {
        const addr = this.getEffectiveAddr(mode);
        this.alu.tst8(this.bus.readByte(addr));
        break;
      }
      case "CLR": {
        const addr = this.getEffectiveAddr(mode);
        this.bus.writeByte(addr, this.alu.clr());
        break;
      }

      // --- Accumulator A arithmetic/logic (IMM, DIR, IDX, EXT) ---
      case "LDAA": this.regs.a = this.load8(this.readOperand8(mode)); break;
      case "STAA": this.store8(mode, this.regs.a); break;
      case "ADDA": this.regs.a = this.alu.add8(this.regs.a, this.readOperand8(mode)); break;
      case "ADCA": this.regs.a = this.alu.adc8(this.regs.a, this.readOperand8(mode)); break;
      case "SUBA": this.regs.a = this.alu.sub8(this.regs.a, this.readOperand8(mode)); break;
      case "SBCA": this.regs.a = this.alu.sbc8(this.regs.a, this.readOperand8(mode)); break;
      case "ANDA": this.regs.a = this.alu.and8(this.regs.a, this.readOperand8(mode)); break;
      case "ORAA": this.regs.a = this.alu.ora8(this.regs.a, this.readOperand8(mode)); break;
      case "EORA": this.regs.a = this.alu.eor8(this.regs.a, this.readOperand8(mode)); break;
      case "CMPA": this.alu.cmp8(this.regs.a, this.readOperand8(mode)); break;
      case "BITA": this.alu.bit8(this.regs.a, this.readOperand8(mode)); break;

      // --- Accumulator B arithmetic/logic (IMM, DIR, IDX, EXT) ---
      case "LDAB": this.regs.b = this.load8(this.readOperand8(mode)); break;
      case "STAB": this.store8(mode, this.regs.b); break;
      case "ADDB": this.regs.b = this.alu.add8(this.regs.b, this.readOperand8(mode)); break;
      case "ADCB": this.regs.b = this.alu.adc8(this.regs.b, this.readOperand8(mode)); break;
      case "SUBB": this.regs.b = this.alu.sub8(this.regs.b, this.readOperand8(mode)); break;
      case "SBCB": this.regs.b = this.alu.sbc8(this.regs.b, this.readOperand8(mode)); break;
      case "ANDB": this.regs.b = this.alu.and8(this.regs.b, this.readOperand8(mode)); break;
      case "ORAB": this.regs.b = this.alu.ora8(this.regs.b, this.readOperand8(mode)); break;
      case "EORB": this.regs.b = this.alu.eor8(this.regs.b, this.readOperand8(mode)); break;
      case "CMPB": this.alu.cmp8(this.regs.b, this.readOperand8(mode)); break;
      case "BITB": this.alu.bit8(this.regs.b, this.readOperand8(mode)); break;

      // --- 16-bit load/store ---
      case "LDS": this.regs.sp = this.load16(this.readOperand16(mode)); break;
      case "STS": this.store16(mode, this.regs.sp); break;
      case "LDX": this.regs.ix = this.load16(this.readOperand16(mode)); break;
      case "STX": this.store16(mode, this.regs.ix); break;

      // --- CPX ---
      case "CPX":
        this.alu.cpx(this.regs.ix, this.readOperand16(mode));
        break;

      // --- Illegal / unimplemented ---
      case "ILL":
      default:
        // Treat as NOP
        break;
    }

    return cycles;
  }

  // --- Interrupt handling ---

  handleInterrupts(): number {
    // Check NMI first (higher priority)
    if (this.bus.checkNmi()) {
      if (this.waiPending) {
        // Registers already pushed by WAI
        this.waiPending = false;
        this.halted = false;
      } else {
        this.pushAllRegs();
      }
      this.regs.flagI = true;
      this.regs.pc = this.readVector(VEC_NMI);
      return 12;
    }

    // Check IRQ (maskable). A masked IRQ leaves a WAI waiting: nothing is done and it stays halted.
    if (this.bus.checkInterrupts()) {
      if (!this.regs.flagI) {
        if (this.waiPending) {
          // Registers already pushed by WAI
          this.waiPending = false;
          this.halted = false;
        } else {
          this.pushAllRegs();
        }
        this.regs.flagI = true;
        this.regs.pc = this.readVector(VEC_IRQ);
        return 12;
      }
    }

    return 0;
  }
}
