/**
 * MOS 6502 / 6510 CPU Emulator
 *
 * Cycle-accurate emulation of the MOS 6502 and 6510 processors. Supports all
 * 56 official instructions across 13 addressing modes with correct cycle counts
 * including page-crossing penalties.
 *
 * Features:
 * - BCD arithmetic (decimal mode) with NMOS flag behavior
 * - 6510 variant with I/O port at addresses $00-$01 for C64 bank switching
 * - IRQ (level-sensitive, maskable), NMI (edge-triggered), BRK, and RESET
 * - JMP indirect page-boundary wrapping bug (matches real hardware)
 *
 * Usage: Instantiate with an id, Bus reference, and variant ("6502" or "6510").
 */

import type { Bus, CpuComponent } from "@/tools/ide/lib/types/emulator";
import { M6502Registers, FLAG_U, FLAG_B } from "./registers";
import { M6502ALU } from "./alu";
import { AddressingMode, OPCODE_TABLE } from "./decoder";
import {
  setNamedRegister, restoreRegisters, stateFlag, stateNumber, type RegisterWidths,
} from "@/tools/ide/lib/cpu/register-access";

export class M6502 implements CpuComponent {
  readonly id: string;
  readonly type = "m6502-cpu";
  readonly variant: "6502" | "6510";

  readonly regs = new M6502Registers();
  private readonly alu = new M6502ALU(this.regs);
  private bus: Bus;

  halted = false;

  // 6510 I/O port
  private ioDirection: number = 0;  // 0x00: Data Direction Register
  private ioPort: number = 0;       // 0x01: Port data

  constructor(id: string, bus: Bus, variant: "6502" | "6510" = "6502") {
    this.id = id;
    this.bus = bus;
    this.variant = variant;
  }

  setBus(bus: Bus): void {
    this.bus = bus;
  }

  private static readonly REGISTERS: RegisterWidths = {
    a: 8, x: 8, y: 8, sp: 8, p: 8, pc: 16,
  };

  setRegister(name: string, value: number): boolean {
    // The 6510's port is addressable as a register too — it is what the PLA reads, and
    // being able to poke it from the debugger is how you bank the C64 by hand.
    const key = name.toLowerCase();
    if (this.variant === "6510" && (key === "iodirection" || key === "ioport")) {
      return this.writePort(key === "iodirection" ? 0x00 : 0x01, value);
    }
    return setNamedRegister(this.regs, M6502.REGISTERS, name, value);
  }

  setState(state: Record<string, unknown>): void {
    restoreRegisters(this.regs, M6502.REGISTERS, state);
    this.halted = stateFlag(state, "halted", this.halted);
    if (this.variant === "6510") {
      this.ioDirection = stateNumber(state, "ioDirection", this.ioDirection) & 0xFF;
      this.ioPort = stateNumber(state, "ioPort", this.ioPort) & 0xFF;
    }
  }

  // --- 6510 built-in I/O port ($00 direction, $01 data) ---
  //
  // The CPU intercepts its own accesses below, so these exist for everything else: the
  // C64's PLA reads the lines to decide what is banked in, and a debugger reading $00/$01
  // through the bus needs to see the port rather than the RAM underneath it.

  /** Port register read, or undefined if this is not a 6510 / not a port address. */
  readPort(address: number): number | undefined {
    if (this.variant !== "6510") return undefined;
    if (address === 0x00) return this.ioDirection;
    if (address === 0x01) return this.ioPort;
    return undefined;
  }

  /** Port register write. Returns whether it was handled. */
  writePort(address: number, value: number): boolean {
    if (this.variant !== "6510") return false;
    if (address === 0x00) { this.ioDirection = value & 0xFF; return true; }
    if (address === 0x01) { this.ioPort = value & 0xFF; return true; }
    return false;
  }

  /**
   * Effective state of the port pins.
   *
   * A bit configured as an input reads as high: the C64 pulls P0-P2 up, which is why
   * writing $01 alone changes nothing until the direction register at $00 has made those
   * lines outputs — the KERNAL's `LDA #$2F / STA $00` before `LDA #$37 / STA $01`.
   */
  getPortLines(): number {
    return ((this.ioPort & this.ioDirection) | (~this.ioDirection & 0xFF)) & 0xFF;
  }

