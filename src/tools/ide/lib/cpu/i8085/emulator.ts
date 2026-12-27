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
  /** Previous RST 7.5 pin state, as `setRst75` was last called: the request is its rising edge. */
  private pin75: boolean = false;

  /**
   * The four lines as the chips wired to them hold them, read from the bus
   * between instructions. Beside what the setters were given, not in place
   * of it: a line is up if either says so.
   */
  private wired55: boolean = false;
  private wired65: boolean = false;
  private wired75: boolean = false;
  private wiredTrap: boolean = false;

  /**
   * TRAP turns interrupts off, and its routine has to know whether to turn
   * them on again: the first RIM after a TRAP gives the enable as it was
   * before, and those after it as it is. Whether one is owed, and what it says.
   */
  private rimOwesTrapEnable: boolean = false;
  private enableBeforeTrap: boolean = false;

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
    this.rimOwesTrapEnable = false;
    this.enableBeforeTrap = false;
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
    this.rimOwesTrapEnable = stateFlag(state, "rimOwesTrapEnable", this.rimOwesTrapEnable);
    this.enableBeforeTrap = stateFlag(state, "enableBeforeTrap", this.enableBeforeTrap);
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
      rimOwesTrapEnable: this.rimOwesTrapEnable,
      enableBeforeTrap: this.enableBeforeTrap,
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

  /** Rising edge on RST 7.5 sets the latch. A line held up is one request: every call with it up used to be another. */
  setRst75(active: boolean): void {
    if (active && !this.pin75) this.latch75 = true;
    this.pin75 = active;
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
    if (this.pending65 || this.wired65) result |= 0x20;
    // Bit 4: I5.5 pending
    if (this.pending55 || this.wired55) result |= 0x10;
    // Bit 3: IE (interrupt enable): as it was before a TRAP, for the first RIM after one
    if (this.rimOwesTrapEnable ? this.enableBeforeTrap : this.interruptEnabled) result |= 0x08;
    this.rimOwesTrapEnable = false;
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

  /**
   * Read the four lines from the bus, as the chips wired to them hold them.
   * RST 5.5 and 6.5 are levels. RST 7.5 is remembered on its rising edge,
   * masked or not; TRAP counts on its rising edge, and so does the bus's NMI,
   * which on an 8085 is TRAP. No chip could reach any of them: only the
   * setters raised them, and nothing called those.
   */
  private readLines(): void {
    const bus = this.bus;
    if (bus.checkInterruptLine) {
      this.wired55 = bus.checkInterruptLine("rst55");
      this.wired65 = bus.checkInterruptLine("rst65");
      const rst75 = bus.checkInterruptLine("rst75");
      if (rst75 && !this.wired75) this.latch75 = true;
      this.wired75 = rst75;
      const trap = bus.checkInterruptLine("trap");
      if (trap && !this.wiredTrap) this.trapPending = true;
      this.wiredTrap = trap;
    }
    if (bus.checkNmi()) this.trapPending = true;
  }

  override handleInterrupts(): number {
    this.readLines();

    // TRAP is highest priority and non-maskable
    if (this.trapPending) {
      this.trapPending = false;
      this.halted = false;
      // The enable as it was, for the routine's first RIM.
      this.enableBeforeTrap = this.interruptEnabled;
      this.rimOwesTrapEnable = true;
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
    if ((this.pending65 || this.wired65) && !this.mask65) {
      this.interruptEnabled = false;
      this.eiPending = false;
      this.halted = false;
      this.pushWord(this.regs.pc);
      this.regs.pc = RST65_VECTOR;
      return 12;
    }

    // RST 5.5: level-triggered
    if ((this.pending55 || this.wired55) && !this.mask55) {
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
