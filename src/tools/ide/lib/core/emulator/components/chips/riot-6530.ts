import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";
import { keypadFrom, type Keypad, type KeyLine } from "@/tools/ide/lib/core/emulator/components/generic/keypad";
import { ScannedDisplay } from "@/tools/ide/lib/core/emulator/components/generic/scanned-display";

/**
 * MOS 6530 RIOT (RAM, I/O, Timer).
 * Used by: KIM-1 (2x RIOT)
 * Contains: 64 bytes RAM, 2 I/O ports, interval timer
 *
 * The timer counts as the chip does (MAME's mos6530.cpp is the reference).
 * A write to registers 4-7 loads it, with A0-A1 picking one count every 1,
 * 8, 64 or 1024 clocks; A3 of the address, on a write or a read of it, says
 * whether it may interrupt. It runs out one clock past zero and raises its
 * flag, then goes on counting down from FF once a clock, so a program can
 * read how long ago that was. Reading it drops the flag and puts it back on
 * its prescaler.
 *
 * A `keypad` in the config hangs one off the ports as the KIM-1 does: port A
 * reads the sense lines, and port B holds the number of the row to select
 * (`rowSelect` says in which bits; on the KIM-1 they feed a 74145 decoder).
 *
 * A `display` in the config hangs a row of seven-segment digits off the same
 * lines, as the KIM-1 does too: port A's outputs are the segments, a on PA0,
 * and the number port B holds selects the digit, from `digitSelect.first` up.
 */
/** One count every 1, 8, 64 or 1024 clocks, as a shift. */
const TIMER_SHIFTS = [0, 3, 6, 10];

export class RIOT6530 implements BusComponent {
  readonly id: string;
  readonly type = "riot-6530";
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;

  // I/O ports
  private portA = 0;
  private ddraA = 0;
  private portB = 0;
  private ddraB = 0;

  // Timer
  /** Clocks until it next runs out. */
  private timerRemaining = 256 << 10;
  /** The prescaler as a shift: 0, 3, 6 or 10. */
  private timerShift = 10;
  /** It has run out and counts once a clock, whatever the prescaler. */
  private timerSpinning = false;
  private timerIrqEnabled = false;
  private timerExpired = false;

  // External inputs
  private inputA = 0;
  private inputB = 0;

