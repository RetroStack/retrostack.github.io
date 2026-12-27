/**
 * Core emulator interfaces — Bus, Components, Machine.
 * Pure TypeScript, no React dependencies.
 */

/** A component attached to the system bus */
export interface BusComponent {
  /** Unique instance identifier */
  id: string;
  /** Registry type key (e.g. "generic-ram", "z80-cpu") */
  type: string;
  /** Component category for memory map classification */
  category?: "rom" | "ram" | "io" | "video" | "other";
  /** Memory-mapped start address (for components occupying an address range) */
  start?: number;
  /** Memory-mapped size in bytes */
  size?: number;
  /**
   * Further addresses at which the same `size` bytes answer: where a board
   * leaves address lines undecoded, a chip is seen again higher up.
   */
  mirrors?: readonly number[];
  /** I/O port range this component responds to (inclusive) */
  ioPortRange?: { start: number; end: number };

  /** Memory read — return byte at address, or undefined if not handled */
  read?(address: number): number | undefined;
  /** Memory write — return true if handled */
  write?(address: number, value: number): boolean;

  /** I/O port read (Z80/8080/8085 only) */
  ioRead?(port: number): number | undefined;

  /**
   * What `read` would return, with nothing in the chip changed by it. Only a
   * chip whose read changes something has one: a flag that drops, a received
   * byte that is taken. A debugger looking at memory goes by it, so that
   * looking is not the program reading.
   */
  peek?(address: number): number | undefined;
  /** The same for `ioRead`. */
  ioPeek?(port: number): number | undefined;
  /** I/O port write (Z80/8080/8085 only) */
  ioWrite?(port: number, value: number): boolean;

  /** Second-phase init, called once by Machine after every component is on the bus.
   *  For components that have to route to their siblings (e.g. the C64 PLA) — the
   *  constructor only receives its own config, so there is nothing to resolve against
   *  until the machine is fully built. */
  attach?(bus: Bus): void;

  /** Reset the component to initial state */
  reset(): void;

  /** Return current internal state for debugger inspection */
  getState(): Record<string, unknown>;

  /** Called each frame/step with elapsed T-states for timing-sensitive components */
  tick?(tStates: number): void;

  /**
   * Return extra state to include in frame data for UI rendering. `running`
   * says whether the machine is executing, for the few things that look
   * different then: a front panel's lamps.
   */
  getFrameState?(running?: boolean): Record<string, unknown>;

  /** Assert INT/IRQ line */
  interruptRequest?(): boolean;
  /**
   * Which of the CPU's interrupt inputs `interruptRequest` is wired to, on a
   * CPU with more than one and a board that wires this chip to one of them.
   * With none named it is the CPU's INT/IRQ, as it was for every chip.
   */
  interruptLine?: InterruptLine;

  /** Assert NMI line (Z80, 6502) */
  nmiRequest?(): boolean;
}

/** CPU-specific extension of BusComponent */
export interface CpuComponent extends BusComponent {
  /** Execute one instruction, return T-states consumed */
  step(): number;
  /** Program counter */
  pc: number;
  /** Is CPU halted? */
  halted: boolean;
  /** Handle pending interrupts, return T-states consumed (0 if none) */
  handleInterrupts(): number;
  /** Trigger a non-maskable interrupt directly, return T-states consumed */
  triggerNmi?(): number;
  /** Wire CPU to a bus (called by Machine after construction) */
  setBus(bus: Bus): void;

  /**
   * Write one register by name, case-insensitively. Returns false if the CPU has no
   * register by that name, so a caller can report the miss rather than assume it worked.
   */
  setRegister(name: string, value: number): boolean;

  /**
   * Restore the state produced by getState(). The inverse of that method, and the reason
   * savestates can carry a register file at all — reflection over the emulator object
   * could not reach registers, which live in a sub-object on every one of these CPUs.
   */
  setState(state: Record<string, unknown>): void;
}

/** The 8085's interrupt inputs beside INTR: the three restarts, and TRAP. */
export const INTERRUPT_LINES = ["rst55", "rst65", "rst75", "trap"] as const;
export type InterruptLine = (typeof INTERRUPT_LINES)[number];

/** A line as a machine's definition names it for a chip; undefined where it names none. */
export function interruptLineOf(value: unknown, chip: string): InterruptLine | undefined {
  if (value === undefined) return undefined;
  if (INTERRUPT_LINES.includes(value as InterruptLine)) return value as InterruptLine;
  throw new TypeError(`${chip}: ${JSON.stringify(value)} is not an interrupt line. The lines are ${INTERRUPT_LINES.join(", ")}.`);
}

