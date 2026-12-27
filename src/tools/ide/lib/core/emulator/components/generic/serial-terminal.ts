import type { Bus, BusComponent } from "@/tools/ide/lib/types/emulator";
import { SERIAL_RECEIVE_QUEUE } from "@/tools/ide/lib/types/peripheral-port";
import { parseNum } from "@/tools/ide/lib/parse-num";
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

/** One of the terminal's ports as the machine's config names it; null where it names none. */
function port(config: Record<string, unknown>, name: string): number | null {
  const value = config[name];
  if (value === undefined) return null;
  if (typeof value !== "string" && typeof value !== "number") throw new TypeError(`serial-terminal config "${name}" must be a number or a string, got ${typeof value}`);
  const parsed = parseNum(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 0xff) throw new TypeError(`serial-terminal config "${name}" is not an I/O port: ${JSON.stringify(value)}`);
  return parsed;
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
 *
 * A board with no UART chip of its own has the terminal on two I/O ports instead: set
 * `dataPort` and `statusPort`. A write to the data port is shown, a read of it takes the
 * next key typed, and the status port says whether one waits (bit 0) and that there is
 * room to send (bit 1, always). The 8085 SBC named neither, so its `OUT 01H` reached
 * nothing and no instruction could read a key.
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
  /** The two I/O ports the terminal answers at, where the machine names them. */
  private readonly dataPort: number | null;
  private readonly statusPort: number | null;

  constructor(id: string, config: Record<string, unknown>) {
    this.id = id;
    const cols = (config.cols as number) ?? 80;
    const rows = (config.rows as number) ?? 24;
    this.tb = new TerminalBuffer(cols, rows);
    this.uartId = typeof config.uart === "string" ? config.uart : null;
    this.dataPort = port(config, "dataPort");
    this.statusPort = port(config, "statusPort");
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
    // No UART configured (the 8085 SBC, whose programs read the terminal at its
    // ports): hold the byte for a read of the data port. What nobody reads is
    // held only so far; a key typed after that is lost.
    if (this.rxBuffer.length < SERIAL_RECEIVE_QUEUE) this.rxBuffer.push(byte & 0xff);
  }

  /** Check if there's data waiting to be read by the CPU */
  hasRxData(): boolean {
    return this.rxBuffer.length > 0;
  }

  /** Read next byte from keyboard buffer */
  readRxByte(): number {
    return this.rxBuffer.shift() ?? 0;
  }

  ioRead(port: number, quiet = false): number | undefined {
    const p = port & 0xff;
    // Bit 0: a key waits. Bit 1: room to send, which a screen always has.
    if (p === this.statusPort) return (this.rxBuffer.length > 0 ? 0x01 : 0x00) | 0x02;
    if (p === this.dataPort) return quiet ? (this.rxBuffer[0] ?? 0) : this.readRxByte();
    return undefined;
  }

  /** What a read would give, with no key taken by it: for a debugger looking at the port. */
  ioPeek(port: number): number | undefined {
    return this.ioRead(port, true);
  }

  ioWrite(port: number, value: number): boolean {
    if (this.dataPort === null || (port & 0xff) !== this.dataPort) return false;
    this.receiveByte(value & 0xff);
    return true;
  }

  getDisplayBuffer(): Uint8Array {
    return this.tb.data;
  }

  getCursor(): { x: number; y: number } {
    return { x: this.tb.cursorX, y: this.tb.cursorY };
  }
}
