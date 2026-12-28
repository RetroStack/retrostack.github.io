import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";

/**
 * MOS/Motorola 6821 Peripheral Interface Adapter.
 * A machine file names it as `pia-6821`. None of the shipped machines does:
 * the Apple I's keyboard and display are `apple1-io`, the KIM-1 has two 6530
 * RIOTs, and the ET-3400 an address-decoded keypad and display.
 * Two 8-bit bidirectional ports (A and B), each with control register.
 */
export class PIA6821 implements BusComponent {
  readonly id: string;
  readonly type = "pia-6821";
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;

  // Port A
  private oraA = 0;      // Output Register A
  private ddraA = 0;     // Data Direction Register A
  private craA = 0;      // Control Register A
  private iraA = 0;      // Input Register A (external input)

  // Port B
  private oraB = 0;      // Output Register B
  private ddraB = 0;     // Data Direction Register B
  private craB = 0;      // Control Register B
  private iraB = 0;      // Input Register B (external input)

  // Callbacks for I/O
  private onPortAWrite?: (value: number) => void;
  private onPortBWrite?: (value: number) => void;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const range = parseComponentRange(config, { size: 4 });
    this.start = range.start;
    this.size = range.size;
  }

  /** What a read would give, with nothing changed by it: for a debugger looking at the register. */
  peek(address: number): number | undefined {
    return this.read(address, true);
  }

  read(address: number, quiet = false): number | undefined {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return undefined;

    switch (offset & 0x03) {
      case 0: // Port A data or DDR
        if (this.craA & 0x04) {
          // Data register: output bits come from ORA, input bits from IRA
          if (!quiet) this.craA &= ~0xc0; // Clear IRQ flags on read
          return (this.oraA & this.ddraA) | (this.iraA & ~this.ddraA);
        }
        return this.ddraA;

      case 1: // Control Register A
        return this.craA;

      case 2: // Port B data or DDR
        if (this.craB & 0x04) {
          if (!quiet) this.craB &= ~0xc0;
          return (this.oraB & this.ddraB) | (this.iraB & ~this.ddraB);
        }
        return this.ddraB;

      case 3: // Control Register B
        return this.craB;
    }
    return undefined;
  }

  write(address: number, value: number): boolean {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return false;

    switch (offset & 0x03) {
      case 0: // Port A data or DDR
        if (this.craA & 0x04) {
          this.oraA = value;
          this.onPortAWrite?.(value & this.ddraA);
        } else {
          this.ddraA = value;
        }
        break;

      case 1: // Control Register A
        this.craA = (this.craA & 0xc0) | (value & 0x3f);
        break;

      case 2: // Port B data or DDR
        if (this.craB & 0x04) {
          this.oraB = value;
          this.onPortBWrite?.(value & this.ddraB);
        } else {
          this.ddraB = value;
        }
        break;

      case 3: // Control Register B
        this.craB = (this.craB & 0xc0) | (value & 0x3f);
        break;
    }
    return true;
  }

  reset(): void {
    this.oraA = this.oraB = 0;
    this.ddraA = this.ddraB = 0;
    this.craA = this.craB = 0;
    this.iraA = this.iraB = 0;
  }

  getState(): Record<string, unknown> {
    return {
      portA: { ora: this.oraA, ddra: this.ddraA, cra: this.craA, ira: this.iraA },
      portB: { ora: this.oraB, ddra: this.ddraB, cra: this.craB, ira: this.iraB },
    };
  }

  /** Set external input value for port A */
  setPortAInput(value: number): void {
    this.iraA = value & 0xff;
  }

  /** Set external input value for port B */
  setPortBInput(value: number): void {
    this.iraB = value & 0xff;
  }

  /** Register callback for port A writes */
  onWritePortA(callback: (value: number) => void): void {
    this.onPortAWrite = callback;
  }

  /** Register callback for port B writes */
  onWritePortB(callback: (value: number) => void): void {
    this.onPortBWrite = callback;
  }

  /** Assert IRQ on port A (CA1/CA2 transition) */
  assertIrqA(): void {
    this.craA |= 0x80; // Set IRQA1 flag
  }

  /** Assert IRQ on port B (CB1/CB2 transition) */
  assertIrqB(): void {
    this.craB |= 0x80;
  }

  interruptRequest(): boolean {
    return ((this.craA & 0x81) === 0x81) || ((this.craB & 0x81) === 0x81);
  }
}