/** The system bus connecting all components */
export interface Bus {
  /** Read a byte from memory address */
  readByte(address: number): number;
  /**
   * Read a byte past the read hooks: for looking at memory, which is not the
   * program reading it and sets off no watchpoint. The system bus has it; a
   * stand-in for one need not.
   */
  readByteRaw?(address: number): number;
  /** The same for a port: read as a debugger looks at it, with nothing in a chip changed. */
  ioReadRaw?(port: number): number;
  /** Write a byte to memory address */
  writeByte(address: number, value: number): void;
  /** Read a 16-bit word in little-endian byte order (lo at address, hi at address+1).
   *  Motorola CPUs (6800, 6502) that need big-endian should call readByte() directly. */
  readWord(address: number): number;
  /** Write a 16-bit word in little-endian byte order (lo at address, hi at address+1).
   *  Motorola CPUs (6800, 6502) that need big-endian should call writeByte() directly. */
  writeWord(address: number, value: number): void;
  /** Read from I/O port (Z80/8080/8085) */
  ioRead(port: number): number;
  /** Write to I/O port (Z80/8080/8085) */
  ioWrite(port: number, value: number): void;
  /** Get component by id */
  getComponent(id: string): BusComponent | undefined;
  /** Get all components */
  getComponents(): readonly BusComponent[];
  /** Tick all timing-sensitive components */
  tick(tStates: number): void;
  /** Check for interrupt requests from any component that names no line of its own */
  checkInterrupts(): boolean;
  /** Whether a component wired to this input of the CPU asks. A stand-in for the system bus need not have it. */
  checkInterruptLine?(line: InterruptLine): boolean;
  /** Check for NMI requests */
  checkNmi(): boolean;
}

// --- Component capability interfaces ---
// Use these with type predicates for compile-time safe capability checks
// instead of duck-typing (`"loadDisk" in comp`).

/** Component that provides a display buffer for rendering. */
export interface DisplayCapable {
  getDisplayBuffer(): Uint8Array;
}

/** Component that supports debug writes (bypassing ROM protection). */
export interface DebugWritable {
  debugWrite(address: number, value: number): boolean;
}

/**
 * A component that holds memory a saved state keeps: RAM, the RAM a screen
 * is drawn from, the RAM inside an 8155. A state takes it and puts it back
 * as it is, and not through the bus: there the bytes around it are
 * registers, and what the bus shows at an address is not always the RAM
 * that is there.
 */
export interface MemoryHolder {
  getData(): Uint8Array;
  loadData(data: Uint8Array, offset?: number): void;
}

/** Component that can load ROM data. */
export interface RomLoadable {
  loadFromBuffer(data: Uint8Array): void;
  loadFromBase64(base64: string): void;
  isLoaded(): boolean;
}

/** Component that supports floppy disk I/O. */
export interface DiskCapable {
  loadDisk(drive: number, data: Uint8Array, format: string): void;
  ejectDisk(drive: number): void;
  /** The disk in a drive as the file it is now, with what was written to it; null for a drive without one. */
  getDiskBytes(drive: number): Uint8Array | null;
  /** Each drive: where its head is, whether it holds a disk, and whether the machine has it in use now. */
  getDriveState(): { drive: number; track: number; loaded: boolean; active: boolean }[];
}

/** Component that supports cassette tape I/O. */
export interface CassetteCapable {
  loadTape(data: Uint8Array): void;
  loadTransitions?(transitions: unknown[]): void;
  startRecording(): void;
  stopRecording(): Uint8Array;
  /** Stop a playing tape where it is; it stays in the deck. */
  stop(): void;
  /** Wind the tape back to its start and play it from there. */
  rewind(): void;
  eject(): void;
  mode: "idle" | "playing" | "recording";
  tStateCounter: number;
}

// --- Type predicates ---

export function isDisplayCapable(c: BusComponent): c is BusComponent & DisplayCapable {
  return "getDisplayBuffer" in c;
}

export function isDebugWritable(c: BusComponent): c is BusComponent & DebugWritable {
  return "debugWrite" in c;
}

export function isRomLoadable(c: BusComponent): c is BusComponent & RomLoadable {
  return "loadFromBuffer" in c && "isLoaded" in c;
}

export function isDiskCapable(c: BusComponent): c is BusComponent & DiskCapable {
  return "loadDisk" in c && "ejectDisk" in c;
}

export function isCassetteCapable(c: BusComponent): c is BusComponent & CassetteCapable {
  return "loadTape" in c && "startRecording" in c;
}

/** Emulator execution state */
export type EmulatorRunState = "stopped" | "running" | "paused" | "stepping";

/** Full emulator state snapshot */
export interface EmulatorState {
  runState: EmulatorRunState;
  machineId: string;
  cpuState: Record<string, unknown>;
  totalCycles: number;
  totalFrames: number;
}
