import type { Bus, BusComponent } from "@/tools/ide/lib/types/emulator";

/**
 * TRS-80 Model 1 Expansion Interface — full I/O controller.
 *
 * Provides:
 *   - 40 Hz heartbeat interrupt (INT pin) for TRSDOS real-time clock
 *   - Cassette deck select (toggle between cassette #1 and #2)
 *   - Programmable timer rate
 *   - Interrupt enable/disable gating
 *
 * I/O Port 0xE0:
 *   Write bits:
 *     0   — Cassette select (0 = deck #1, 1 = deck #2)
 *     2   — Timer rate select (0 = 40 Hz, 1 = 2 Hz for slow clock)
 *     5   — Interrupt enable (1 = interrupts enabled)
 *   Read bits:
 *     2   — Heartbeat flag (set each time timer fires, cleared on read)
 *     5   — Interrupt enabled state
 *     7   — Interrupt pending (1 = IRQ waiting)
 *
 * I/O Port 0xE4:
 *   Write: NMI mask / motor control (bits vary by EI revision)
 *     Bit 6 — Wait-state enable
 *     Bit 7 — NMI mask
 */
export class Trs80EI implements BusComponent {
  readonly id: string;
  readonly type = "trs80-ei";
  readonly category = "io" as const;
  readonly ioPortRange = { start: 0xe0, end: 0xe4 };

  private readonly clockHz: number;
  private readonly timerRates: number[]; // cycles per interrupt for each rate

  private cycleCounter = 0;
  private activeRate = 0; // index into timerRates
  private irqPending = false;
  private heartbeatFlag = false;
  private interruptEnabled = true;
  private cassetteSelect: 0 | 1 = 0;
  private nmiMask = false;
  private waitStateEnabled = false;

  // Who is told which deck is selected: the machine's cassette port, found when the interface is attached.
  private onCassetteSelectChange: ((deck: 0 | 1) => void) | null = null;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.clockHz = (config.clockHz as number) ?? 1780000;
    const interruptHz = (config.interruptHz as number) ?? 40;
    const slowHz = (config.slowHz as number) ?? 2;
    this.timerRates = [
      Math.round(this.clockHz / interruptHz), // rate 0: 40 Hz (44500 cycles)
      Math.round(this.clockHz / slowHz),       // rate 1: 2 Hz  (890000 cycles)
    ];
  }

  /** Register callback for cassette select changes */
  setCassetteSelectCallback(cb: (deck: 0 | 1) => void): void {
    this.onCassetteSelectChange = cb;
  }

  /**
   * Once every component is on the bus: the cassette port, which has the two
   * decks, is told which one is selected from here on. Nothing told it, so a
   * program that selected the second deck went on reading the first.
   */
  attach(bus: Bus): void {
    const port = bus.getComponents().find((component) => component.type === "trs80-io") as (BusComponent & { setCassetteSelect?(deck: 0 | 1): void }) | undefined;
    const select = port?.setCassetteSelect?.bind(port);
    if (select) this.onCassetteSelectChange = select;
  }

  get currentCassetteSelect(): 0 | 1 {
    return this.cassetteSelect;
  }

  /** What a read of the port would give, with nothing changed by it: for a debugger looking at it. */
  ioPeek(port: number): number | undefined {
    return this.ioRead(port, true);
  }

  ioRead(port: number, quiet = false): number | undefined {
    const p = port & 0xff;
    if (p === 0xe0) {
      let value = 0;
      // Bit 2: heartbeat flag (cleared on read)
      if (this.heartbeatFlag) {
        value |= 0x04;
        if (!quiet) this.heartbeatFlag = false;
      }
      // Bit 5: interrupt enabled
      if (this.interruptEnabled) {
        value |= 0x20;
      }
      // Bit 7: interrupt pending
      if (this.irqPending) {
        value |= 0x80;
      }
      return value;
    }
    if (p === 0xe4) {
      // Read back NMI mask and wait-state enable
      let value = 0;
      if (this.waitStateEnabled) value |= 0x40;
      if (this.nmiMask) value |= 0x80;
      return value;
    }
    return undefined;
  }

  ioWrite(port: number, value: number): boolean {
    const p = port & 0xff;
    if (p === 0xe0) {
      // Bit 0: cassette select
      const newSelect = (value & 0x01) as 0 | 1;
      if (newSelect !== this.cassetteSelect) {
        this.cassetteSelect = newSelect;
        this.onCassetteSelectChange?.(newSelect);
      }
      // Bit 2: timer rate
      this.activeRate = (value & 0x04) ? 1 : 0;
      // Bit 5: interrupt enable
      this.interruptEnabled = !!(value & 0x20);
      return true;
    }
    if (p === 0xe4) {
      // Bit 6: wait-state enable
      this.waitStateEnabled = !!(value & 0x40);
      // Bit 7: NMI mask
      this.nmiMask = !!(value & 0x80);
      return true;
    }
    return false;
  }

  tick(tStates: number): void {
    this.cycleCounter += tStates;
    const threshold = this.timerRates[this.activeRate];
    if (this.cycleCounter >= threshold) {
      this.cycleCounter -= threshold;
      this.heartbeatFlag = true;
      if (this.interruptEnabled) {
        this.irqPending = true;
      }
    }
  }

  interruptRequest(): boolean {
    if (!this.interruptEnabled) return false;
    const active = this.irqPending;
    this.irqPending = false;
    return active;
  }

  reset(): void {
    this.cycleCounter = 0;
    this.irqPending = false;
    this.heartbeatFlag = false;
    this.interruptEnabled = true;
    this.cassetteSelect = 0;
    this.activeRate = 0;
    this.nmiMask = false;
    this.waitStateEnabled = false;
    this.onCassetteSelectChange?.(0);
  }

  getState(): Record<string, unknown> {
    return {
      cycleCounter: this.cycleCounter,
      irqPending: this.irqPending,
      heartbeatFlag: this.heartbeatFlag,
      interruptEnabled: this.interruptEnabled,
      cassetteSelect: this.cassetteSelect,
      activeRate: this.activeRate,
      nmiMask: this.nmiMask,
      waitStateEnabled: this.waitStateEnabled,
    };
  }

  getFrameState(): Record<string, unknown> {
    return {
      cassetteSelect: this.cassetteSelect,
      interruptEnabled: this.interruptEnabled,
    };
  }
}
