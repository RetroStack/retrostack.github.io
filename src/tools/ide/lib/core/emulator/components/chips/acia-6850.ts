import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { SERIAL_RECEIVE_QUEUE } from "@/tools/ide/lib/types/peripheral-port";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";

/**
 * Motorola 6850 ACIA (Asynchronous Communications Interface Adapter).
 * Used by: SWTPC 6800 (serial terminal)
 */
export class ACIA6850 implements BusComponent {
  readonly id: string;
  readonly type = "acia-6850";
  readonly category = "io" as const;
  readonly start: number;
  readonly size: number;

  // Status register bits
  private rdrf = false;  // Receive Data Register Full (bit 0)
  private tdre = true;   // Transmit Data Register Empty (bit 1)

  /**
   * The IRQ output, and bit 7 of the status: a byte waiting with receive
   * interrupts on (control bit 7), or room to send with transmit interrupts
   * on (control bits 6 and 5 at 01). Worked out when it is asked for. It was
   * a flag raised when a byte arrived in an empty receiver and dropped by
   * the read that took it, which also brought in the next byte: after the
   * first of a burst there were no more interrupts. And nothing raised it
   * for the transmitter.
   */
  private get irq(): boolean {
    // Held in master reset, it asks for nothing.
    if ((this.control & 0x03) === 0x03) return false;
    return (this.rdrf && (this.control & 0x80) !== 0) || (this.tdre && (this.control & 0x60) === 0x20);
  }

  // Registers
  private receiveData = 0;
  private control = 0;

  // Buffers
  private rxBuffer: number[] = [];
  private onTransmit?: (byte: number) => void;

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

    if ((offset & 1) === 0) {
      // Status register
      let status = 0;
      if (this.rdrf) status |= 0x01;
      if (this.tdre) status |= 0x02;
      if (this.irq) status |= 0x80;
      return status;
    } else if (quiet) {
      return this.receiveData;
    } else {
      // Data register (receive)
      this.rdrf = false;
      const data = this.receiveData;
      // Load next byte from buffer
      if (this.rxBuffer.length > 0) {
        this.receiveData = this.rxBuffer.shift()!;
        this.rdrf = true;
      }
      return data;
    }
  }

  write(address: number, value: number): boolean {
    const offset = address - this.start;
    if (offset < 0 || offset >= this.size) return false;

    if ((offset & 1) === 0) {
      // Control register
      this.control = value;
      if ((value & 0x03) === 0x03) {
        // Master reset
        this.rdrf = false;
        this.tdre = true;
      }
    } else {
      // Data register (transmit)
      this.tdre = true; // Ready for next byte immediately (simplified)
      this.onTransmit?.(value);
    }
    return true;
  }

  reset(): void {
    this.rdrf = false;
    this.tdre = true;
    this.receiveData = 0;
    this.control = 0;
    this.rxBuffer = [];
  }

  getState(): Record<string, unknown> {
    return {
      rdrf: this.rdrf,
      tdre: this.tdre,
      control: this.control,
      rxBufferLength: this.rxBuffer.length,
    };
  }

  /** Feed a byte into the receive buffer (from terminal/serial input) */
  receiveFromExternal(byte: number): void {
    if (!this.rdrf) {
      this.receiveData = byte & 0xff;
      this.rdrf = true;
    } else if (this.rxBuffer.length < SERIAL_RECEIVE_QUEUE) {
      this.rxBuffer.push(byte & 0xff);
    }
    // With no room behind the byte that waits, this one is lost.
  }

  /** Register callback for transmitted bytes */
  onTransmitByte(callback: (byte: number) => void): void {
    this.onTransmit = callback;
  }

  interruptRequest(): boolean {
    return this.irq;
  }
}