  get pc(): number {
    return this.regs.pc;
  }
  set pc(v: number) {
    this.regs.pc = v & 0xFFFF;
  }

  // --- Memory access (with 6510 I/O port interception) ---

  private readByte(address: number): number {
    address = address & 0xFFFF;
    if (this.variant === "6510") {
      if (address === 0x00) return this.ioDirection;
      if (address === 0x01) return this.ioPort;
    }
    return this.bus.readByte(address);
  }

  private writeByte(address: number, value: number): void {
    address = address & 0xFFFF;
    value = value & 0xFF;
    if (this.variant === "6510") {
      if (address === 0x00) {
        this.ioDirection = value;
        return;
      }
      if (address === 0x01) {
        this.ioPort = value;
        return;
      }
    }
    this.bus.writeByte(address, value);
  }

  private readWord(address: number): number {
    const lo = this.readByte(address);
    const hi = this.readByte((address + 1) & 0xFFFF);
    return (hi << 8) | lo;
  }

  /** Read a word with the 6502's indirect JMP page-wrapping bug. */
  private readWordBug(address: number): number {
    const lo = this.readByte(address);
    // High byte wraps within the same page
    const hiAddr = (address & 0xFF00) | ((address + 1) & 0x00FF);
    const hi = this.readByte(hiAddr);
    return (hi << 8) | lo;
  }

  // --- Fetch helpers ---

  private fetchByte(): number {
    const value = this.readByte(this.regs.pc);
    this.regs.pc = (this.regs.pc + 1) & 0xFFFF;
    return value;
  }

  private fetchWord(): number {
    const lo = this.fetchByte();
    const hi = this.fetchByte();
    return (hi << 8) | lo;
  }

  // --- Stack operations ---

  private pushByte(value: number): void {
    this.writeByte(0x0100 | this.regs.sp, value & 0xFF);
    this.regs.sp = (this.regs.sp - 1) & 0xFF;
  }

  private pullByte(): number {
    this.regs.sp = (this.regs.sp + 1) & 0xFF;
    return this.readByte(0x0100 | this.regs.sp);
  }

  private pushWord(value: number): void {
    this.pushByte((value >> 8) & 0xFF); // high byte first
    this.pushByte(value & 0xFF);
  }

  private pullWord(): number {
    const lo = this.pullByte();
    const hi = this.pullByte();
    return (hi << 8) | lo;
  }

  // --- Address resolution ---

  /**
   * Resolve the effective address for the current instruction's addressing mode.
   * Returns [address, pageCrossed].
   * For Immediate mode, address points to the operand in the instruction stream.
   * For Accumulator/Implied, address is -1 (not used).
   */
  private resolveAddress(mode: AddressingMode): [number, boolean] {
    switch (mode) {
      case AddressingMode.Implied:
      case AddressingMode.Accumulator:
        return [-1, false];

      case AddressingMode.Immediate: {
        const addr = this.regs.pc;
        this.regs.pc = (this.regs.pc + 1) & 0xFFFF;
        return [addr, false];
      }

      case AddressingMode.ZeroPage:
        return [this.fetchByte(), false];

      case AddressingMode.ZeroPageX:
        return [(this.fetchByte() + this.regs.x) & 0xFF, false];

      case AddressingMode.ZeroPageY:
        return [(this.fetchByte() + this.regs.y) & 0xFF, false];

      case AddressingMode.Absolute:
        return [this.fetchWord(), false];

      case AddressingMode.AbsoluteX: {
        const base = this.fetchWord();
        const addr = (base + this.regs.x) & 0xFFFF;
        const crossed = (base & 0xFF00) !== (addr & 0xFF00);
        return [addr, crossed];
      }

      case AddressingMode.AbsoluteY: {
        const base = this.fetchWord();
        const addr = (base + this.regs.y) & 0xFFFF;
        const crossed = (base & 0xFF00) !== (addr & 0xFF00);
        return [addr, crossed];
      }

      case AddressingMode.Indirect: {
        const ptr = this.fetchWord();
        return [this.readWordBug(ptr), false];
      }

      case AddressingMode.IndirectX: {
        const zpAddr = (this.fetchByte() + this.regs.x) & 0xFF;
        const lo = this.readByte(zpAddr);
        const hi = this.readByte((zpAddr + 1) & 0xFF);
        return [(hi << 8) | lo, false];
      }

      case AddressingMode.IndirectY: {
        const zpAddr = this.fetchByte();
        const lo = this.readByte(zpAddr);
        const hi = this.readByte((zpAddr + 1) & 0xFF);
        const base = (hi << 8) | lo;
        const addr = (base + this.regs.y) & 0xFFFF;
        const crossed = (base & 0xFF00) !== (addr & 0xFF00);
        return [addr, crossed];
      }

      case AddressingMode.Relative: {
        let offset = this.fetchByte();
        if (offset & 0x80) offset -= 256; // sign extend
        return [offset, false]; // caller uses offset, not absolute address
      }
    }
  }

