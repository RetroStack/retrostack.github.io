import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseNum } from "@/tools/ide/lib/parse-num";
import { keypadFrom, type Keypad, type KeyLine } from "@/tools/ide/lib/core/emulator/components/generic/keypad";
import { ScannedDisplay } from "@/tools/ide/lib/core/emulator/components/generic/scanned-display";

/**
 * Intel 8255 Programmable Peripheral Interface.
 * Used by: MPF-1 (seven-segment display + keypad)
 * Three 8-bit ports (A, B, C) with mode control.
 *
 * A `keypad` in the config hangs one off the ports as the MPF-1 does: port C's
 * lines scan, low to select a row, and port A reads the sense lines.
 *
 * A `display` in the config hangs a row of seven-segment digits off them as
 * the MPF-1 does too: port B's outputs are the segments (`segmentBits` says
 * which bit is which segment, a first), and a port C line held high lights a
 * digit (`digitLines` says which line is which digit, the leftmost first).
 *
 * The MPF-1's speaker is a component of its own, wired to a line of port C
 * through `onWritePortC` and `portCPins`.
 */
export class PIA8255 implements BusComponent {
  readonly id: string;
  readonly type = "pia-8255";
  readonly category = "io" as const;
  readonly portBase: number;
  readonly ioPortRange: { start: number; end: number };

  private portA = 0;
  private portB = 0;
  private portC = 0;
  private control = 0x9b; // Default: all ports input, mode 0

  // External input values
  private inputA = 0;
  private inputB = 0;
  private inputC = 0;

  // Callbacks
  private onPortAWrite?: (value: number) => void;
  private onPortBWrite?: (value: number) => void;
  private onPortCWrite?: (value: number) => void;

  private readonly keypad?: Keypad;
  private readonly display?: ScannedDisplay;
  private readonly segmentBits: number[];
  private readonly digitLines: number[];

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    this.portBase = config.portBase !== undefined ? parseNum(config.portBase as string | number) : 0x80;
    this.ioPortRange = { start: this.portBase, end: this.portBase + 3 };
    this.keypad = keypadFrom(config);
    const display = config.display as { segmentBits?: number[]; digitLines?: number[] } | undefined;
    this.segmentBits = display?.segmentBits ?? [0, 1, 2, 3, 4, 5, 6, 7];
    this.digitLines = display?.digitLines ?? [0, 1, 2, 3, 4, 5];
    if (display) this.display = new ScannedDisplay(this.digitLines.length);
  }

  /** The ports changed: tell the display which digits port C lights and which segments port B drives. */
  private driveDisplay(): void {
    if (!this.display) return;
    // A port that is an input drives nothing.
    const drivenB = this.isPortBInput() ? 0 : this.portB;
    const drivenC = ((this.control & 0x08) ? 0 : this.portC & 0xf0) | ((this.control & 0x01) ? 0 : this.portC & 0x0f);
    const segments = this.segmentBits.reduce((lit, portBit, segment) => (drivenB & (1 << portBit) ? lit | (1 << segment) : lit), 0);
    this.display.drive((digit) => (drivenC & (1 << this.digitLines[digit]!)) !== 0, segments);
  }

  tick(tStates: number): void {
    this.display?.tick(tStates);
  }

  getFrameState(): Record<string, unknown> {
    return this.display ? { displayDigits: this.display.digits() } : {};
  }

  /** Port A's input pins: the keypad's sense lines where one is wired, with the rows port C holds low selected. */
  private senseA(): number {
    if (!this.keypad) return this.inputA;
    const pinsC = this.portCPins();
    return this.keypad.sense((row) => !(pinsC & (1 << row)));
  }

  /**
   * Port C's lines as what is wired to them sees them: what an output half
   * was last written, and high for a half that is an input, which drives
   * nothing and is pulled up. A keypad's rows are selected by them, and a
   * speaker follows one.
   */
  portCPins(): number {
    return ((this.control & 0x08) ? 0xf0 : this.portC & 0xf0) | ((this.control & 0x01) ? 0x0f : this.portC & 0x0f);
  }

  keyDown(_row: number, code: number): KeyLine | undefined {
    return this.keypad?.keyDown(code);
  }

  keyUp(_row: number, code: number): void {
    this.keypad?.keyUp(code);
  }

  ioRead(port: number): number | undefined {
    const offset = port - this.portBase;
    if (offset < 0 || offset > 3) return undefined;

    switch (offset) {
      case 0: // Port A
        return this.isPortAInput() ? this.senseA() : this.portA;
      case 1: // Port B
        return this.isPortBInput() ? this.inputB : this.portB;
      case 2: // Port C
        return this.getPortCValue();
      case 3: // Control (write-only, but reads return last written)
        return this.control;
    }
    return undefined;
  }

  ioWrite(port: number, value: number): boolean {
    const offset = port - this.portBase;
    if (offset < 0 || offset > 3) return false;

    switch (offset) {
      case 0:
        this.portA = value;
        this.onPortAWrite?.(value);
        break;
      case 1:
        this.portB = value;
        this.onPortBWrite?.(value);
        this.driveDisplay();
        break;
      case 2:
        this.portC = value;
        this.onPortCWrite?.(value);
        this.driveDisplay();
        break;
      case 3:
        if (value & 0x80) {
          // Mode set
          this.control = value;
          this.portA = this.portB = this.portC = 0;
          // The port is cleared, and which of its lines are driven may have changed: what is wired to them is told.
          this.onPortCWrite?.(this.portC);
          this.driveDisplay();
        } else {
          // Bit set/reset on port C
          const bit = (value >> 1) & 0x07;
          if (value & 0x01) {
            this.portC |= (1 << bit);
          } else {
            this.portC &= ~(1 << bit);
          }
          this.onPortCWrite?.(this.portC);
          this.driveDisplay();
        }
        break;
    }
    return true;
  }

  reset(): void {
    this.portA = this.portB = this.portC = 0;
    this.control = 0x9b;
    this.inputA = this.inputB = this.inputC = 0;
    this.keypad?.reset();
    this.display?.reset();
  }

  getState(): Record<string, unknown> {
    return {
      portA: this.portA,
      portB: this.portB,
      portC: this.portC,
      control: this.control,
    };
  }

  setPortAInput(value: number): void { this.inputA = value & 0xff; }
  setPortBInput(value: number): void { this.inputB = value & 0xff; }
  setPortCInput(value: number): void { this.inputC = value & 0xff; }

  onWritePortA(cb: (v: number) => void): void { this.onPortAWrite = cb; }
  onWritePortB(cb: (v: number) => void): void { this.onPortBWrite = cb; }
  onWritePortC(cb: (v: number) => void): void { this.onPortCWrite = cb; }

  private isPortAInput(): boolean { return !!(this.control & 0x10); }
  private isPortBInput(): boolean { return !!(this.control & 0x02); }

  private getPortCValue(): number {
    const upper = (this.control & 0x08) ? (this.inputC & 0xf0) : (this.portC & 0xf0);
    const lower = (this.control & 0x01) ? (this.inputC & 0x0f) : (this.portC & 0x0f);
    return upper | lower;
  }
}
