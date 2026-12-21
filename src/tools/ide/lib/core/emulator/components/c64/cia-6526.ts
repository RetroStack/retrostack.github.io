import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";

/**
 * MOS 6526 CIA (Complex Interface Adapter).
 * Used by: C64 (CIA1 keyboard, CIA2 serial/userport)
 *
 * The keyboard is an 8 by 8 matrix across CIA 1's two ports: a port A line
 * held low selects its eight keys, and port B reads them, low for a pressed
 * key. `keyDown(line, bit)` presses the key at that crossing.
 *
 * `irqLine` in the config says which of the CPU's lines the chip pulls:
 * "irq", or "nmi" as a C64's second one does. Both of a C64's asked for an
 * IRQ, so a program that turned on a CIA 2 timer got a maskable interrupt
 * through FFFE, which the KERNAL's handler does not answer.
 */

/** A timer: what it starts from, where it is, and its control register (without the bit that loads it, which is not kept). */
interface Timer {
  latch: number;
  counter: number;
  control: number;
}

const START = 0x01;
const ONE_SHOT = 0x08;
const FORCE_LOAD = 0x10;

export class CIA6526 implements BusComponent {
  readonly id: string;
  readonly type = "cia-6526";
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;

  // Port registers
  private pra = 0xff;     // Port A data
  private prb = 0xff;     // Port B data
  private ddra = 0;       // Port A direction
  private ddrb = 0;       // Port B direction

  private readonly timerA: Timer = { latch: 0xffff, counter: 0xffff, control: 0 };
  private readonly timerB: Timer = { latch: 0xffff, counter: 0xffff, control: 0 };

  /** The line the chip pulls is one of these, and the bus goes by which is there. */
  readonly interruptRequest?: () => boolean;
  readonly nmiRequest?: () => boolean;

  // Interrupt
  private icrMask = 0;
  private icrData = 0;

  // External input
  private inputA = 0xff;
  private inputB = 0xff;