  // --- Main step ---

  step(): number {
    if (this.halted) return 1;

    const opcode = this.fetchByte();
    const entry = OPCODE_TABLE[opcode];
    const { mnemonic, mode, cycles } = entry;

    const [addr, pageCrossed] = this.resolveAddress(mode);
    let extraCycles = 0;

    switch (mnemonic) {
      // --- Load ---
      case "LDA": {
        this.regs.a = this.readByte(addr);
        this.regs.setNZ(this.regs.a);
        if (pageCrossed) extraCycles = 1;
        break;
      }
      case "LDX": {
        this.regs.x = this.readByte(addr);
        this.regs.setNZ(this.regs.x);
        if (pageCrossed) extraCycles = 1;
        break;
      }
      case "LDY": {
        this.regs.y = this.readByte(addr);
        this.regs.setNZ(this.regs.y);
        if (pageCrossed) extraCycles = 1;
        break;
      }

      // --- Store ---
      case "STA":
        this.writeByte(addr, this.regs.a);
        break;
      case "STX":
        this.writeByte(addr, this.regs.x);
        break;
      case "STY":
        this.writeByte(addr, this.regs.y);
        break;

      // --- Transfer ---
      case "TAX":
        this.regs.x = this.regs.a;
        this.regs.setNZ(this.regs.x);
        break;
      case "TAY":
        this.regs.y = this.regs.a;
        this.regs.setNZ(this.regs.y);
        break;
      case "TXA":
        this.regs.a = this.regs.x;
        this.regs.setNZ(this.regs.a);
        break;
      case "TYA":
        this.regs.a = this.regs.y;
        this.regs.setNZ(this.regs.a);
        break;
      case "TSX":
        this.regs.x = this.regs.sp;
        this.regs.setNZ(this.regs.x);
        break;
      case "TXS":
        this.regs.sp = this.regs.x;
        break;

      // --- Stack ---
      case "PHA":
        this.pushByte(this.regs.a);
        break;
      case "PHP":
        this.pushByte(this.regs.pushP(true)); // B and U set when pushed by PHP
        break;
      case "PLA":
        this.regs.a = this.pullByte();
        this.regs.setNZ(this.regs.a);
        break;
      case "PLP":
        this.regs.pullP(this.pullByte());
        break;

      // --- Arithmetic ---
      case "ADC": {
        const operand = this.readByte(addr);
        this.regs.a = this.alu.adc(this.regs.a, operand);
        if (pageCrossed) extraCycles = 1;
        break;
      }
      case "SBC": {
        const operand = this.readByte(addr);
        this.regs.a = this.alu.sbc(this.regs.a, operand);
        if (pageCrossed) extraCycles = 1;
        break;
      }

      // --- INC/DEC memory ---
      case "INC":
        this.modify(addr, (val) => this.alu.inc(val));
        break;
      case "DEC":
        this.modify(addr, (val) => this.alu.dec(val));
        break;
      case "INX":
        this.regs.x = this.alu.inc(this.regs.x);
        break;
      case "INY":
        this.regs.y = this.alu.inc(this.regs.y);
        break;
      case "DEX":
        this.regs.x = this.alu.dec(this.regs.x);
        break;
      case "DEY":
        this.regs.y = this.alu.dec(this.regs.y);
        break;

      // --- Logic ---
      case "AND": {
        this.regs.a = this.alu.and(this.readByte(addr));
        if (pageCrossed) extraCycles = 1;
        break;
      }
      case "ORA": {
        this.regs.a = this.alu.ora(this.readByte(addr));
        if (pageCrossed) extraCycles = 1;
        break;
      }
      case "EOR": {
        this.regs.a = this.alu.eor(this.readByte(addr));
        if (pageCrossed) extraCycles = 1;
        break;
      }

      // --- Shifts (accumulator or memory) ---
      case "ASL": {
        if (mode === AddressingMode.Accumulator) {
          this.regs.a = this.alu.asl(this.regs.a);
        } else {
          this.modify(addr, (val) => this.alu.asl(val));
        }
        break;
      }
      case "LSR": {
        if (mode === AddressingMode.Accumulator) {
          this.regs.a = this.alu.lsr(this.regs.a);
        } else {
          this.modify(addr, (val) => this.alu.lsr(val));
        }
        break;
      }
      case "ROL": {
        if (mode === AddressingMode.Accumulator) {
          this.regs.a = this.alu.rol(this.regs.a);
        } else {
          this.modify(addr, (val) => this.alu.rol(val));
        }
        break;
      }
      case "ROR": {
        if (mode === AddressingMode.Accumulator) {
          this.regs.a = this.alu.ror(this.regs.a);
        } else {
          this.modify(addr, (val) => this.alu.ror(val));
        }
        break;
      }

      // --- Compare ---
      case "CMP": {
        this.alu.cmp(this.regs.a, this.readByte(addr));
        if (pageCrossed) extraCycles = 1;
        break;
      }
      case "CPX":
        this.alu.cmp(this.regs.x, this.readByte(addr));
        break;
      case "CPY":
        this.alu.cmp(this.regs.y, this.readByte(addr));
        break;

      // --- Branch ---
      case "BCC":
      case "BCS":
      case "BEQ":
      case "BNE":
      case "BMI":
      case "BPL":
      case "BVC":
      case "BVS": {
        const taken = this.branchCondition(mnemonic);
        if (taken) {
          const oldPC = this.regs.pc;
          this.regs.pc = (this.regs.pc + addr) & 0xFFFF; // addr is signed offset
          extraCycles = 1;
          if ((oldPC & 0xFF00) !== (this.regs.pc & 0xFF00)) {
            extraCycles = 2;
          }
        }
        break;
      }

      // --- Jump ---
      case "JMP":
        this.regs.pc = addr;
        break;

      case "JSR":
        // Push address of last byte of JSR instruction (PC - 1)
        this.pushWord((this.regs.pc - 1) & 0xFFFF);
        this.regs.pc = addr;
        break;

      case "RTS": {
        const retAddr = this.pullWord();
        this.regs.pc = (retAddr + 1) & 0xFFFF;
        break;
      }

      case "RTI": {
        this.regs.pullP(this.pullByte());
        this.regs.pc = this.pullWord();
        break;
      }

      // --- BIT test ---
      case "BIT":
        this.alu.bit(this.readByte(addr));
        break;

      // --- Flag instructions ---
      case "CLC":
        this.regs.flagC = false;
        break;
      case "SEC":
        this.regs.flagC = true;
        break;
      case "CLD":
        this.regs.flagD = false;
        break;
      case "SED":
        this.regs.flagD = true;
        break;
      case "CLI":
        this.regs.flagI = false;
        break;
      case "SEI":
        this.regs.flagI = true;
        break;
      case "CLV":
        this.regs.flagV = false;
        break;

      // --- System ---
      case "BRK": {
        // BRK pushes PC+1 (the byte after the padding byte, which fetchByte already skipped past the opcode)
        // PC is already pointing at the padding byte; we skip it
        this.regs.pc = (this.regs.pc + 1) & 0xFFFF;
        this.pushWord(this.regs.pc);
        this.pushByte(this.regs.pushP(true)); // B=1 for BRK
        this.regs.flagI = true;
        this.regs.pc = this.readWord(0xFFFE);
        break;
      }

      case "NOP":
        if (pageCrossed) extraCycles = 1;
        break;

      // The unofficial opcodes that only read: like the loads they are made of,
      // a cycle more across a page. What they load is not carried out.
      case "LAX":
      case "LAS":
        if (pageCrossed) extraCycles = 1;
        break;

      // Locks the processor up. Nothing but RESET brings it back.
      case "JAM":
        this.halted = true;
        break;

      default:
        // The other unofficial opcodes: stepped past by their true length and
        // cycles, and not carried out.
        break;
    }

    return cycles + extraCycles;
  }

