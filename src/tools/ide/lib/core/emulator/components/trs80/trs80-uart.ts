import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { SERIAL_RECEIVE_QUEUE } from "@/tools/ide/lib/types/peripheral-port";
import type {
  PeripheralPort,
  AnyPortHandler,
  SerialPortHandler,
  PortProvider,
} from "@/tools/ide/lib/types/peripheral-port";

/**
 * TRS-80 Model 1 Expansion Interface — RS-232-C Serial Interface (UART).
 *
 * Based on the TR1602/AY-5-1013 UART chip.
 *
 * I/O Ports 0xE8–0xEB:
 *   0xE8  Read:  Receive data register
 *         Write: Transmit data register
 *   0xE9  Read:  Status register
 *         Write: Reset status (clear error flags)
 *   0xEA  Read:  Baud rate divisor low byte
 *         Write: Baud rate divisor low byte
 *   0xEB  Read:  Baud rate divisor high byte
 *         Write: Baud rate divisor high byte
 *
 * Status register (port 0xE9) bits:
 *   Bit 0 — Receive data ready (1 = byte available in RX buffer)
 *   Bit 1 — Transmit buffer empty (1 = ready to accept byte)
 *   Bit 2 — Overrun error (RX byte arrived before previous was read)
 *   Bit 3 — Framing error
 *   Bit 4 — Parity error (not implemented — always 0)
 *   Bit 5 — Transmit shift register empty (always mirrors bit 1 for simplicity)
 *   Bit 6 — Carrier Detect (always 1 — "carrier present")
 *   Bit 7 — Ring Indicator (always 0 — no modem)
 */
export class Trs80UART implements BusComponent, PortProvider {
  readonly id: string;
  readonly type = "trs80-uart";
  readonly category = "io" as const;
  readonly ioPortRange = { start: 0xe8, end: 0xeb };

  // Receive buffer (from external device → CPU)
  private rxBuffer: number[] = [];
  private rxReady = false;
  private rxData = 0;
  private overrunError = false;
  private framingError = false;

  // Transmit buffer (CPU → external device)
  private txBuffer: number[] = [];
  private txReady = true;

  // Baud rate divisor (16-bit, sets baud = clockHz / (16 * divisor))
  private baudDivisorLow = 0;
  private baudDivisorHigh = 0;

  constructor(id: string, _config: Record<string, unknown>) {
    this.id = id;
  }

  /** What a read of the port would give, with nothing changed by it: for a debugger looking at it. */
  ioPeek(port: number): number | undefined {
    return this.ioRead(port, true);
  }

  ioRead(port: number, quiet = false): number | undefined {
    const p = port & 0xff;

    switch (p) {
      case 0xe8: {
        // Receive data register — read clears rxReady
        const data = this.rxData;
        if (quiet) return data;
        this.rxReady = false;
        // Load next byte from buffer if available
        if (this.rxBuffer.length > 0) {
          this.rxData = this.rxBuffer.shift()!;
          this.rxReady = true;
        }
        return data;
      }

      case 0xe9: {
        // Status register
        let status = 0;
        if (this.rxReady) status |= 0x01;           // bit 0: RX ready
        if (this.txReady) status |= 0x02;            // bit 1: TX empty
        if (this.overrunError) status |= 0x04;       // bit 2: overrun
        if (this.framingError) status |= 0x08;       // bit 3: framing error
        if (this.txReady) status |= 0x20;            // bit 5: TX shift empty
        status |= 0x40;                              // bit 6: carrier detect
        return status;
      }

      case 0xea:
        return this.baudDivisorLow;

      case 0xeb:
        return this.baudDivisorHigh;

      default:
        return undefined;
    }
  }

  ioWrite(port: number, value: number): boolean {
    const p = port & 0xff;

    switch (p) {
      case 0xe8:
        // Transmit data register
        this.txBuffer.push(value & 0xff);
        this.txReady = true; // Simplified: always ready immediately
        return true;

      case 0xe9:
        // Reset status — clear error flags
        this.overrunError = false;
        this.framingError = false;
        return true;

      case 0xea:
        this.baudDivisorLow = value & 0xff;
        return true;

      case 0xeb:
        this.baudDivisorHigh = value & 0xff;
        return true;

      default:
        return false;
    }
  }

  reset(): void {
    this.rxBuffer = [];
    this.rxReady = false;
    this.rxData = 0;
    this.overrunError = false;
    this.framingError = false;
    this.txBuffer = [];
    this.txReady = true;
    this.baudDivisorLow = 0;
    this.baudDivisorHigh = 0;
  }

  getState(): Record<string, unknown> {
    return {
      rxReady: this.rxReady,
      txReady: this.txReady,
      rxBufferLength: this.rxBuffer.length,
      txBufferLength: this.txBuffer.length,
      overrunError: this.overrunError,
      framingError: this.framingError,
      baudDivisor: (this.baudDivisorHigh << 8) | this.baudDivisorLow,
    };
  }

  // --- External interface (for terminal/peripheral bus) ---

  /** Feed a byte into the UART receive buffer (from external device) */
  putInputByte(byte: number): void {
    if (this.rxReady && this.rxBuffer.length === 0) {
      // Current byte not yet read — overrun
      this.overrunError = true;
    }
    if (!this.rxReady) {
      this.rxData = byte & 0xff;
      this.rxReady = true;
    } else if (this.rxBuffer.length < SERIAL_RECEIVE_QUEUE) {
      this.rxBuffer.push(byte & 0xff);
    } else {
      // No room behind the byte that waits: this one is lost, and the status says so.
      this.overrunError = true;
    }
  }

  /** Drain one byte from the transmit buffer (for external device) */
  getOutputByte(): number | undefined {
    return this.txBuffer.shift();
  }

  /** Drain all pending transmit bytes */
  drainOutput(): number[] {
    const bytes = this.txBuffer.splice(0);
    return bytes;
  }

  /** Check if there are bytes to transmit */
  get hasOutput(): boolean {
    return this.txBuffer.length > 0;
  }

  // --- PortProvider implementation ---

  getPorts(): PeripheralPort[] {
    return [
      {
        id: "serial-0",
        label: "RS-232 Serial Port",
        type: "serial",
        direction: "bidirectional",
        componentId: this.id,
      },
    ];
  }

  getPortHandler(portId: string): AnyPortHandler | null {
    if (portId !== "serial-0") return null;

    const handler: SerialPortHandler = {
      /** Nothing to do on the UART's side when a byte goes out of the port: what it
       *  transmits is held in its buffer (ioWrite to 0xE8) and taken by
       *  drainOutput(). The worker's frame passes each drained byte to the
       *  PeripheralBus's handler for this port, whose `send` calls this and then
       *  the connected port's receive(). */
      send: (_byte: number) => {},
      /** Called when external device sends a byte to this UART. An arrow property so
       *  `this` stays the UART however the bus invokes the handler. */
      receive: (byte: number) => {
        this.putInputByte(byte);
      },
    };
    return handler;
  }
}
