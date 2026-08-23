import type { Bus, BusComponent } from "@/tools/ide/lib/types/emulator";
import { TerminalBuffer } from "./terminal-buffer";

/** The half of a UART a terminal talks to: bytes out to the screen, bytes in from keys. */
interface SerialUart {
  onTransmitByte(callback: (byte: number) => void): void;
  receiveFromExternal(byte: number): void;
}

function isSerialUart(c: BusComponent | undefined): c is BusComponent & SerialUart {
  const u = c as Partial<SerialUart> | undefined;
  return typeof u?.onTransmitByte === "function" && typeof u?.receiveFromExternal === "function";
}

/**
 * Serial terminal (UART).
 * Used by: Generic 8085 SBC, connected to ACIA on SWTPC
 *
 * The terminal is only a screen and a keyboard — a UART puts bytes on the wire. Until the
 * two were connected, receiveByte() had no callers anywhere in the repo: the SWTPC's ACIA
 * transmitted into a callback nobody had registered, so its serial output went nowhere and
 * the terminal rendered an empty screen forever. Set `uart` in the component config to the
 * id of the UART this terminal is plugged into.
 */
export class SerialTerminal implements BusComponent {
  readonly id: string;
  readonly type = "serial-terminal";
  readonly category = "other" as const;

  private txBuffer: number[] = [];
  private rxBuffer: number[] = [];
  private tb: TerminalBuffer;
  private readonly uartId: string | null;
  private uart: (BusComponent & SerialUart) | null = null;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const cols = (config.cols as number) ?? 80;
    const rows = (config.rows as number) ?? 24;
    this.tb = new TerminalBuffer(cols, rows);
    this.uartId = typeof config.uart === "string" ? config.uart : null;
  }

  attach(bus: Bus): void {
    const uart = this.uartId ? bus.getComponent(this.uartId) : undefined;
    if (!isSerialUart(uart)) return;
    this.uart = uart;
    uart.onTransmitByte((byte) => this.receiveByte(byte));
  }

  reset(): void {
    this.txBuffer = [];
    this.rxBuffer = [];
    this.tb.clear();
  }

  getState(): Record<string, unknown> {
    return {
      txBufferLen: this.txBuffer.length,
      rxBufferLen: this.rxBuffer.length,
      cursorX: this.tb.cursorX,
      cursorY: this.tb.cursorY,
    };
  }

  /** Receive a byte from the serial line (display it) */
  receiveByte(byte: number): void {
    this.tb.putChar(byte);
  }

  /** Send a byte from keyboard to the serial line */
  sendByte(byte: number): void {
    if (this.uart) {
      this.uart.receiveFromExternal(byte & 0xff);
      return;
    }
    // No UART configured (e.g. the 8085 SBC, whose ROM polls the terminal directly):
    // hold the byte for readRxByte().
    this.rxBuffer.push(byte & 0xff);
  }

  /** Check if there's data waiting to be read by the CPU */
  hasRxData(): boolean {
    return this.rxBuffer.length > 0;
  }

  /** Read next byte from keyboard buffer */
  readRxByte(): number {
    return this.rxBuffer.shift() ?? 0;
  }

  getDisplayBuffer(): Uint8Array {
    return this.tb.data;
  }

  getCursor(): { x: number; y: number } {
    return { x: this.tb.cursorX, y: this.tb.cursorY };
  }
}