  private branchCondition(mnemonic: string): boolean {
    switch (mnemonic) {
      case "BCC": return !this.regs.flagC;
      case "BCS": return this.regs.flagC;
      case "BEQ": return this.regs.flagZ;
      case "BNE": return !this.regs.flagZ;
      case "BMI": return this.regs.flagN;
      case "BPL": return !this.regs.flagN;
      case "BVC": return !this.regs.flagV;
      case "BVS": return this.regs.flagV;
      default: return false;
    }
  }

  /**
   * Change a byte of memory, as INC, DEC and the shifts do. The NMOS part
   * writes twice: the byte as it was, while it works the new one out, and
   * then the new one. To memory the first write is nothing. To a register
   * that is cleared by writing a one to it, it is the write that counts:
   * `ASL $D019` acknowledges the C64's raster interrupt by it.
   */
  private modify(addr: number, change: (value: number) => number): void {
    const value = this.readByte(addr);
    this.writeByte(addr, value);
    this.writeByte(addr, change(value));
  }

  // --- Interrupts ---

  handleInterrupts(): number {
    // A 6502 stops only on a JAM, and then it answers no interrupt at all.
    if (this.halted) return 0;

    // NMI (edge-triggered, highest priority)
    if (this.bus.checkNmi()) {
      return this.triggerNmi();
    }

    // IRQ (level-sensitive, masked by I flag). The flag is asked first: a
    // source that is asked may take it that it has been answered, and one
    // asked while the flag was set lost its interrupt.
    if (!this.regs.flagI && this.bus.checkInterrupts()) {
      return this.triggerIrq();
    }

    return 0;
  }

