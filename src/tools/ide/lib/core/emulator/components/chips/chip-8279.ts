import type { BusComponent } from "@/tools/ide/lib/types/emulator";

/**
 * Intel 8279 Keyboard/Display Controller.
 * Used by: SDK-85
 */
export class Chip8279 implements BusComponent {
  readonly id: string;
  readonly type = "chip-8279";
  readonly category = "io" as const;
  readonly ioPortRange: { start: number; end: number };

  private displayRam = new Uint8Array(16);
  private fifo: number[] = [];
  private mode = 0;
  private writePointer = 0;
  private readPointer = 0;
  private autoIncrement = false;

  // Keyboard state
  private keyMatrix = new Uint8Array(8);

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const portStart = (config.ioPortStart as number) ?? 0;
    const portEnd = (config.ioPortEnd as number) ?? 0xff;
    this.ioPortRange = { start: portStart, end: portEnd };
  }

  ioRead(port: number): number | undefined {
    if (port < this.ioPortRange.start || port > this.ioPortRange.end) return undefined;
    // Even port = data, odd port = status
    if ((port & 1) === 0) {
      // Read display RAM or FIFO
      if (this.fifo.length > 0) {
        return this.fifo.shift()!;
      }
      const val = this.displayRam[this.readPointer & 0x0f];
      if (this.autoIncrement) this.readPointer = (this.readPointer + 1) & 0x0f;
      return val;
    } else {
      // Status: bit 0-2 = FIFO count, bit 7 = display available
      return (this.fifo.length & 0x07) | 0x80;
    }
  }

  ioWrite(port: number, value: number): boolean {
    if (port < this.ioPortRange.start || port > this.ioPortRange.end) return false;
    if ((port & 1) === 0) {
      // Write display RAM
      this.displayRam[this.writePointer & 0x0f] = value;
      if (this.autoIncrement) this.writePointer = (this.writePointer + 1) & 0x0f;
    } else {
      // Command register
      const cmd = (value >> 5) & 0x07;
      switch (cmd) {
        case 0: // Keyboard/Display mode set
          this.mode = value & 0x1f;
          break;
        case 1: // Clock divider
          break;
        case 2: // Read FIFO/sensor RAM
          this.readPointer = value & 0x0f;
          this.autoIncrement = !!(value & 0x10);
          break;
        case 3: // Read display RAM
          this.readPointer = value & 0x0f;
          this.autoIncrement = !!(value & 0x10);
          break;
        case 4: // Write display RAM
          this.writePointer = value & 0x0f;
          this.autoIncrement = !!(value & 0x10);
          break;
        case 6: // Clear
          this.displayRam.fill(0);
          this.fifo = [];
          break;
      }
    }
    return true;
  }

  reset(): void {
    this.displayRam.fill(0);
    this.fifo = [];
    this.writePointer = 0;
    this.readPointer = 0;
    this.keyMatrix.fill(0);
  }

  getState(): Record<string, unknown> {
    return {
      displayRam: Array.from(this.displayRam),
      fifoLength: this.fifo.length,
    };
  }

  /** Press a key at row,col */
  keyDown(row: number, col: number): void {
    if (row < 8) {
      this.keyMatrix[row] |= (1 << col);
      this.fifo.push((row << 3) | col);
    }
  }

  keyUp(row: number, col: number): void {
    if (row < 8) {
      this.keyMatrix[row] &= ~(1 << col);
    }
  }

  getDisplayRam(): Uint8Array {
    return this.displayRam;
  }
}
