import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";

/**
 * MOS 6530 RIOT (RAM, I/O, Timer).
 * Used by: KIM-1 (2x RIOT)
 * Contains: 64 bytes RAM, 2 I/O ports, interval timer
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

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const range = parseComponentRange(config, { size: 64 });
    this.start = range.start;
    this.size = range.size;
  }

  read(address: number): number | undefined {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return undefined;

    const reg = offset & 0x0f;
    switch (reg) {
      case 0x00: // Port A data
        return (this.portA & this.ddraA) | (this.inputA & ~this.ddraA);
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
      case 0x00: this.portA = value; break;
      case 0x01: this.ddraA = value; break;
      case 0x02: this.portB = value; break;
      case 0x03: this.ddraB = value; break;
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
