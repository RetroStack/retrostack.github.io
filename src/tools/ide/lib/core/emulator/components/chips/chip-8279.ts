import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";
import type { KeyLine } from "@/tools/ide/lib/core/emulator/components/generic/keypad";
import { parseNum } from "@/tools/ide/lib/parse-num";

/**
 * Intel 8279 Keyboard/Display Controller.
 * Used by: SDK-85
 *
 * Given a `start`, it is in memory as on the SDK-85: the data register where
 * address line A8 is low (1800H there) and the command and status register
 * where it is high (1900H). Given `ioPortStart` instead, it is on I/O ports,
 * data on the even ones. It used to claim every I/O port there is.
 *
 * A `display` in the config says how the board wires the display RAM to its
 * digits: which bit is which segment (`segmentBits`, a first), and whether a
 * 0 lights it (`activeLow`), as the SDK-85's inverting drivers have it.
 */
export class Chip8279 implements BusComponent {
  readonly id: string;
  readonly type = "chip-8279";
  readonly category = "io" as const;
  readonly start?: number;
  readonly size?: number;
  readonly ioPortRange?: { start: number; end: number };

  private displayRam = new Uint8Array(16);
  private fifo: number[] = [];
  private mode = 0;
  private writePointer = 0;
  private readPointer = 0;
  private writeAdvances = false;
  private readAdvances = false;

  private readonly digitCount: number;
  private readonly segmentBits?: number[];
  /** What a digit that shows nothing holds: all ones where a 0 lights a segment. */
  private readonly blank: number;
  private readonly resetKey?: number;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    if (config.start !== undefined) {
      const range = parseComponentRange(config, { size: 0x200 });
      this.start = range.start;
      this.size = range.size;
    } else if (config.ioPortStart !== undefined) {
      this.ioPortRange = { start: parseNum(config.ioPortStart as string | number), end: parseNum((config.ioPortEnd ?? config.ioPortStart) as string | number) };
    }
    const display = config.display as { digits?: number; segmentBits?: number[]; activeLow?: boolean } | undefined;
    this.digitCount = display?.digits ?? 6;
    this.segmentBits = display?.segmentBits;
    this.blank = display?.activeLow ? 0xff : 0x00;
    this.displayRam.fill(this.blank);
    this.resetKey = config.resetKey !== undefined ? parseNum(config.resetKey as string | number) : undefined;
  }

  /** What a read would give, with nothing changed by it: for a debugger looking at the register. */
  peek(address: number): number | undefined {
    return this.read(address, true);
  }

  read(address: number, quiet = false): number | undefined {
    if (this.start === undefined || this.size === undefined) return undefined;
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return undefined;
    return this.readRegister((offset & 0x100) !== 0, quiet);
  }

  write(address: number, value: number): boolean {
    if (this.start === undefined || this.size === undefined) return false;
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return false;
    this.writeRegister((offset & 0x100) !== 0, value);
    return true;
  }

  /** What a read of the port would give, with nothing changed by it: for a debugger looking at it. */
  ioPeek(port: number): number | undefined {
    return this.ioRead(port, true);
  }

  ioRead(port: number, quiet = false): number | undefined {
    if (!this.ioPortRange || port < this.ioPortRange.start || port > this.ioPortRange.end) return undefined;
    return this.readRegister((port & 1) !== 0, quiet);
  }

  ioWrite(port: number, value: number): boolean {
    if (!this.ioPortRange || port < this.ioPortRange.start || port > this.ioPortRange.end) return false;
    this.writeRegister((port & 1) !== 0, value);
    return true;
  }

  /** `quiet` is a debugger's look: the key stays in the queue, and the read pointer where it is. */
  private readRegister(status: boolean, quiet: boolean): number {
    // Status: bit 0-2 = FIFO count, bit 7 = display available
    if (status) return (this.fifo.length & 0x07) | 0x80;
    // Read display RAM or FIFO
    if (this.fifo.length > 0) return quiet ? this.fifo[0] : this.fifo.shift()!;
    const val = this.displayRam[this.readPointer & 0x0f];
    if (this.readAdvances && !quiet) this.readPointer = (this.readPointer + 1) & 0x0f;
    return val;
  }

  private writeRegister(command: boolean, value: number): void {
    if (!command) {
      // Write display RAM
      this.displayRam[this.writePointer & 0x0f] = value;
      if (this.writeAdvances) this.writePointer = (this.writePointer + 1) & 0x0f;
      return;
    }
    switch ((value >> 5) & 0x07) {
      case 0: // Keyboard/Display mode set
        this.mode = value & 0x1f;
        break;
      case 1: // Clock divider
        break;
      case 2: // Read FIFO/sensor RAM
      case 3: // Read display RAM
        this.readPointer = value & 0x0f;
        this.readAdvances = !!(value & 0x10);
        break;
      case 4: // Write display RAM
        this.writePointer = value & 0x0f;
        this.writeAdvances = !!(value & 0x10);
        break;
      case 6: // Clear
        // Bits 3 and 2 say what the display is cleared to: zeros, 20H or ones. Bit 0 clears both, to zeros unless bit 3 says otherwise.
        if (value & 0x11) this.displayRam.fill(!(value & 0x08) ? 0x00 : value & 0x04 ? 0xff : 0x20);
        if (value & 0x03) this.fifo = [];
        break;
    }
  }

  reset(): void {
    this.displayRam.fill(this.blank);
    this.fifo = [];
    this.writePointer = 0;
    this.readPointer = 0;
  }

  getState(): Record<string, unknown> {
    return {
      displayRam: Array.from(this.displayRam),
      fifoLength: this.fifo.length,
    };
  }

  /** The digits as the board shows them, the display RAM's first address on the left. */
  getFrameState(): Record<string, unknown> {
    const bits = this.segmentBits;
    if (!bits) return {};
    const lit = (ram: number) => bits.reduce((segments, ramBit, segment) => ((ram ^ this.blank) & (1 << ramBit) ? segments | (1 << segment) : segments), 0);
    return { displayDigits: Array.from(this.displayRam.subarray(0, this.digitCount), lit) };
  }

  /**
   * A key of the keypad, by the code the 8279 hands on for it: its scan line
   * times eight plus its return line. The key the board wires to the CPU's
   * reset instead is not the 8279's, and is answered with the line.
   */
  keyDown(_row: number, code: number): KeyLine | undefined {
    if (code === this.resetKey) return "reset";
    this.fifo.push(code & 0x3f);
    return undefined;
  }

  keyUp(_row: number, _code: number): void {
    // The 8279 has handed the key on by the time it is let go.
  }

  getDisplayRam(): Uint8Array {
    return this.displayRam;
  }
}
