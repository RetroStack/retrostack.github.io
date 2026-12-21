/**
 * Intel 8085 CPU Emulator
 *
 * Extends the 8080 emulator with 8085-specific features:
 * - RIM (Read Interrupt Mask) and SIM (Set Interrupt Mask) instructions
 * - Additional interrupt lines: RST 5.5, RST 6.5, RST 7.5, TRAP
 * - SID/SOD serial I/O pins accessible via RIM/SIM
 * - Priority-based interrupt handling (TRAP > RST 7.5 > 6.5 > 5.5 > INTR)
 */

import type { Bus } from "@/tools/ide/lib/types/emulator";
import { I8080 } from "@/tools/ide/lib/cpu/i8080/emulator";
import { OPCODES_8085 } from "@/tools/ide/lib/cpu/i8085/decoder";
import { stateFlag } from "@/tools/ide/lib/cpu/register-access";

/** Interrupt vectors */
const TRAP_VECTOR  = 0x0024;
const RST55_VECTOR = 0x002c;
const RST65_VECTOR = 0x0034;
const RST75_VECTOR = 0x003c;

export class I8085 extends I8080 {
  override readonly type = "i8085-cpu";
  protected override readonly opcodes = OPCODES_8085;

  // --- 8085-specific interrupt state ---

  /** Interrupt masks: true = masked (disabled) */
  mask55: boolean = true;
  mask65: boolean = true;
  mask75: boolean = true;

  /** Pending interrupt levels (active-high) */
  pending55: boolean = false;
  pending65: boolean = false;
  /** RST 7.5 is edge-triggered and latched */
  latch75: boolean = false;

  /** TRAP pending (non-maskable, edge-triggered) */
  trapPending: boolean = false;
  /** Previous TRAP pin state for edge detection */
  private trapPrevState: boolean = false;

  /** Serial Input Data (SID pin) */
  sid: boolean = false;
  /** Serial Output Data (SOD pin) */
  sod: boolean = false;

  constructor(id: string, bus: Bus) {
    super(id, bus);
  }

  override reset(): void {
    super.reset();
    this.mask55 = true;
    this.mask65 = true;
    this.mask75 = true;
    this.pending55 = false;
    this.pending65 = false;
    this.latch75 = false;
    this.trapPending = false;
    this.trapPrevState = false;
    this.sid = false;
    this.sod = false;
  }

  override setState(state: Record<string, unknown>): void {
    super.setState(state);
    // The 8085's interrupt masks and serial pins are part of its state too — inheriting
    // the 8080's setState alone would restore a savestate with every mask reset.
    this.mask55 = stateFlag(state, "mask55", this.mask55);
    this.mask65 = stateFlag(state, "mask65", this.mask65);
    this.mask75 = stateFlag(state, "mask75", this.mask75);
    this.pending55 = stateFlag(state, "pending55", this.pending55);
    this.pending65 = stateFlag(state, "pending65", this.pending65);
    this.latch75 = stateFlag(state, "latch75", this.latch75);
    this.trapPending = stateFlag(state, "trapPending", this.trapPending);
    this.sid = stateFlag(state, "sid", this.sid);
    this.sod = stateFlag(state, "sod", this.sod);
  }

  /**
   * AND, as the 8085 does it: the auxiliary carry is set, whatever the
   * operands. The 8080's rule, the OR of their bit 3, was inherited with the
   * rest, and a DAA after an ANI went by it.
   */
  protected override ana(value: number): void {
    super.ana(value);
    this.regs.flagAC = true;
  }

  override getState(): Record<string, unknown> {
    return {
      ...super.getState(),
      mask55: this.mask55,
      mask65: this.mask65,
      mask75: this.mask75,
      pending55: this.pending55,
      pending65: this.pending65,
      latch75: this.latch75,
      trapPending: this.trapPending,
      sid: this.sid,
      sod: this.sod,
    };
  }

  // --- 8085 interrupt input methods ---

  /** Assert RST 5.5 level */
  setRst55(active: boolean): void {
    this.pending55 = active;
  }

  /** Assert RST 6.5 level */
  setRst65(active: boolean): void {
    this.pending65 = active;
  }

