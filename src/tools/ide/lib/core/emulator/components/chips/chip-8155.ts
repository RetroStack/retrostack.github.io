import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";
import { parseNum } from "@/tools/ide/lib/parse-num";

/**
 * Intel 8155 RAM + I/O + Timer.
 * Used by: SDK-85
 * Contains: 256 bytes RAM, 2 I/O ports + timer
 *
 * The RAM is in memory, from `start`. The six registers are I/O ports, from
 * `ioPortBase` (20H on the SDK-85): they used to sit in memory on top of the
 * RAM's first six bytes, which is where a program is loaded.
 */
export class Chip8155 implements BusComponent {
  readonly id: string;
  readonly type = "chip-8155";
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;
  readonly ramSize: number;
  readonly ioPortRange: { start: number; end: number };

  private ram: Uint8Array;
  private command = 0;
  private portA = 0;
  private portB = 0;
  private portC = 0;
  private timerLow = 0;
  private timerHigh = 0;
  private timerCounter = 0;
  private timerRunning = false;

  private inputA = 0;
  private inputB = 0;
  private inputC = 0;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const range = parseComponentRange(config, { size: 256 });
    this.start = range.start;
    this.ramSize = range.size;
    this.size = this.ramSize;
    this.ram = new Uint8Array(this.ramSize);
    const portBase = config.ioPortBase !== undefined ? parseNum(config.ioPortBase as string | number) : 0x20;
    this.ioPortRange = { start: portBase, end: portBase + 5 };
  }

  read(address: number): number | undefined {
    const offset = address - this.start;
    return offset >= 0 && offset < this.ramSize ? this.ram[offset] : undefined;
  }

  write(address: number, value: number): boolean {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.ramSize) return false;
    this.ram[offset] = value & 0xff;
    return true;
  }

  ioRead(port: number): number | undefined {
    switch (port - this.ioPortRange.start) {
      case 0: return this.command; // Status
      case 1: return (this.command & 0x01) ? this.portA : this.inputA; // Port A
      case 2: return (this.command & 0x02) ? this.portB : this.inputB; // Port B
      case 3: return this.portC;
      case 4: return this.timerLow;
      case 5: return this.timerHigh;
    }
    return undefined;
  }

  ioWrite(port: number, value: number): boolean {
    switch (port - this.ioPortRange.start) {
      case 0: this.command = value; return true;
      case 1: this.portA = value; return true;
      case 2: this.portB = value; return true;
      case 3: this.portC = value; return true;
      case 4: this.timerLow = value; return true;
      case 5:
        this.timerHigh = value;
        this.timerCounter = this.timerLow | ((value & 0x3f) << 8);
        this.timerRunning = true;
        return true;
    }
    return false;
  }

  tick(tStates: number): void {
    if (this.timerRunning) {
      this.timerCounter -= tStates;
      if (this.timerCounter <= 0) {
        this.timerRunning = false;
        this.timerCounter = 0;
      }
    }
  }

  reset(): void {
    this.ram.fill(0);
    this.command = 0;
    this.portA = this.portB = this.portC = 0;
    this.timerCounter = 0;
    this.timerRunning = false;
  }

  getState(): Record<string, unknown> {
    return {
      command: this.command,
      portA: this.portA, portB: this.portB, portC: this.portC,
      timerCounter: this.timerCounter,
    };
  }

  setPortAInput(value: number): void { this.inputA = value; }
  setPortBInput(value: number): void { this.inputB = value; }
  setPortCInput(value: number): void { this.inputC = value; }
}
