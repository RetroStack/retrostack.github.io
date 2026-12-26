/**
 * Worker ↔ Main thread message protocol.
 */
import type { FrontPanelAction } from "@/tools/ide/lib/core/emulator/components/generic/front-panel";
import type { BasicVariable } from "@/tools/ide/lib/types/basic";
import type { PeripheralOutput } from "@/tools/ide/lib/types/peripheral-port";

export interface AddressSpace {
  id: string;        // "memory" | "io"
  label: string;     // "Memory" | "I/O Ports"
  addressBits: number; // 16 or 8
  size: number;      // 0x10000 or 0x100
}

/**
 * A machine as a saved state holds it, in the shape that crosses to the page
 * and is kept there for the next visit. `memory` is each memory-holding
 * component's bytes, with the component's id.
 */
export interface StateSnapshot {
  cpuState: Record<string, unknown>;
  memory: [string, Uint8Array][];
  totalCycles: number;
  timestamp: number;
}

/**
 * A read's own id. A command that carries one is answered with the same id,
 * and the main thread hands that answer to whoever asked rather than to the
 * panels, so an agent's read never replaces what a panel shows.
 */
export interface Requested {
  requestId?: number;
}

// Messages from Main → Worker
export type WorkerCommand =
  | { type: "loadMachine"; configJson: string }
  | { type: "loadProgram"; binary: ArrayBuffer; address: number; debug?: boolean; /** False for every segment of a build but the first: execution starts at the first. */ setPc?: boolean }
  | { type: "loadRom"; componentId: string; data: ArrayBuffer }
  | { type: "start" }
  | { type: "pause" }
  | { type: "step" }
  | { type: "stepOver" }
  | { type: "stepOut" }
  | { type: "reset" }
  | { type: "nmi" }
  | { type: "cpuReset" }
  | { type: "setBreakpoints"; breakpoints: { address: number; condition?: string; action?: "pause" | "log"; logExpression?: string }[] }
  | ({ type: "readMemory"; address: number; length: number; space?: string } & Requested)
  /** Sent only by tests: the IDE writes memory with debugWriteMemory, which ignores ROM protection. */
  | { type: "writeMemory"; address: number; data: number[]; space?: string }
  | { type: "debugWriteMemory"; address: number; data: number[]; space?: string }
  | { type: "getMemoryMap" }
  | { type: "getAddressSpaces" }
  | { type: "keyDown"; key: string; code: number }
  | { type: "keyUp"; key: string; code: number }
  /**
   * An Altair's or IMSAI's front panel: set its sixteen switches (`value`),
   * work EXAMINE or DEPOSIT, or just read it. Asked with an id, it answers
   * with the lamps as that left them.
   */
  | ({ type: "frontPanel"; action: "switches" | "read" | FrontPanelAction; value?: number } & Requested)
  /** Let go of every key the worker is holding down (focus loss, pause, breakpoint). */
  | { type: "releaseAllKeys" }
  | ({ type: "getDisassembly"; address: number; count: number } & Requested)
  | ({ type: "getStack"; sp: number; count: number } & Requested)
  | { type: "setThrottle"; enabled: boolean }
  | { type: "setLiveDebugInfo"; enabled: boolean }
  | { type: "setExecutionLog"; enabled: boolean }
  | { type: "refreshDebugInfo" }
  /** Put a tape in the deck. Answered with the deck's state and what the tape's reader left out of it, or with why the tape could not be read. */
  | ({ type: "cassetteLoad"; data: ArrayBuffer; filename?: string } & Requested)
  | { type: "cassetteRecord" }
  /** Stop a playing tape where it is, or end a recording. Answered with what the deck then holds. */
  | ({ type: "cassetteStop" } & Requested)
  /** Wind the tape back to its start and play it from there. Answered the same way. */
  | ({ type: "cassetteRewind" } & Requested)
  | { type: "cassetteEject" }
  | { type: "diskLoad"; drive: number; data: ArrayBuffer; format: string }
  | { type: "diskEject"; drive: number }
  /** Ask for the disk in a drive as the file it is now. Answered with `diskData`, or an `error` where there is none. */
  | ({ type: "diskSave"; drive: number } & Requested)
  // The Stringy Floppy's wafer, worked by hand as its panel does. Each is answered with what the drive holds.
  | ({ type: "waferLoad"; data: ArrayBuffer; writeProtect?: boolean } & Requested)
  | ({ type: "waferBlank"; size: number } & Requested)
  | ({ type: "waferEject" } & Requested)
  /** The wafer as the file it is now, with what a program wrote to it. */
  | ({ type: "waferSave" } & Requested)
  /** Which of the joystick's five switches are closed now. A machine with no joystick takes no notice. */
  | { type: "joystickState"; up: boolean; down: boolean; left: boolean; right: boolean; fire: boolean }
  /** Print what the screen shows onto the printer's paper, as the Screen Printer peripheral does. Answered with the text. */
  | ({ type: "screenCapture" } & Requested)
  // Peripheral bus commands
  | { type: "connectPorts"; portKeyA: string; portKeyB: string }
  | { type: "disconnectPort"; portKey: string }
  | { type: "getAvailablePorts"; filterType?: string }
  | { type: "getPortConnections" }
  // Dynamic component management
  | { type: "addComponent"; componentType: string; componentId: string; config: Record<string, unknown> }
  | { type: "removeComponent"; componentId: string }
  // Serial terminal bridge
  | { type: "serialInput"; byte: number; portKey?: string }
  // BASIC program injection
  | { type: "loadBasicProgram"; binary: ArrayBuffer; address: number; patches: { address: number; value: number }[]; autoRun: boolean }
  // BASIC debugging
  /** Run to the program's next line: the cell the interpreter keeps the current line's number in, and the program's line numbers. */
  | { type: "stepBasicLine"; lineNumberAddress: number; lineNumbers: number[] }
  /** The BASIC lines a run stops on, and the cell the interpreter keeps the current line's number in. An empty list takes them away. */
  | { type: "setBasicBreakpoints"; lineNumberAddress: number; lines: number[] }
  /** The simple variables of the machine's BASIC, by its dialect's id. Answered with none for a dialect whose table cannot be read. */
  | ({ type: "readBasicVariables"; dialect: string } & Requested)
  // Watch expressions
  | ({ type: "evalWatchExpressions"; expressions: { id: string; expr: string }[] } & Requested)
  // Register editing
  | { type: "writeRegister"; register: string; value: number }
  // Memory search
  | ({ type: "searchMemory"; pattern: number[]; startAddress: number; space?: string } & Requested)
  // Memory watchpoints
  | { type: "setWatchpoints"; watchpoints: { address: number; size: number; type: "read" | "write" | "readwrite" }[] }
  // Savestates
  | ({ type: "saveState"; slotName: string } & Requested)
  | ({ type: "loadState"; slotName: string } & Requested)
  | ({ type: "listStates" } & Requested)
  | ({ type: "deleteState"; slotName: string } & Requested)
  // The loaded machine's states as the page kept them from an earlier visit. Answered with the machine's slots.
  | ({ type: "restoreStates"; states: { slotName: string; state: StateSnapshot }[] } & Requested);