  /** Rising edge on RST 7.5 sets the latch */
  setRst75(active: boolean): void {
    if (active) {
      this.latch75 = true;
    }
  }

  /** Assert TRAP (non-maskable) */
  setTrap(active: boolean): void {
    // Edge-triggered: only fires on rising edge
    if (active && !this.trapPrevState) {
      this.trapPending = true;
    }
    this.trapPrevState = active;
  }

  // --- RIM / SIM execution ---

  /** Execute RIM: Read Interrupt Mask into A */
  protected executeRIM(): void {
    const r = this.regs;
    let result = 0;

    // Bit 7: SID
    if (this.sid) result |= 0x80;
    // Bit 6: I7.5 pending (latched)
    if (this.latch75) result |= 0x40;
    // Bit 5: I6.5 pending
    if (this.pending65) result |= 0x20;
    // Bit 4: I5.5 pending
    if (this.pending55) result |= 0x10;
    // Bit 3: IE (interrupt enable)
    if (this.interruptEnabled) result |= 0x08;
    // Bit 2: M7.5 mask (1 = masked)
    if (this.mask75) result |= 0x04;
    // Bit 1: M6.5 mask
    if (this.mask65) result |= 0x02;
    // Bit 0: M5.5 mask
    if (this.mask55) result |= 0x01;

    r.a = result;
  }

  /** Execute SIM: Set Interrupt Mask from A */
  protected executeSIM(): void {
    const a = this.regs.a;

    // Bit 3: MSE — if set, load mask bits
    if (a & 0x08) {
      this.mask55 = (a & 0x01) !== 0;
      this.mask65 = (a & 0x02) !== 0;
      this.mask75 = (a & 0x04) !== 0;
    }

    // Bit 4: R7.5 — if set, reset RST 7.5 latch
    if (a & 0x10) {
      this.latch75 = false;
    }

    // Bit 6: SDE — if set, latch SOD from bit 7
    if (a & 0x40) {
      this.sod = (a & 0x80) !== 0;
    }
  }

  // --- Override execution to add RIM/SIM ---

  protected override execute(opcode: number): number {
    switch (opcode) {
      case 0x20: // RIM
        this.executeRIM();
        return 4;
      case 0x30: // SIM
        this.executeSIM();
        return 4;
      default:
        return super.execute(opcode);
    }
  }

  // --- Override interrupt handling for 8085 interrupt system ---

  override handleInterrupts(): number {
    // TRAP is highest priority and non-maskable
    if (this.trapPending) {
      this.trapPending = false;
      this.halted = false;
      // TRAP disables interrupts (like DI)
      this.interruptEnabled = false;
      this.eiPending = false;
      this.pushWord(this.regs.pc);
      this.regs.pc = TRAP_VECTOR;
      return 12;
    }

    if (!this.interruptEnabled) {
      return 0;
    }

    // RST 7.5: edge-triggered, latched
    if (this.latch75 && !this.mask75) {
      this.latch75 = false;
      this.interruptEnabled = false;
      this.eiPending = false;
      this.halted = false;
      this.pushWord(this.regs.pc);
      this.regs.pc = RST75_VECTOR;
      return 12;
    }

    // RST 6.5: level-triggered
    if (this.pending65 && !this.mask65) {
      this.interruptEnabled = false;
      this.eiPending = false;
      this.halted = false;
      this.pushWord(this.regs.pc);
      this.regs.pc = RST65_VECTOR;
      return 12;
    }

    // RST 5.5: level-triggered
    if (this.pending55 && !this.mask55) {
      this.interruptEnabled = false;
      this.eiPending = false;
      this.halted = false;
      this.pushWord(this.regs.pc);
      this.regs.pc = RST55_VECTOR;
      return 12;
    }

    // INTR: general interrupt (same as 8080 INT)
    if (this.bus.checkInterrupts()) {
      this.interruptEnabled = false;
      this.eiPending = false;
      this.halted = false;
      this.pushWord(this.regs.pc);
      this.regs.pc = 0x38;
      return 11;
    }

    return 0;
  }
}
