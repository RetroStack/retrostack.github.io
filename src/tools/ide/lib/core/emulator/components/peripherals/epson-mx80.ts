import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import { parseNum } from "@/tools/ide/lib/parse-num";
import type {
  PeripheralPort,
  AnyPortHandler,
  SerialPortHandler,
  ParallelPortHandler,
  PortProvider,
  OutputProvider,
  PeripheralOutput,
} from "@/tools/ide/lib/types/peripheral-port";

/**
 * Epson MX-80 Line Printer emulation.
 *
 * Can be connected via:
 *   - Memory-mapped parallel port at 0x37E8 (TRS-80 EI printer port)
 *   - Serial port via PeripheralBus (RS-232 connection)
 *
 * Memory-mapped interface (active only when configured with start address):
 *   Read 0x37E8:  Status — bit 4=selected, bit 5=ready (0x30 when ready)
 *   Write 0x37E8: Print character byte
 *
 * All received characters are buffered for the UI to display.
 */
export class EpsonMX80 implements BusComponent, PortProvider, OutputProvider {
  readonly id: string;
  readonly type = "epson-mx80";
  readonly category = "io" as const;

  readonly start: number;
  readonly size?: number;
  private readonly hasMemoryMapping: boolean;

  /** Characters waiting to be sent to the UI panel */
  private outputBuffer: number[] = [];
  /** All printed text (for full output history) */
  private printedText = "";
  private busy = false;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const start = config.start as string | number | undefined;
    if (start !== undefined) {
      this.start = parseNum(start);
      this.size = 1;
      this.hasMemoryMapping = true;
    } else {
      this.start = -1;
      this.hasMemoryMapping = false;
    }
  }

  read(address: number): number | undefined {
    if (!this.hasMemoryMapping || address !== this.start) return undefined;
    // Status: bit 4 = selected, bit 5 = paper not empty / ready
    return this.busy ? 0x10 : 0x30;
  }

  write(address: number, value: number): boolean {
    if (!this.hasMemoryMapping || address !== this.start) return false;
    this.acceptByte(value);
    return true;
  }

  reset(): void {
    this.outputBuffer = [];
    this.busy = false;
    // Keep printedText history across resets
  }

  getState(): Record<string, unknown> {
    return {
      busy: this.busy,
      outputBufferLength: this.outputBuffer.length,
      printedLength: this.printedText.length,
    };
  }

  /** Accept a byte for printing */
  private acceptByte(byte: number): void {
    this.outputBuffer.push(byte & 0xff);
    // Build printable text
    if (byte === 0x0d) {
      // CR — ignore (we use LF for line breaks)
    } else if (byte === 0x0a) {
      this.printedText += "\n";
    } else if (byte >= 0x20 && byte < 0x7f) {
      this.printedText += String.fromCharCode(byte);
    }
  }

  /** Get all printed text (for UI) */
  getPrintedText(): string {
    return this.printedText;
  }

  /** Clear print history */
  clearHistory(): void {
    this.printedText = "";
  }

  /** This frame's printed bytes; the worker drains every OutputProvider once per frame. */
  drainPeripheralOutput(): PeripheralOutput | null {
    const bytes = this.outputBuffer.splice(0);
    return bytes.length > 0 ? { kind: "printer", bytes } : null;
  }

  // --- PortProvider ---

  getPorts(): PeripheralPort[] {
    return [
      {
        id: "serial-in",
        label: "Serial Input",
        type: "serial",
        direction: "in",
        componentId: this.id,
      },
      {
        id: "parallel-in",
        label: "Centronics Parallel",
        type: "parallel",
        direction: "in",
        componentId: this.id,
      },
    ];
  }

  getPortHandler(portId: string): AnyPortHandler | null {
    // Arrow properties keep `this` bound to the printer; the bus calls these as plain
    // functions (`handler.receive(byte)`), never with a rebound receiver.
    if (portId === "serial-in") {
      return {
        send: () => {},
        receive: (byte: number) => { this.acceptByte(byte); },
      } satisfies SerialPortHandler;
    }
    if (portId === "parallel-in") {
      return {
        sendData: () => {},
        receiveData: (data: number) => { this.acceptByte(data); },
        setControl: () => {},
        getStatus: () => false,
      } satisfies ParallelPortHandler;
    }
    return null;
  }
}