// Messages from Worker → Main
export type WorkerEvent =
  | {
      type: "frame";
      cpuState: Record<string, unknown>;
      displayBuffer: ArrayBuffer;
      totalCycles: number;
    }
  | { type: "paused"; reason: "breakpoint" | "step" | "user" | "halt"; address: number }
  | { type: "stopped" }
  /**
   * The emulation loop is running.
   *
   * The worker says so rather than the UI assuming it. `start()` used to set
   * "running" on the main thread the instant it posted the command, which lost a
   * race against the `stopped` that a just-posted `reset` was about to produce:
   * Build & Run reset, then started, and the reset's reply landed after the
   * optimistic "running" and overwrote it. The status bar then read "Ready" for
   * the whole run, Machine Reset stayed disabled and F5 restarted instead of
   * pausing, while the machine was in fact executing.
   */
  | { type: "running" }
  /**
   * `fatal` means the emulation loop has stopped; the UI must drop to "stopped".
   * With a `requestId` it is the answer to the command asked under that id:
   * the command failed, or there was nothing to answer it with.
   */
  | ({ type: "error"; message: string; fatal?: boolean } & Requested)
  /** `machineId` is the loaded config's id, so the main thread can tell which switch finished. */
  | { type: "machineLoaded"; machineId: string | null; missingRoms: string[] }
  /** Whether the machine has a cassette interface and a floppy disk controller, as it stands now. */
  | { type: "mediaInterfaces"; cassette: boolean; disk: boolean }
  | ({
      type: "memoryData";
      address: number;
      data: ArrayBuffer;
      space: string;
    } & Requested)
  | { type: "addressSpaces"; spaces: AddressSpace[] }
  | { type: "ready" }
  | ({
      type: "disassembly";
      lines: {
        address: number;
        bytes: number[];
        mnemonic: string;
        operands: string;
        isCurrentPC: boolean;
        hasBreakpoint: boolean;
      }[];
    } & Requested)
  | ({ type: "stackData"; entries: { address: number; value: number }[] } & Requested)
  | ({ type: "frontPanelState"; address: number; data: number; status: number; switches: number } & Requested)
  | { type: "memoryMap"; regions: MemoryRegion[] }
  | { type: "throttleChanged"; throttled: boolean }
  | { type: "executionLog"; entries: ExecutionLogEntry[] }
  /**
   * The deck: where the tape stands and how long it is, in ticks of the machine's clock, and how many of those make a second.
   * `warnings` comes with the state that follows a tape going in, and with no other: what the tape's reader could not
   * play as the tape asks, and played it without.
   */
  | ({ type: "cassetteState"; mode: "idle" | "playing" | "recording"; position: number; length: number; clockHz: number; warnings?: string[] } & Requested)
  | { type: "cassetteData"; data: ArrayBuffer }
  | { type: "diskState"; drives: { drive: number; track: number; loaded: boolean; active: boolean }[] }
  | ({ type: "diskData"; drive: number; data: ArrayBuffer } & Requested)
  /** What the Stringy Floppy holds after a wafer was put in, made or taken out. */
  | ({ type: "waferState"; loaded: boolean; length: number; writeProtected: boolean } & Requested)
  | ({ type: "waferData"; data: ArrayBuffer } & Requested)
  /** What the Screen Printer printed: the screen's lines. */
  | ({ type: "screenCaptured"; text: string } & Requested)
  // Peripheral bus events
  | { type: "availablePorts"; ports: { id: string; label: string; type: string; direction: string; componentId: string }[] }
  | { type: "portConnections"; connections: [string, string][] }
  // Serial output (from UART → terminal)
  | { type: "serialOutput"; bytes: number[]; portKey?: string }
  // One OutputProvider's output for the frame; the main thread routes it by `output.kind`
  | { type: "peripheralOutput"; componentId: string; output: PeripheralOutput }
  // BASIC debug events
  | { type: "basicLinePaused"; basicLineNumber: number; address: number }
  | ({ type: "basicVariables"; variables: BasicVariable[] } & Requested)
  // Watch expression results
  | ({ type: "watchValues"; values: { id: string; value: string }[] } & Requested)
  /** How often each breakpoint's address has been reached, sent with the debugger's other readings. */
  | { type: "breakpointHits"; hits: { address: number; count: number }[] }
  // Memory search result
  | ({ type: "searchResult"; address: number; found: boolean } & Requested)
  // Savestate events
  // With the state itself, for the page to keep, and the state that was let go to make room for it, if one was.
  | ({ type: "stateSaved"; slotName: string; state: StateSnapshot; dropped: { machineId: string; slotName: string } | null } & Requested)
  | ({ type: "stateLoaded"; slotName: string } & Requested)
  | ({ type: "stateDeleted"; slotName: string } & Requested)
  | ({ type: "stateList"; slots: string[] } & Requested)
  | ({ type: "stateError"; message: string } & Requested);

/** Maximum number of execution log entries retained. */
export const EXECUTION_LOG_CAP = 1000;

export interface ExecutionLogEntry {
  address: number;
  cycle: number;
  bytes: number[];
  mnemonic: string;
  operands: string;
  changes: { reg: string; from: number; to: number }[];
  memWrites: { address: number; from: number; value: number }[];
  /** What it read from memory, other than its own bytes. */
  memReads: { address: number; value: number }[];
}

export interface MemoryRegion {
  id: string;
  label: string;
  start: number;
  size: number;
  type: "rom" | "ram" | "io" | "video" | "other";
}
