import type { BusComponent, InterruptLine } from "@/tools/ide/lib/types/emulator";
import { interruptLineOf } from "@/tools/ide/lib/types/emulator";
import { parseComponentRange } from "@/tools/ide/lib/core/emulator/components/config-utils";
import { parseNum } from "@/tools/ide/lib/parse-num";

/** Command register: which way ports A and B face, what port C is, and what the timer is told. */
const COMMAND_PA_OUT = 0x01;
const COMMAND_PB_OUT = 0x02;
const COMMAND_PC_MASK = 0x0c;
/** Port C as six inputs (ALT 1) and as six outputs (ALT 2). The two strobed modes between are not modelled. */
const COMMAND_PC_IN = 0x00;
const COMMAND_PC_OUT = 0x0c;
const COMMAND_TIMER_MASK = 0xc0;
const COMMAND_TIMER_STOP = 0x40;
const COMMAND_TIMER_STOP_AFTER_TC = 0x80;
const COMMAND_TIMER_START = 0xc0;
/** Status register: the timer reached its terminal count. The other six bits belong to the strobed modes. */
const STATUS_TIMER = 0x40;
/** The timer's mode, in the top two bits of its high register: start again at the terminal count; pulse at it. */
const TIMER_AUTO_RELOAD = 0x40;
const TIMER_TC_PULSE = 0x80;

