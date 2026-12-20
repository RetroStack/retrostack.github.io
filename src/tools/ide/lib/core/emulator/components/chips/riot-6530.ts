import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";
import { keypadFrom, type Keypad, type KeyLine } from "@/tools/ide/lib/core/emulator/components/generic/keypad";
import { ScannedDisplay } from "@/tools/ide/lib/core/emulator/components/generic/scanned-display";

/**
 * MOS 6530 RIOT (RAM, I/O, Timer).
 * Used by: KIM-1 (2x RIOT)
 * Contains: 64 bytes RAM, 2 I/O ports, interval timer
 *
 * A `keypad` in the config hangs one off the ports as the KIM-1 does: port A
 * reads the sense lines, and port B holds the number of the row to select
 * (`rowSelect` says in which bits; on the KIM-1 they feed a 74145 decoder).
 *
 * A `display` in the config hangs a row of seven-segment digits off the same
 * lines, as the KIM-1 does too: port A's outputs are the segments, a on PA0,
 * and the number port B holds selects the digit, from `digitSelect.first` up.
 */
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
  private timerValue = 0;
  private timerDivider = 1;
  private timerCycleAccum = 0;
  private timerRunning = false;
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

  read(address: number): number | undefined {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return undefined;

    const reg = offset & 0x0f;
    switch (reg) {
      case 0x00: // Port A data
        return (this.portA & this.ddraA) | (this.senseA() & ~this.ddraA);
      case 0x01: // Port A DDR
        return this.ddraA;
      case 0x02: // Port B data
        return (this.portB & this.ddraB) | (this.inputB & ~this.ddraB);
      case 0x03: // Port B DDR
        return this.ddraB;
      case 0x04: case 0x06: // Timer (read clears interrupt flag)
        this.timerExpired = false;
        return this.timerValue & 0xff;
      case 0x05: case 0x07: // Timer status
        return this.timerExpired ? 0x80 : 0x00;
    }
    return 0;
  }

  write(address: number, value: number): boolean {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return false;

    const reg = offset & 0x0f;
    switch (reg) {
      case 0x00: this.portA = value; this.driveDisplay(); break;
      case 0x01: this.ddraA = value; this.driveDisplay(); break;
      case 0x02: this.portB = value; this.driveDisplay(); break;
      case 0x03: this.ddraB = value; this.driveDisplay(); break;
      case 0x04: // Timer /1
        this.startTimer(value, 1, !!(offset & 0x08));
        break;
      case 0x05: // Timer /8
        this.startTimer(value, 8, !!(offset & 0x08));
        break;
      case 0x06: // Timer /64
        this.startTimer(value, 64, !!(offset & 0x08));
        break;
      case 0x07: // Timer /1024
        this.startTimer(value, 1024, !!(offset & 0x08));
        break;
    }
    return true;
  }

  private startTimer(value: number, divider: number, irqEnabled: boolean): void {
    this.timerValue = value;
    this.timerDivider = divider;
    this.timerCycleAccum = 0;
    this.timerIrqEnabled = irqEnabled;
    this.timerRunning = true;
    this.timerExpired = false;
  }

  tick(tStates: number): void {
    this.display?.tick(tStates);
    if (!this.timerRunning) return;
    this.timerCycleAccum += tStates;
    while (this.timerCycleAccum >= this.timerDivider) {
      this.timerCycleAccum -= this.timerDivider;
      this.timerValue--;
      if (this.timerValue < 0) {
        this.timerExpired = true;
        this.timerRunning = false;
        this.timerValue = 0;
        break;
      }
    }
  }

  reset(): void {
    this.portA = this.portB = 0;
    this.ddraA = this.ddraB = 0;
    this.timerValue = 0;
    this.timerCycleAccum = 0;
    this.timerRunning = false;
    this.timerExpired = false;
    this.inputA = this.inputB = 0;
    this.keypad?.reset();
    this.display?.reset();
  }

  getState(): Record<string, unknown> {
    return {
      portA: this.portA, ddraA: this.ddraA,
      portB: this.portB, ddraB: this.ddraB,
      timerValue: this.timerValue, timerExpired: this.timerExpired,
    };
  }

  setPortAInput(value: number): void { this.inputA = value & 0xff; }
  setPortBInput(value: number): void { this.inputB = value & 0xff; }

  interruptRequest(): boolean {
    return this.timerExpired && this.timerIrqEnabled;
  }
}
