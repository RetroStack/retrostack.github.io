import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";

/**
 * MOS 6526 CIA (Complex Interface Adapter).
 * Used by: C64 (CIA1 keyboard, CIA2 serial/userport)
 *
 * The keyboard is an 8 by 8 matrix across CIA 1's two ports: a port A line
 * held low selects its eight keys, and port B reads them, low for a pressed
 * key. `keyDown(line, bit)` presses the key at that crossing.
 */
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

  // Timer A
  private timerALatch = 0xffff;
  private timerACounter = 0xffff;
  private timerARunning = false;

  // Timer B
  private timerBLatch = 0xffff;
  private timerBCounter = 0xffff;
  private timerBRunning = false;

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
      case 0x04: return this.timerACounter & 0xff;
      case 0x05: return (this.timerACounter >> 8) & 0xff;
      case 0x06: return this.timerBCounter & 0xff;
      case 0x07: return (this.timerBCounter >> 8) & 0xff;
      case 0x0d: {
        const val = this.icrData;
        if (!quiet) this.icrData = 0;
        return val;
      }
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
      case 0x04: this.timerALatch = (this.timerALatch & 0xff00) | value; break;
      case 0x05:
        this.timerALatch = (this.timerALatch & 0x00ff) | (value << 8);
        break;
      case 0x06: this.timerBLatch = (this.timerBLatch & 0xff00) | value; break;
      case 0x07:
        this.timerBLatch = (this.timerBLatch & 0x00ff) | (value << 8);
        break;
      case 0x0d:
        if (value & 0x80) {
          this.icrMask |= (value & 0x1f);
        } else {
          this.icrMask &= ~(value & 0x1f);
        }
        break;
      case 0x0e: // Timer A control
        this.timerARunning = !!(value & 0x01);
        if (value & 0x10) {
          this.timerACounter = this.timerALatch;
        }
        break;
      case 0x0f: // Timer B control
        this.timerBRunning = !!(value & 0x01);
        if (value & 0x10) {
          this.timerBCounter = this.timerBLatch;
        }
        break;
    }
    return true;
  }

  tick(tStates: number): void {
    if (this.timerARunning) {
      this.timerACounter -= tStates;
      if (this.timerACounter <= 0) {
        this.icrData |= 0x01;
        this.timerACounter = this.timerALatch + this.timerACounter;
      }
    }
    if (this.timerBRunning) {
      this.timerBCounter -= tStates;
      if (this.timerBCounter <= 0) {
        this.icrData |= 0x02;
        this.timerBCounter = this.timerBLatch + this.timerBCounter;
      }
    }
  }

  reset(): void {
    this.pra = this.prb = 0xff;
    this.ddra = this.ddrb = 0;
    this.timerALatch = this.timerBLatch = 0xffff;
    this.timerACounter = this.timerBCounter = 0xffff;
    this.timerARunning = this.timerBRunning = false;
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
      timerA: this.timerACounter, timerB: this.timerBCounter,
    };
  }

  setPortAInput(value: number): void { this.inputA = value & 0xff; }
  setPortBInput(value: number): void { this.inputB = value & 0xff; }

  interruptRequest(): boolean {
    return !!(this.icrData & this.icrMask);
  }
}