/**
 * Intel 8155 RAM + I/O + Timer.
 * Used by: SDK-85
 * Contains: 256 bytes RAM, three I/O ports (A and B of eight bits, C of six) + timer
 *
 * The RAM is in memory, from `start`. The six registers are I/O ports, from
 * `ioPortBase` (20H on the SDK-85): they used to sit in memory on top of the
 * RAM's first six bytes, which is where a program is loaded.
 *
 * The registers as MAME's i8155 device has them. Register 0 is the command
 * when written and the status when read; a port reads its pins as an input
 * and its latch as an output; and the timer is loaded and started by the
 * command, counts the clock it is ticked with, and raises the status's timer
 * flag at the terminal count of a pulse mode.
 *
 * A `timerOut` in the config says which of the CPU's inputs the board wires
 * TIMER OUT to: TRAP on the SDK-85, whose monitor single-steps by it. The
 * output is taken for its rising edge, which every mode has as a count ends.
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
  private status = 0;
  private portA = 0;
  private portB = 0;
  private portC = 0;
  /** The timer's two registers: fourteen bits of count under two of mode. */
  private countLength = 0;
  /** What the running count was started from. */
  private countLoaded = 0;
  private timerCounter = 0;
  private timerRunning = false;
  /** The CPU input the board wires TIMER OUT to: TRAP on the SDK-85. With none, the output reaches nothing. */
  readonly interruptLine?: InterruptLine;
  /** TIMER OUT's rising edge: up from the tick the count ended in until the next. */
  private timerOut = false;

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
    this.interruptLine = interruptLineOf(config.timerOut, "chip-8155 timerOut");
  }

  /** TIMER OUT, on the line the board wires it to. In every mode it rises as a count ends. */
  interruptRequest(): boolean {
    return this.interruptLine !== undefined && this.timerOut;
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

  /** What a read of the port would give, with nothing changed by it: for a debugger looking at it. */
  ioPeek(port: number): number | undefined {
    return this.ioRead(port, true);
  }

  /** Its 256 bytes of RAM as they are, for a saved state: on an SDK-85 that is where the program is. */
  getData(): Uint8Array {
    return this.ram;
  }

  loadData(data: Uint8Array, offset = 0): void {
    this.ram.set(data, offset);
  }

  ioRead(port: number, quiet = false): number | undefined {
    switch (port - this.ioPortRange.start) {
      case 0: {
        // The status, which reading clears the timer flag of. The command cannot be read back.
        const status = this.status;
        if (!quiet) this.status &= ~STATUS_TIMER;
        return status;
      }
      case 1: return (this.command & COMMAND_PA_OUT) ? this.portA : this.inputA; // Port A
      case 2: return (this.command & COMMAND_PB_OUT) ? this.portB : this.inputB; // Port B
      case 3: return 0xc0 | this.readPortC(); // six pins; the two bits it has not got read as ones
      case 4: return this.count() & 0xff;
      case 5: return ((this.count() >> 8) & 0x3f) | ((this.countLoaded >> 8) & 0xc0);
    }
    return undefined;
  }

  private readPortC(): number {
    switch (this.command & COMMAND_PC_MASK) {
      case COMMAND_PC_IN: return this.inputC & 0x3f;
      case COMMAND_PC_OUT: return this.portC;
      default: return 0; // the strobed modes
    }
  }

  /** What the timer's registers read as: what is left of a running count, or the count they were given. */
  private count(): number {
    return this.timerRunning ? this.timerCounter : this.countLength & 0x3fff;
  }

  ioWrite(port: number, value: number): boolean {
    switch (port - this.ioPortRange.start) {
      case 0: this.writeCommand(value); return true;
      // A latch is written whichever way its port faces, and is on the pins once it faces out.
      case 1: this.portA = value; return true;
      case 2: this.portB = value; return true;
      case 3: this.portC = value & 0x3f; return true;
      // The count is only kept here: the command starts the timer, and a running one takes it at its next start.
      case 4: this.countLength = (this.countLength & 0xff00) | value; return true;
      case 5: this.countLength = (value << 8) | (this.countLength & 0xff); return true;
    }
    return false;
  }

  private writeCommand(value: number): void {
    this.command = value;
    switch (value & COMMAND_TIMER_MASK) {
      case COMMAND_TIMER_STOP:
        this.timerRunning = false;
        break;
      case COMMAND_TIMER_START:
        // A timer that is running goes on to its terminal count and takes the new count there.
        if (!this.timerRunning) this.loadTimer();
        break;
      // No timer bits leave it as it is; STOP AFTER TC is acted on when the count ends.
    }
  }

  /** Start a count from the registers. A count below 2 is none, and stops the timer. */
  private loadTimer(): void {
    this.countLoaded = this.countLength;
    this.timerCounter = this.countLength & 0x3fff;
    this.timerRunning = this.timerCounter >= 2;
  }

  tick(tStates: number): void {
    this.timerOut = false;
    if (!this.timerRunning) return;
    this.timerCounter -= tStates;
    while (this.timerRunning && this.timerCounter <= 0) {
      const mode = (this.countLoaded >> 8) & 0xc0;
      if (mode & TIMER_TC_PULSE) this.status |= STATUS_TIMER;
      this.timerOut = true;
      const over = -this.timerCounter;
      if ((mode & TIMER_AUTO_RELOAD) && (this.command & COMMAND_TIMER_MASK) !== COMMAND_TIMER_STOP_AFTER_TC) {
        this.loadTimer();
        this.timerCounter -= over;
      } else {
        this.timerRunning = false;
      }
    }
  }

  reset(): void {
    this.ram.fill(0);
    // RESET makes every port an input and stops the timer. The count registers are kept.
    this.command &= ~(COMMAND_PA_OUT | COMMAND_PB_OUT | COMMAND_PC_MASK);
    this.portA = this.portB = this.portC = 0;
    this.status &= ~STATUS_TIMER;
    this.timerRunning = false;
    this.timerOut = false;
  }

  getState(): Record<string, unknown> {
    return {
      command: this.command,
      portA: this.portA, portB: this.portB, portC: this.portC,
      timerCounter: this.timerCounter,
      timerRunning: this.timerRunning,
    };
  }

  setPortAInput(value: number): void { this.inputA = value; }
  setPortBInput(value: number): void { this.inputB = value; }
  setPortCInput(value: number): void { this.inputC = value; }
}