  private readonly keypad?: Keypad;
  private readonly rowSelect: { shift: number; mask: number };
  private readonly display?: ScannedDisplay;
  private readonly digitSelect: { shift: number; mask: number; first: number };

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const range = parseComponentRange(config, { size: 64 });
    this.start = range.start;
    this.size = range.size;
    this.keypad = keypadFrom(config);
    this.rowSelect = (config.keypad as { rowSelect?: { shift: number; mask: number } } | undefined)?.rowSelect ?? { shift: 0, mask: 0xff };
    const display = config.display as { digits?: number; digitSelect?: { shift: number; mask: number; first: number } } | undefined;
    if (display) this.display = new ScannedDisplay(display.digits ?? 6);
    this.digitSelect = display?.digitSelect ?? { shift: 0, mask: 0xff, first: 0 };
  }

  /** Port B's pins: what it drives, and high where it drives nothing. */
  private pinsB(): number {
    return (this.portB & this.ddraB) | (~this.ddraB & 0xff);
  }

  /** The ports changed: tell the display which digit is selected and which segments port A drives. */
  private driveDisplay(): void {
    if (!this.display) return;
    const digit = ((this.pinsB() >> this.digitSelect.shift) & this.digitSelect.mask) - this.digitSelect.first;
    this.display.drive((candidate) => candidate === digit, this.portA & this.ddraA & 0x7f);
  }

  getFrameState(): Record<string, unknown> {
    return this.display ? { displayDigits: this.display.digits() } : {};
  }

  /** Port A's input pins: the keypad's sense lines where one is wired, with the row port B's pins name selected. */
  private senseA(): number {
    if (!this.keypad) return this.inputA;
    const row = (this.pinsB() >> this.rowSelect.shift) & this.rowSelect.mask;
    return this.keypad.sense((candidate) => candidate === row);
  }

  keyDown(_row: number, code: number): KeyLine | undefined {
    return this.keypad?.keyDown(code);
  }

  keyUp(_row: number, code: number): void {
    this.keypad?.keyUp(code);
  }

  /** What a read would give, with nothing changed by it: for a debugger looking at the register. */
  peek(address: number): number | undefined {
    return this.read(address, true);
  }

  read(address: number, quiet = false): number | undefined {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return undefined;

    const reg = offset & 0x0f;
    if (reg & 0x04) {
      // Timer status, at the odd addresses: reading it changes nothing.
      if (reg & 0x01) return this.timerExpired ? 0x80 : 0x00;
      // The timer. Reading it drops the flag, and one that had run out goes
      // back to its prescaler from the count just read.
      const count = this.timerCount();
      if (quiet) return count;
      this.timerExpired = false;
      this.timerIrqEnabled = (reg & 0x08) !== 0;
      if (this.timerSpinning) this.startTimer(count, this.timerShift);
      return count;
    }
    switch (reg) {
      case 0x00: // Port A data
        return (this.portA & this.ddraA) | (this.senseA() & ~this.ddraA);
      case 0x01: // Port A DDR
        return this.ddraA;
      case 0x02: // Port B data
        return (this.portB & this.ddraB) | (this.inputB & ~this.ddraB);
      case 0x03: // Port B DDR
        return this.ddraB;
    }
    return 0;
  }

  write(address: number, value: number): boolean {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return false;

    const reg = offset & 0x0f;
    if (reg & 0x04) {
      // The timer: A0-A1 pick the prescaler, and A3 says whether it may
      // interrupt. Registers C-F matched nothing here, so a timer loaded to
      // interrupt was never loaded at all.
      this.startTimer(value, TIMER_SHIFTS[reg & 0x03]!);
      this.timerExpired = false;
      this.timerIrqEnabled = (reg & 0x08) !== 0;
      return true;
    }
    switch (reg) {
      case 0x00: this.portA = value; this.driveDisplay(); break;
      case 0x01: this.ddraA = value; this.driveDisplay(); break;
      case 0x02: this.portB = value; this.driveDisplay(); break;
      case 0x03: this.ddraB = value; this.driveDisplay(); break;
    }
    return true;
  }

  private startTimer(value: number, shift: number): void {
    this.timerShift = shift;
    this.timerSpinning = false;
    this.timerRemaining = 1 + (value << shift);
  }

  /** What the timer register reads now. */
  private timerCount(): number {
    const shift = this.timerSpinning ? 0 : this.timerShift;
    const count = this.timerRemaining >> shift;
    // It runs out at FF and not at 0, so a whole number of counts left reads one less.
    return (this.timerRemaining & ((1 << shift) - 1) ? count : count - 1) & 0xff;
  }

  tick(tStates: number): void {
    this.display?.tick(tStates);
    this.timerRemaining -= tStates;
    while (this.timerRemaining <= 0) {
      // Running out raises the flag once. After that it goes round every 256
      // clocks without the prescaler, and without raising anything.
      if (!this.timerSpinning) {
        this.timerExpired = true;
        this.timerSpinning = true;
      }
      this.timerRemaining += 256;
    }
  }

  reset(): void {
    this.portA = this.portB = 0;
    this.ddraA = this.ddraB = 0;
    this.startTimer(0xff, 10);
    this.timerIrqEnabled = false;
    this.timerExpired = false;
    this.inputA = this.inputB = 0;
    this.keypad?.reset();
    this.display?.reset();
  }

  getState(): Record<string, unknown> {
    return {
      portA: this.portA, ddraA: this.ddraA,
      portB: this.portB, ddraB: this.ddraB,
      timerValue: this.timerCount(), timerExpired: this.timerExpired,
    };
  }

  setPortAInput(value: number): void { this.inputA = value & 0xff; }
  setPortBInput(value: number): void { this.inputB = value & 0xff; }

  interruptRequest(): boolean {
    return this.timerExpired && this.timerIrqEnabled;
  }
}