  /** The keys held down, a byte of port B bits for each port A line. */
  private readonly keys = new Uint8Array(8);

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const range = parseComponentRange(config, { size: 16 });
    this.start = range.start;
    this.size = range.size;
    const asking = () => !!(this.icrData & this.icrMask);
    if (config.irqLine === "nmi") this.nmiRequest = asking;
    else this.interruptRequest = asking;
  }

  /** What a read would give, with nothing changed by it: for a debugger looking at the register. */
  peek(address: number): number | undefined {
    return this.read(address, true);
  }

  read(address: number, quiet = false): number | undefined {
    // 16 registers behind 4 address lines, so they repeat every 16 bytes across the chip's
    // page ($DC00-$DCFF and $DD00-$DDFF on the C64).
    const offset = (address - this.start) & 0x0f;
    if (address < this.start || address >= this.start + this.size) return undefined;

    switch (offset) {
      case 0x00: return (this.pra & this.ddra) | (this.inputA & ~this.ddra);
      case 0x01: return (this.prb & this.ddrb) | (this.senseB() & ~this.ddrb);
      case 0x02: return this.ddra;
      case 0x03: return this.ddrb;
      case 0x04: return this.timerA.counter & 0xff;
      case 0x05: return (this.timerA.counter >> 8) & 0xff;
      case 0x06: return this.timerB.counter & 0xff;
      case 0x07: return (this.timerB.counter >> 8) & 0xff;
      case 0x0d: {
        // With bit 7 where a source that is enabled has come: the chip is asking.
        const val = this.icrData | (this.icrData & this.icrMask ? 0x80 : 0);
        if (!quiet) this.icrData = 0;
        return val;
      }
      // The control registers read back. They read 0, and a read, change
      // and write back of one cleared everything else in it.
      case 0x0e: return this.timerA.control;
      case 0x0f: return this.timerB.control;
      default: return 0;
    }
  }

  write(address: number, value: number): boolean {
    const offset = (address - this.start) & 0x0f;
    if (address < this.start || address >= this.start + this.size) return false;

    switch (offset) {
      case 0x00: this.pra = value; break;
      case 0x01: this.prb = value; break;
      case 0x02: this.ddra = value; break;
      case 0x03: this.ddrb = value; break;
      case 0x04: this.timerA.latch = (this.timerA.latch & 0xff00) | value; break;
      case 0x05: this.writeLatchHigh(this.timerA, value); break;
      case 0x06: this.timerB.latch = (this.timerB.latch & 0xff00) | value; break;
      case 0x07: this.writeLatchHigh(this.timerB, value); break;
      case 0x0d:
        if (value & 0x80) {
          this.icrMask |= (value & 0x1f);
        } else {
          this.icrMask &= ~(value & 0x1f);
        }
        break;
      case 0x0e: this.writeControl(this.timerA, value); break;
      case 0x0f: this.writeControl(this.timerB, value); break;
    }
    return true;
  }

  /** The latch's high byte. A timer that is stopped takes the latch at once; one that runs takes it when it next runs out. */
  private writeLatchHigh(timer: Timer, value: number): void {
    timer.latch = (timer.latch & 0x00ff) | (value << 8);
    if (!(timer.control & START)) timer.counter = timer.latch;
  }

  /** A control register. Bit 4 loads the timer from its latch, once, and is not kept. */
  private writeControl(timer: Timer, value: number): void {
    timer.control = value & ~FORCE_LOAD & 0xff;
    if (value & FORCE_LOAD) timer.counter = timer.latch;
  }

  /**
   * Count a timer down by `count`; how many times it ran out. Each time it
   * starts again from its latch, as often as the count calls for: the latch
   * was added once, so one shorter than an instruction left the counter
   * further below zero after every one. In one-shot mode it stops the first
   * time, loaded and with its start bit clear, where it used to run on.
   */
  private countDown(timer: Timer, count: number): number {
    if (!(timer.control & START) || count <= 0) return 0;
    timer.counter -= count;
    let underflows = 0;
    while (timer.counter <= 0) {
      underflows++;
      if (timer.control & ONE_SHOT) {
        timer.counter = timer.latch;
        timer.control &= ~START;
        break;
      }
      timer.counter += Math.max(timer.latch, 1);
    }
    return underflows;
  }

  tick(tStates: number): void {
    // Control bit 5 has timer A count the CNT pin, which nothing here moves.
    const underflowsA = this.countDown(this.timerA, this.timerA.control & 0x20 ? 0 : tStates);
    if (underflowsA) this.icrData |= 0x01;
    // Timer B counts the clock, the CNT pin, or timer A running out (bits 6 and 5 at 10, and at 11 while CNT is high, as it is left).
    const counts = [tStates, 0, underflowsA, underflowsA][(this.timerB.control >> 5) & 0x03];
    if (this.countDown(this.timerB, counts)) this.icrData |= 0x02;
  }

  reset(): void {
    this.pra = this.prb = 0xff;
    this.ddra = this.ddrb = 0;
    Object.assign(this.timerA, { latch: 0xffff, counter: 0xffff, control: 0 });
    Object.assign(this.timerB, { latch: 0xffff, counter: 0xffff, control: 0 });
    this.icrMask = this.icrData = 0;
    this.inputA = this.inputB = 0xff;
    this.keys.fill(0);
  }

  /** Port B's input pins: pulled high, and low where a key is down on a port A line that is held low. */
  private senseB(): number {
    // A line that is an input drives nothing and selects nothing.
    const pinsA = (this.pra & this.ddra) | (~this.ddra & 0xff);
    let lines = this.inputB;
    for (let line = 0; line < 8; line++) {
      if (!(pinsA & (1 << line))) lines &= ~this.keys[line];
    }
    return lines & 0xff;
  }

  keyDown(line: number, bit: number): void {
    if (line < 8 && bit < 8) this.keys[line] |= 1 << bit;
  }

  keyUp(line: number, bit: number): void {
    if (line < 8 && bit < 8) this.keys[line] &= ~(1 << bit);
  }

  getState(): Record<string, unknown> {
    return {
      pra: this.pra, prb: this.prb,
      ddra: this.ddra, ddrb: this.ddrb,
      timerA: this.timerA.counter, timerB: this.timerB.counter,
    };
  }

  setPortAInput(value: number): void { this.inputA = value & 0xff; }
  setPortBInput(value: number): void { this.inputB = value & 0xff; }
}