  triggerNmi(): number {
    this.halted = false;
    this.pushWord(this.regs.pc);
    this.pushByte(this.regs.pushP(false)); // B=0 for hardware interrupt
    this.regs.flagI = true;
    this.regs.pc = this.readWord(0xFFFA);
    return 7;
  }

  private triggerIrq(): number {
    this.halted = false;
    this.pushWord(this.regs.pc);
    this.pushByte(this.regs.pushP(false)); // B=0 for hardware interrupt
    this.regs.flagI = true;
    this.regs.pc = this.readWord(0xFFFE);
    return 7;
  }

  // --- Reset ---

  reset(): void {
    this.regs.reset();
    // The port first: RESET makes its lines inputs, and on a 6510 that is what
    // puts the KERNAL back at $FFFC. Read before this, the vector came from
    // whatever was banked in - the RAM under the KERNAL, if it was banked out.
    this.ioDirection = 0;
    this.ioPort = 0;
    this.regs.pc = this.readWord(0xFFFC);
    this.halted = false;
  }

  // --- BusComponent interface ---

  read(_address: number): number | undefined {
    return undefined; // CPU doesn't respond to bus reads
  }

  write(_address: number, _value: number): boolean {
    return false;
  }

  getState(): Record<string, unknown> {
    return {
      a: this.regs.a,
      x: this.regs.x,
      y: this.regs.y,
      sp: this.regs.sp,
      pc: this.regs.pc,
      p: this.regs.p,
      halted: this.halted,
      variant: this.variant,
      flags: {
        N: this.regs.flagN,
        V: this.regs.flagV,
        D: this.regs.flagD,
        I: this.regs.flagI,
        Z: this.regs.flagZ,
        C: this.regs.flagC,
      },
      ...(this.variant === "6510" ? {
        ioDirection: this.ioDirection,
        ioPort: this.ioPort,
      } : {}),
    };
  }
}
