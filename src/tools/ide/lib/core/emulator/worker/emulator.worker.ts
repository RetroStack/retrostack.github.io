/**
 * Emulator Web Worker.
 * Runs the machine emulation loop off the main thread.
 */
import { ExecutionLog } from "./execution-log";
import type { Requested, WorkerCommand, WorkerEvent } from "./protocol";
import { SavedStates } from "./saved-states";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import type { BusComponent, CpuComponent, CassetteCapable, DiskCapable, MemoryHolder } from "@/tools/ide/lib/types/emulator";
import { isDebugWritable, isCassetteCapable, isDiskCapable } from "@/tools/ide/lib/types/emulator";
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { FrontPanel } from "@/tools/ide/lib/core/emulator/components/generic/front-panel";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import { isOutputProvider } from "@/tools/ide/lib/types/peripheral-port";
import { cassetteFormatRegistry } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { disassemble } from "@/tools/ide/lib/core/debugger/disassembler";
import { isCallInstruction, isReturnInstruction, stackAddress } from "@/tools/ide/lib/core/debugger/instruction-utils";
import { BasicLineBreakpoints, runToNextBasicLine } from "@/tools/ide/lib/core/debugger/basic-line-step";
import { evaluateCondition } from "@/tools/ide/lib/core/debugger/condition-eval";
import { evaluateWatch } from "@/tools/ide/lib/core/debugger/watch-eval";
import { defaultRegistry } from "@/tools/ide/lib/core/emulator/registry";
import { readBasicVariables } from "@/tools/ide/lib/core/basic/variable-reader";
import { getDialect } from "@/tools/ide/lib/core/basic/dialects";
import type { JoystickSwitches } from "@/tools/ide/lib/core/emulator/components/peripherals/trs80-joystick";
import type { CpuType } from "@/tools/ide/lib/types/machine-config";
import { errorMessage } from "@/core/lib/errors";
import { createLogger } from "@/core/lib/log";

// Register all component types and display adapters via plugin system
registerAllPlugins();

let machine: Machine | null = null;
let running = false;

/**
 * The breakpoint address the run is currently stopped on, if it stopped on one.
 *
 * The run loop tests the breakpoint set against the PC at the top of every
 * iteration, and stopping at a breakpoint leaves the PC *on* it. So resuming
 * re-triggered the same breakpoint before executing anything: Continue and F5
 * were permanent no-ops, and the only ways forward were to single-step off the
 * address or delete the breakpoint.
 *
 * Only a breakpoint pause sets this, which is what separates "continue from
 * where you stopped" from "start running, and the entry point happens to have a
 * breakpoint on it". The second must still stop.
 */
let pausedAtBreakpoint: number | null = null;
/** The BASIC lines a run stops on, and the cell the interpreter keeps the current line's number in. */
const basicBreakpoints = new BasicLineBreakpoints();
let basicLineCell = 0;

/** The address `handleStart` agreed to let through once. Consumed by the loop. */
let resumeSkipAddress: number | null = null;
/** What one breakpoint asks: to pause or to log, always or when its condition holds. */
interface Breakpoint { condition?: string; action: "pause" | "log"; logExpression?: string }
/**
 * The breakpoints at each address. A list, because two can be at one: a
 * line's and an address's that come to the same place. One address had room
 * for one, and the later replaced the earlier, its condition with it.
 */
let breakpointsAt = new Map<number, Breakpoint[]>();
let breakpointHitCounts = new Map<number, number>();
let hasBreakpoints = false;
let watchpointAddresses = new Map<number, "read" | "write" | "readwrite">();
let hasWatchpoints = false;
let watchpointTriggered: { address: number; type: "read" | "write" } | null = null;
const savedStates = new SavedStates();
let currentMachineId: string | null = null;
let frameInterval: ReturnType<typeof setTimeout> | null = null;
let throttled = true; // When true, run at real hardware speed
let liveDebugInfo = false; // When true, send debug info while running
let lastDebugInfoTime = 0;
/** When the execution log was last sent. Its own clock: it went by the disassembly's, which had always just been reset. */
let lastLogFlushTime = 0;
let kickNextTick: (() => void) | null = null;
let executionLogEnabled = false;
const executionLog = new ExecutionLog();
const MEM_WRITE_BUF_CAP = 10000;
const memWriteBuf: { address: number; from: number; value: number }[] = [];
/** What the CPU has read since the log's last entry, while the log is on. */
const memReadBuf: { address: number; value: number }[] = [];

/** The worker's own console lines. Its `?debug` is read from the worker script's address, not the page's. */
const log = createLogger("emulator");

/** What the worker has said it carried on past, for the machine that is loaded. */
const carriedOnPast = new Set<string>();

/**
 * Say, once for the machine that is loaded, that something failed and the
 * worker went on without it. Each of these is caught so the machine keeps
 * running, and was caught without a word: a debugger hook that threw on every
 * write, a trace entry that could not be made, a disassembly that failed.
 * The stack goes to the console; the page is told in a sentence, not fatally.
 */
function reportOnce(key: string, logged: string, told: string, error: unknown): void {
  if (carriedOnPast.has(key)) return;
  carriedOnPast.add(key);
  log.error(logged, error);
  post({ type: "error", message: `${told}: ${errorMessage(error)}` });
}

const traceFailed = (error: unknown) => reportOnce("trace", "an instruction could not be traced", "The execution log could not record an instruction", error);
const disassemblyFailed = (error: unknown) => reportOnce("disassembly", "the disassembly failed", "The disassembly could not be made", error);

/** Drop every hook the worker installed on a bus, so a machine being discarded cannot keep
 *  firing callbacks that close over worker state. */
function detachBusHooks(m: Machine | null): void {
  if (!m) return;
  m.bus.onWrite = null;
  m.bus.onRead = null;
  m.bus.onHookError = null;
  m.bus.readHooksActive = false;
}

/** Clear every piece of per-session worker state before a different machine is loaded.
 *
 *  Breakpoints, watchpoints and the execution log are all keyed by address, and addresses
 *  mean something different on each machine — carrying them across a swap points them at
 *  unrelated memory. Worse, a stale `hasWatchpoints === true` survives onto a fresh bus
 *  whose `onRead` is null, so the watchpoints go silently dead until the next unrelated
 *  call to rebuildBusHooks() revives them with the previous machine's addresses.
 *
 *  UI preferences (`throttled`, `liveDebugInfo`, `executionLogEnabled`) are deliberately
 *  preserved: they describe how the user wants the worker to behave, not what it is
 *  running. Savestates are preserved too — they are namespaced by machine instead, so
 *  switching away and back keeps them. */
function resetWorkerStateForMachine(): void {
  running = false;
  // A new machine is told anew of what it has to carry on past.
  carriedOnPast.clear();
  if (frameInterval) { clearTimeout(frameInterval); frameInterval = null; }

  breakpointsAt.clear();
  breakpointHitCounts.clear();
  hasBreakpoints = false;
  // The breakpoints are gone, so being "stopped on one" means nothing. Left
  // behind, it would arm the resume skip against an address on the new machine.
  pausedAtBreakpoint = null;
  resumeSkipAddress = null;
  // A line number means nothing to another machine's interpreter, and its cell is somewhere else.
  basicBreakpoints.set([]);

  watchpointAddresses.clear();
  hasWatchpoints = false;
  watchpointTriggered = null;

  executionLog.clear();
  memWriteBuf.length = 0;
  memReadBuf.length = 0;
  lastDebugInfoTime = 0;
  lastLogFlushTime = 0;

  keyQueue.length = 0;
  activeKeyPresses.clear();

  cachedKeyboard = null;
  cachedSerialKeyboard = null;
  cachedCassetteIO = null;
  cachedDiskIO = null;
}

/** Rebuild bus read/write hooks based on current watchpoint and execution log state.
 *  Must be called whenever hasWatchpoints, executionLogEnabled, or machine changes. */
function rebuildBusHooks() {
  if (!machine) return;

  // The bus catches a hook that throws, so the read or the write still happens. It tells this.
  machine.bus.onHookError = (kind, error) =>
    reportOnce(`bus-${kind}`, `a debugger hook failed on a memory ${kind}`, `A debugger hook failed on a memory ${kind}, so watchpoints and the execution log may miss some`, error);

  // Write hook: execution log capture + write watchpoints
  if (hasWatchpoints || executionLogEnabled) {
    machine.bus.onWrite = (addr, val) => {
      if (executionLogEnabled && memWriteBuf.length < MEM_WRITE_BUF_CAP) {
        // Use readByteRaw to avoid triggering read watchpoints when capturing the old value
        memWriteBuf.push({ address: addr, from: machine!.bus.readByteRaw(addr), value: val });
      }
      if (hasWatchpoints) {
        const wpType = watchpointAddresses.get(addr);
        if (wpType === "write" || wpType === "readwrite") {
          watchpointTriggered = { address: addr, type: "write" };
        }
      }
    };
  } else {
    machine.bus.onWrite = null;
  }

  // Read hook: execution log capture + read watchpoints — enable via flag (no prototype manipulation)
  const hasReadWatchpoints = hasWatchpoints && [...watchpointAddresses.values()].some(t => t === "read" || t === "readwrite");
  if (hasReadWatchpoints || executionLogEnabled) {
    machine.bus.onRead = (addr, val) => {
      if (executionLogEnabled && memReadBuf.length < MEM_WRITE_BUF_CAP) {
        memReadBuf.push({ address: addr, value: val });
      }
      if (hasReadWatchpoints) {
        const wpType = watchpointAddresses.get(addr);
        if (wpType === "read" || wpType === "readwrite") {
          watchpointTriggered = { address: addr, type: "read" };
        }
      }
    };
    machine.bus.readHooksActive = true;
  } else {
    machine.bus.onRead = null;
    machine.bus.readHooksActive = false;
  }
}

// Cached keyboard component — avoids getComponent() string lookup on every key event
let cachedKeyboard: (import("@/tools/ide/lib/types/emulator").BusComponent & {
  /** A keypad answers with the CPU line a key is on, when it is on one and not in the matrix. */
  keyDown(row: number, bit: number): void | import("@/tools/ide/lib/core/emulator/components/generic/keypad").KeyLine;
  keyUp(row: number, bit: number): void;
}) | null = null;

// Serial keyboards send an ASCII byte, not a matrix (row, bit) — so they are a different
// component shape and a different cache. Machines with `keyboard.type === "serial"` had no
// route at all: cachedKeyboard requires keyDown/keyUp, which a terminal does not have, so
// every keystroke was dropped on the floor.
let cachedSerialKeyboard: (import("@/tools/ide/lib/types/emulator").BusComponent & {
  sendByte(byte: number): void;
}) | null = null;

// Cached cassette-capable and disk-capable components (using typed capability interfaces)
let cachedCassetteIO: (import("@/tools/ide/lib/types/emulator").BusComponent & CassetteCapable) | null = null;
let cachedDiskIO: (import("@/tools/ide/lib/types/emulator").BusComponent & DiskCapable) | null = null;


// Keyboard event queue with minimum hold time to prevent missed keystrokes
const MIN_KEY_HOLD_MS = 50; // ~3 frames — ensures key spans multiple ROM keyboard scans
interface KeyEvent {
  type: "down" | "up";
  row: number;
  bit: number;
}
const keyQueue: KeyEvent[] = [];


/** The id of the last request that was answered, so the dispatcher can tell one that was not. */
let answeredRequestId: number | undefined;

function post(event: WorkerEvent) {
  const { requestId } = event as Requested;
  if (requestId !== undefined) answeredRequestId = requestId;
  self.postMessage(event);
}

/**
 * A read for the debugger's own eyes: the memory view, the stack, a
 * disassembly, a watch. It is not the program reading, and trips no read
 * watchpoint. These went through the hooked read, and every pause makes them:
 * a read watchpoint in the memory view or near PC was armed again by the
 * pause itself, and Continue stopped before it ran an instruction.
 */
const peek = (address: number): number => machine!.bus.readByteRaw(address);
/** The same, as the bus the instruction helpers ask for. */
const peekBus = { readByte: peek };

/**
 * Make the debugger's own writes: a memory edit, a program being loaded. They
 * are not the program's, so no write watchpoint sees them and they are in no
 * instruction's log.
 */
function asDebugger(m: Machine, write: () => void): void {
  const hook = m.bus.onWrite;
  m.bus.onWrite = null;
  try {
    write();
  } finally {
    m.bus.onWrite = hook;
  }
}

/** Write a single byte using debug-write (bypasses ROM protection), falling back to bus.writeByte */
function debugWriteByte(m: Machine, addr: number, value: number): void {
  for (const comp of m.bus.getComponents()) {
    if (isDebugWritable(comp)) {
      if (comp.debugWrite(addr & 0xffff, value)) return;
    }
  }
  asDebugger(m, () => m.bus.writeByte(addr & 0xffff, value));
}

/** Write a block of bytes using debug-write */
function debugWriteBlock(m: Machine, startAddr: number, data: Uint8Array | number[], length?: number): void {
  const len = length ?? data.length;
  for (let i = 0; i < len; i++) {
    debugWriteByte(m, startAddr + i, data[i]);
  }
}

// --- Individual command handlers ---

/** The one command in the protocol union that carries this `type`. */
type Cmd<T extends WorkerCommand["type"]> = Extract<WorkerCommand, { type: T }>;

function handleLoadMachine(cmd: Cmd<"loadMachine">) {
  try {
    // Build the replacement before touching anything: a malformed config must leave the
    // current session — breakpoints, watchpoints, running machine — untouched.
    const config: MachineConfig = JSON.parse(cmd.configJson);
    const next = new Machine(config);

    detachBusHooks(machine);
    resetWorkerStateForMachine();
    machine = next;
    currentMachineId = config.id ?? null;

    // Wire CPU to the actual bus (Machine constructor already does this,
    // but ensure it's wired to the correct bus instance)
    machine.getCpu().setBus(machine.bus);

    // Cache keyboard component for fast access during key events
    const kbdId = config.keyboard?.componentId ?? "keyboard";
    const kbdComp = machine.bus.getComponent(kbdId);
    cachedKeyboard = kbdComp && "keyDown" in kbdComp && "keyUp" in kbdComp
      ? kbdComp as typeof cachedKeyboard
      : null;
    cachedSerialKeyboard =
      config.keyboard?.type === "serial" && kbdComp && "sendByte" in kbdComp
        ? (kbdComp as typeof cachedSerialKeyboard)
        : null;

    // Cache any cassette-capable I/O component (TRS-80, Apple 1 ACI, etc.)
    for (const comp of machine.bus.getComponents()) {
      if (!cachedCassetteIO && isCassetteCapable(comp)) {
        cachedCassetteIO = comp;
      }
      if (!cachedDiskIO && isDiskCapable(comp)) {
        cachedDiskIO = comp;
      }
    }
    postMediaInterfaces();
    // Install hooks on the new bus through the one function that knows the full rule set.
    // Hand-rolling half of it here is what left read watchpoints unattached.
    rebuildBusHooks();

    const missing = machine.loadRoms();
    post({ type: "machineLoaded", machineId: currentMachineId, missingRoms: missing });
  } catch (e) {
    // The stack is the console's; the page is told the reason, without the exception's class before it.
    log.error("the machine could not be loaded", e);
    post({ type: "error", message: `Could not load the machine: ${errorMessage(e)}` });
  }
}

function handleLoadProgram(cmd: Cmd<"loadProgram">) {
  if (!machine) { post({ type: "error", message: "No machine loaded" }); return; }
  const wasRunning = running;
  if (running) {
    running = false;
    if (frameInterval) { clearTimeout(frameInterval); frameInterval = null; }
  }
  const binary = new Uint8Array(cmd.binary);
  const loadAddr = cmd.address;
  if (cmd.debug !== false) {
    debugWriteBlock(machine, loadAddr, binary);
  } else {
    asDebugger(machine, () => {
      for (let i = 0; i < binary.length; i++) {
        machine!.bus.writeByte((loadAddr + i) & 0xffff, binary[i]);
      }
    });
  }
  // Only set PC when stopped — don't hijack a running machine. And only for the
  // segment a build starts at: the others are loaded after it.
  if (!running && cmd.setPc !== false) {
    machine.getCpu().pc = loadAddr;
  }
  if (wasRunning) {
    running = true;
    startEmulationLoop();
  }
}

function handleLoadRom(cmd: Cmd<"loadRom">) {
  if (!machine) return;
  const data = new Uint8Array(cmd.data);
  machine.loadRomBuffer(cmd.componentId, data);
}

function handleStart(cmd: Cmd<"start">) {
  if (!machine) { post({ type: "error", message: "No machine loaded" }); return; }
  // Continuing from a breakpoint stop means the PC is sitting on it. Step over
  // it once. Starting a run that merely begins at a breakpoint address is a
  // different thing and still stops.
  const pc = machine.getCpu().pc;
  resumeSkipAddress = pausedAtBreakpoint === pc ? pc : null;
  pausedAtBreakpoint = null;
  // A run stops for what the program touches while it runs. An access made
  // by a single step before it has been seen, and is not this run's.
  watchpointTriggered = null;
  running = true;
  // Announced before the loop starts, not after: `startEmulationLoop` runs its
  // first tick synchronously, and that tick can stop again immediately — on a
  // breakpoint at the resume PC, or on a watchpoint. Posting afterwards
  // overwrote that `paused` with `running`, so the machine sat stopped on a
  // breakpoint while the status bar read "Running" and the debug controls
  // offered Pause.
  //
  // Ordering against the `stopped` this replaced is still safe: commands are
  // processed in the order they arrive, so a `reset` queued before this one has
  // already posted its `stopped` by now.
  post({ type: "running" });
  startEmulationLoop();
}

function handlePause(_cmd: Cmd<"pause">) {
  // Only a pause that actually interrupts a run means we are no longer stopped
  // on a breakpoint. One arriving while already stopped changes nothing, and
  // wiping the record there would make Continue re-break on the same address.
  if (running) pausedAtBreakpoint = null;
  running = false;
  if (frameInterval) { clearTimeout(frameInterval); frameInterval = null; }
  if (machine) {
    sendFrame();
    sendDebugInfo();
    flushExecutionLog();
    post({
      type: "paused",
      reason: "user",
      address: machine.getCpu().pc,
    });
  }
}

/**
 * The registers an instruction changed, for the execution log: the numbers
 * in the CPU's state, and its flip-flops, which are a yes or a no.
 *
 * Every value was compared as a number. The 6502's state also holds its
 * flags as an object, which is no number and so was never equal to itself:
 * every instruction recorded a change of "flags" that the panel showed as
 * FLAGS:00→00.
 */
function registerChanges(before: Record<string, unknown>, after: Record<string, unknown>): { reg: string; from: number; to: number }[] {
  const changes: { reg: string; from: number; to: number }[] = [];
  const counted = (value: unknown) => typeof value === "number" || typeof value === "boolean";
  for (const key of Object.keys(before)) {
    // MEMPTR is the Z80's own scratch register: nearly every instruction moves it, and no program can read it.
    if (key === "halted" || key === "interruptsEnabled" || key === "pc" || key === "memptr") continue;
    if (!counted(before[key]) || !counted(after[key])) continue;
    const from = Number(before[key]);
    const to = Number(after[key]);
    if (from !== to) changes.push({ reg: key, from, to });
  }
  return changes;
}

function handleStep(_cmd: Cmd<"step">) {
  if (!machine) return;
  if (running) {
    running = false;
    if (frameInterval) { clearTimeout(frameInterval); frameInterval = null; }
  }
  stepLogged();
  endStep(machine.getCpu());
}

/**
 * The instruction just run, for the log: what it was, what it changed, and
 * what it read and wrote. The bytes of the instruction itself are read to run
 * it and are the entry already, so they are not among its reads.
 */
function logInstruction(pc: number, cycle: number, before: Record<string, unknown>, after: Record<string, unknown>): void {
  try {
    const instr = disassemble(machine!.config.cpu as CpuType, pc, 1, peek)[0];
    const length = instr?.bytes.length ?? 1;
    executionLog.push({
      address: pc,
      cycle,
      bytes: instr?.bytes ?? [],
      mnemonic: instr?.mnemonic ?? "???",
      operands: instr?.operands ?? "",
      changes: registerChanges(before, after),
      memWrites: memWriteBuf.splice(0),
      memReads: memReadBuf.splice(0).filter((read) => ((read.address - pc) & 0xffff) >= length),
    });
  } catch (e) {
    memWriteBuf.length = 0;
    memReadBuf.length = 0;
    traceFailed(e);
  }
}

/**
 * An interrupt the CPU has just taken, as an entry of its own: where the
 * program was, where it went, what was pushed and which vector was read. The
 * Interrupt Timeline looks for these, and no instruction is called INT or NMI.
 */
function logInterrupt(kind: "INT" | "NMI", from: number, cycle: number, before: Record<string, unknown>): void {
  const cpu = machine!.getCpu();
  executionLog.push({
    address: from,
    cycle,
    bytes: [],
    mnemonic: kind,
    operands: cpu.pc.toString(16).toUpperCase().padStart(4, "0"),
    changes: registerChanges(before, cpu.getState()),
    memWrites: memWriteBuf.splice(0),
    memReads: memReadBuf.splice(0),
  });
}

/**
 * Run one instruction, and whatever interrupt the machine takes after it.
 * Every step goes through here, so every step is logged while the log is on:
 * Step Over, Step Out and the BASIC step ran theirs unlogged.
 */
function stepLogged(): void {
  const m = machine!;
  if (!executionLogEnabled) {
    m.step();
    return;
  }
  const cpu = m.getCpu();
  const before = cpu.getState();
  const pc = cpu.pc;
  const cycle = m.getTotalCycles();
  m.stepInstruction();
  const after = cpu.getState();
  logInstruction(pc, cycle, before, after);
  const from = cpu.pc;
  const interruptedAt = m.getTotalCycles();
  const taken = m.takeInterrupt();
  if (taken) logInterrupt(taken.kind, from, interruptedAt, after);
}

/** The CPU's non-maskable interrupt, taken now, and logged. False where the CPU has none. */
function takeNmi(): boolean {
  const cpu = machine!.getCpu();
  if (!cpu.triggerNmi) return false;
  const before = executionLogEnabled ? cpu.getState() : null;
  const from = cpu.pc;
  const cycle = machine!.getTotalCycles();
  const cycles = cpu.triggerNmi();
  machine!.bus.tick(cycles);
  machine!.addCycles(cycles);
  if (before) logInterrupt("NMI", from, cycle, before);
  return true;
}

function handleReset(_cmd: Cmd<"reset">) {
  if (!machine) return;
  running = false;
  pausedAtBreakpoint = null;
  if (frameInterval) { clearTimeout(frameInterval); frameInterval = null; }
  keyQueue.length = 0;
  activeKeyPresses.clear();
  machine.reset();
  watchpointTriggered = null;
  sendFrame();
  post({ type: "stopped" });
}

function handleNmi(_cmd: Cmd<"nmi">) {
  if (!machine) return;
  if (!takeNmi()) {
    // This is what the Reset button sends. The 8080, 8085 and 6800 cores have
    // no NMI to answer it with, so on an Altair, an SDK-85 or an ET-3400 the
    // button did nothing: their reset is the CPU's own.
    handleCpuReset({ type: "cpuReset" });
    return;
  }
  afterReset();
}

/**
 * The machine is somewhere else now. A breakpoint it was paused on is one it
 * has arrived at afresh, and a paused page is shown where it is: nothing was
 * sent, and the panels kept the address it had been at.
 */
function afterReset(): void {
  pausedAtBreakpoint = null;
  if (!running) {
    sendFrame();
    sendDebugInfo();
    // An interrupt taken here is in the log: a paused machine's page has it now.
    flushExecutionLog();
  }
}

function handleCpuReset(_cmd: Cmd<"cpuReset">) {
  // Hardware RESET pin: resets CPU and I/O components, preserves RAM.
  // Used by Apple I, KIM-1, etc. where RESET is wired to the CPU reset pin.
  if (!machine) return;
  // Reset only I/O components (not RAM/ROM)
  for (const comp of machine.bus.getComponents()) {
    if (comp.category === "io") comp.reset();
  }
  // Reset the CPU — reads reset vector and sets PC
  machine.getCpu().reset();
  afterReset();
}

/**
 * Whether the machine stops for a breakpoint at the address it has come to.
 * Every breakpoint there whose condition holds is hit: one that logs is
 * logged, and the machine stops if any of them pauses. The run loop, Step
 * Over, Step Out and the BASIC step all ask this. The steps had rules of
 * their own: any address with a breakpoint stopped them, whatever it asked.
 *
 * `arriving` is false for a look that is not an arrival, which counts no hit
 * and logs nothing.
 */
function breaksAt(cpu: CpuComponent, arriving = true): boolean {
  const here = hasBreakpoints ? breakpointsAt.get(cpu.pc) : undefined;
  if (!here) return false;
  let hit = false;
  let pauses = false;
  for (const breakpoint of here) {
    // With the processor's type, as a watch is evaluated: without it the 6502's S was no register, and the breakpoint never stopped.
    if (breakpoint.condition && !evaluateCondition(breakpoint.condition, cpu.getState(), cpu.type).result) continue;
    hit = true;
    if (breakpoint.action !== "log") {
      pauses = true;
    } else if (arriving) {
      let message = `BP@${cpu.pc.toString(16).toUpperCase().padStart(4, "0")}`;
      // With the processor's type, as the Watch panel passes it: without it a 6502's SP was printed as a word.
      if (breakpoint.logExpression) message += `: ${breakpoint.logExpression}=${evaluateWatch(breakpoint.logExpression, cpu.getState(), peek, cpu.type)}`;
      executionLog.push({ address: cpu.pc, cycle: machine!.getTotalCycles(), bytes: [], mnemonic: "LOG", operands: message, changes: [], memWrites: [], memReads: [] });
    }
  }
  if (hit && arriving) breakpointHitCounts.set(cpu.pc, (breakpointHitCounts.get(cpu.pc) ?? 0) + 1);
  return pauses;
}

/** Whether the instruction just run tripped a watchpoint. Asked once: asking forgets it. */
function watchpointTripped(): boolean {
  if (!hasWatchpoints || !watchpointTriggered) return false;
  watchpointTriggered = null;
  return true;
}

/**
 * A step has ended at this address. `stopped` says a breakpoint or a
 * watchpoint is what ended it. Either way, a breakpoint the machine now sits
 * on is one Continue runs on from: no step said so, and Continue stopped
 * there again, having run nothing.
 */
function endStep(cpu: CpuComponent, stopped = false): void {
  pausedAtBreakpoint = stopped || breaksAt(cpu, false) ? cpu.pc : null;
  sendFrame();
  sendDebugInfo();
  flushExecutionLog();
  post({ type: "paused", reason: stopped ? "breakpoint" : "step", address: cpu.pc });
}

function handleSetBreakpoints(cmd: Cmd<"setBreakpoints">) {
  breakpointsAt = new Map();
  for (const b of cmd.breakpoints) {
    const here = breakpointsAt.get(b.address) ?? [];
    here.push({ condition: b.condition, action: b.action ?? "pause", logExpression: b.logExpression });
    breakpointsAt.set(b.address, here);
  }
  hasBreakpoints = breakpointsAt.size > 0;
  // Preserve hit counts for addresses that still exist, clear removed ones
  const newHits = new Map<number, number>();
  for (const addr of breakpointsAt.keys()) {
    const prev = breakpointHitCounts.get(addr);
    if (prev !== undefined) newHits.set(addr, prev);
  }
  breakpointHitCounts = newHits;
}

function handleSetWatchpoints(cmd: Cmd<"setWatchpoints">) {
  watchpointAddresses = new Map();
  for (const wp of cmd.watchpoints) {
    for (let i = 0; i < wp.size; i++) {
      watchpointAddresses.set((wp.address + i) & 0xffff, wp.type);
    }
  }
  hasWatchpoints = watchpointAddresses.size > 0;
  rebuildBusHooks();
}

function handleReadMemory(cmd: Cmd<"readMemory">) {
  if (!machine) return;
  const space = cmd.space ?? "memory";
  const data = new Uint8Array(cmd.length);
  if (space === "io") {
    for (let i = 0; i < cmd.length; i++) {
      data[i] = machine.bus.ioReadRaw((cmd.address + i) & 0xff);
    }
  } else {
    for (let i = 0; i < cmd.length; i++) {
      data[i] = peek(cmd.address + i);
    }
  }
  post({ type: "memoryData", address: cmd.address, data: data.buffer, space, requestId: cmd.requestId });
}

function handleWriteMemory(cmd: Cmd<"writeMemory">) {
  if (!machine) return;
  if (cmd.space === "io") {
    for (let i = 0; i < cmd.data.length; i++) {
      machine.bus.ioWrite((cmd.address + i) & 0xff, cmd.data[i]);
    }
  } else {
    asDebugger(machine, () => {
      for (let i = 0; i < cmd.data.length; i++) {
        machine!.bus.writeByte(cmd.address + i, cmd.data[i]);
      }
    });
  }
}

function handleDebugWriteMemory(cmd: Cmd<"debugWriteMemory">) {
  if (!machine) return;
  if (cmd.space === "io") {
    for (let i = 0; i < cmd.data.length; i++) {
      machine.bus.ioWrite((cmd.address + i) & 0xff, cmd.data[i]);
    }
  } else {
    debugWriteBlock(machine, cmd.address, cmd.data);
  }
}

function handleGetAddressSpaces(_cmd: Cmd<"getAddressSpaces">) {
  if (!machine) return;
  const cpuType = machine.config.cpu;
  const spaces: import("./protocol").AddressSpace[] = [
    { id: "memory", label: "Memory", addressBits: 16, size: 0x10000 },
  ];
  if (cpuType === "z80" || cpuType === "i8080" || cpuType === "i8085") {
    spaces.push({ id: "io", label: "I/O Ports", addressBits: 8, size: 0x100 });
  }
  post({ type: "addressSpaces", spaces });
}

function handleGetMemoryMap(_cmd: Cmd<"getMemoryMap">) {
  if (!machine) return;
  const regions: import("./protocol").MemoryRegion[] = [];
  for (const comp of machine.bus.getComponents()) {
    const state = comp.getState();
    const start = Number(state.start ?? state.startAddress ?? -1);
    const size = Number(state.size ?? 0);
    if (start < 0 || size <= 0) continue;
    const rtype: "rom" | "ram" | "io" | "video" | "other" = comp.category ?? "other";
    regions.push({
      id: comp.id,
      label: `${comp.id} (${comp.type})`,
      start,
      size,
      type: rtype,
    });
  }
  // Sort by start address
  regions.sort((a, b) => a.start - b.start);
  post({ type: "memoryMap", regions });
}

/** How long Step Over and Step Out go on for before they give up, and say so. */
const STEP_OVER_LIMIT = 100_000;
const STEP_OUT_LIMIT = 1_000_000;

function handleStepOver(_cmd: Cmd<"stepOver">) {
  if (!machine) return;
  if (running) {
    running = false;
    if (frameInterval) { clearTimeout(frameInterval); frameInterval = null; }
  }
  const cpu = machine.getCpu();
  const opcode = peek(cpu.pc);
  // Check if current instruction is a CALL-type
  const isCall = isCallInstruction(machine.config.cpu, opcode, peekBus, cpu.pc);
  // Whether a breakpoint or a watchpoint in the routine ended the step before the routine did.
  let stopped = false;
  if (isCall) {
    // Run until the stack is back where the call found it: the routine has
    // returned, wherever to. It used to wait for the address after the call,
    // which a call of the same routine from the same place further in
    // reaches first, and a routine that returns past data put after the
    // call never reaches at all.
    const startSP = getStackPointer(cpu);
    let safety = STEP_OVER_LIMIT;
    do {
      stepLogged();
      safety--;
      stopped = watchpointTripped() || breaksAt(cpu);
    } while (!stopped && getStackPointer(cpu) < startSP && safety > 0 && !cpu.halted);
    if (!stopped && safety === 0 && getStackPointer(cpu) < startSP) {
      post({ type: "error", message: `Step Over ran ${STEP_OVER_LIMIT.toLocaleString("en-US")} instructions without coming back from the call, and stopped there.` });
    }
  } else {
    stepLogged();
  }
  endStep(cpu, stopped);
}

function handleStepOut(_cmd: Cmd<"stepOut">) {
  if (!machine) return;
  if (running) {
    running = false;
    if (frameInterval) { clearTimeout(frameInterval); frameInterval = null; }
  }
  // Run until a return has taken the stack above where it is now. It used to
  // stop as soon as the stack was above that, by any instruction: paused
  // after a push, that was the pull that matches it, inside the routine still.
  const cpuRef = machine.getCpu();
  const cpuType = machine.config.cpu;
  const startSP = getStackPointer(cpuRef);
  let safety = STEP_OUT_LIMIT;
  let returned = false;
  let stopped = false;
  do {
    const isReturn = isReturnInstruction(cpuType, peek(cpuRef.pc), peekBus, cpuRef.pc);
    stepLogged();
    safety--;
    returned = isReturn && getStackPointer(cpuRef) > startSP;
    stopped = watchpointTripped() || breaksAt(cpuRef);
  } while (!returned && !stopped && safety > 0 && !cpuRef.halted);
  if (safety === 0 && !returned && !stopped) {
    post({ type: "error", message: `Step Out ran ${STEP_OUT_LIMIT.toLocaleString("en-US")} instructions without reaching a return, and stopped there.` });
  }
  endStep(cpuRef, stopped);
}

function handleGetDisassembly(cmd: Cmd<"getDisassembly">) {
  if (!machine) return;
  const cpuType = machine.config.cpu as CpuType;
  const pc = machine.getCpu().pc;
  try {
    const lines = disassemble(cpuType, cmd.address, cmd.count, peek);
    post({
      type: "disassembly",
      requestId: cmd.requestId,
      lines: lines.map((l) => ({
        address: l.address,
        bytes: l.bytes,
        mnemonic: l.mnemonic,
        operands: l.operands,
        isCurrentPC: l.address === pc,
        hasBreakpoint: breakpointsAt.has(l.address),
      })),
    });
  } catch (e) {
    // Answered with nothing to show, and said why.
    disassemblyFailed(e);
    post({ type: "disassembly", lines: [], requestId: cmd.requestId });
  }
}

function handleKeyDown(cmd: Cmd<"keyDown">) {
  // A serial keyboard's `code` is the ASCII byte itself, not a packed (row, bit).
  if (cachedSerialKeyboard) {
    cachedSerialKeyboard.sendByte(cmd.code & 0xff);
    if (kickNextTick) kickNextTick();
    return;
  }
  if (!cachedKeyboard) return;
  const row = (cmd.code >> 8) & 0xff;
  const bit = cmd.code & 0xff;
  const line = cachedKeyboard.keyDown(row, bit);
  if (line) {
    // The key is wired to the CPU and not to the keypad: RS and ST on a KIM-1.
    if (line === "reset") handleCpuReset({ type: "cpuReset" });
    else handleNmi({ type: "nmi" });
    if (kickNextTick) kickNextTick();
    return;
  }
  activeKeyPresses.set((row << 8) | bit, performance.now());
  // Fire NMI on keypress for the machines that say a key does that: the TRS-80
  // with its Expansion Interface. It used to be every machine that did not
  // ask for the NMI of a halted CPU, which is every other machine there is:
  // each key on an Apple I latched the key and then sent the CPU through its
  // NMI vector as well.
  if (machine?.config.keyTriggersNmi) takeNmi();
  if (kickNextTick) kickNextTick();
}

function handleKeyUp(cmd: Cmd<"keyUp">) {
  if (!cachedKeyboard) return;
  const row = (cmd.code >> 8) & 0xff;
  const bit = cmd.code & 0xff;
  if (!running) {
    // Nothing drains the queue while paused, so a key let go during a breakpoint or pause
    // would still be held when execution resumed. Apply the release now.
    cachedKeyboard.keyUp(row, bit);
    activeKeyPresses.delete((row << 8) | bit);
    return;
  }
  keyQueue.push({ type: "up", row, bit });
}

/** Release every key the worker is holding; the browser sends no keyup on focus loss. */
function handleFrontPanel(cmd: Cmd<"frontPanel">) {
  if (!machine) return;
  const panel = machine.bus.getComponents().find((component): component is FrontPanel => component instanceof FrontPanel);
  if (!panel) return;
  if (cmd.action === "switches") {
    // The switches move whether or not the machine runs: a program reads them.
    if (cmd.value !== undefined) panel.setSwitches(cmd.value);
  } else if (cmd.action !== "read" && !running) {
    // EXAMINE and DEPOSIT do nothing to a running machine, on the board as here.
    panel.press(cmd.action);
    sendDebugInfo();
  }
  sendFrame();
  if (cmd.requestId !== undefined) {
    const lamps = panel.getFrameState(running) as { addressBus: number; dataBus: number; statusLeds: number };
    post({ type: "frontPanelState", address: lamps.addressBus, data: lamps.dataBus, status: lamps.statusLeds, switches: panel.getSwitches(), requestId: cmd.requestId });
  }
}

function handleReleaseAllKeys() {
  keyQueue.length = 0;
  if (cachedKeyboard) {
    for (const key of activeKeyPresses.keys()) {
      cachedKeyboard.keyUp((key >> 8) & 0xff, key & 0xff);
    }
  }
  activeKeyPresses.clear();
}

function handleGetStack(cmd: Cmd<"getStack">) {
  if (!machine) return;
  const entries: { address: number; value: number }[] = [];
  for (let i = 0; i < cmd.count; i++) {
    const addr = stackAddress(machine.config.cpu, cmd.sp, i);
    entries.push({ address: addr, value: peek(addr) });
  }
  post({ type: "stackData", entries, requestId: cmd.requestId });
}

function handleSetThrottle(cmd: Cmd<"setThrottle">) {
  throttled = cmd.enabled;
  // Restart the emulation loop so it switches scheduling strategy
  if (running && machine) {
    if (frameInterval) { clearTimeout(frameInterval); frameInterval = null; }
    startEmulationLoop();
  }
  post({ type: "throttleChanged", throttled });
}

function handleSetLiveDebugInfo(cmd: Cmd<"setLiveDebugInfo">) {
  liveDebugInfo = cmd.enabled;
}

function handleSetExecutionLog(cmd: Cmd<"setExecutionLog">) {
  executionLogEnabled = cmd.enabled;
  if (!cmd.enabled) {
    memWriteBuf.length = 0;
    memReadBuf.length = 0;
    executionLog.clear();
  }
  rebuildBusHooks();
}

function handleRefreshDebugInfo(_cmd: Cmd<"refreshDebugInfo">) {
  if (!machine) return;
  sendFrame();
  sendDebugInfo();
}

/**
 * What the deck holds now. Every frame says it, and so does whatever was just
 * done to the deck: a machine that is not running shows its tape too.
 */
function postCassetteState(requestId?: number, warnings?: string[]) {
  if (!machine || !cachedCassetteIO) return;
  post({
    type: "cassetteState",
    mode: cachedCassetteIO.mode,
    position: cachedCassetteIO.tStateCounter,
    // A tape in the deck has its length whether or not it is moving. A recording has none yet.
    length: cachedCassetteIO.mode === "recording" ? 0 : (cachedCassetteIO.getState().cassetteLength as number),
    clockHz: machine.config.clockSpeedHz,
    // What a tape's reader left out of it, with the state that follows the tape going in.
    ...(warnings && { warnings }),
    requestId,
  });
}

/** A machine with no deck says so to whoever asked. A command nobody waits on is dropped, as it was. */
function noCassetteInterface(requestId: number | undefined) {
  if (requestId !== undefined) post({ type: "error", message: "This machine has no cassette interface.", requestId });
}

function handleCassetteLoad(cmd: Cmd<"cassetteLoad">) {
  if (!cachedCassetteIO) return noCassetteInterface(cmd.requestId);
  const casData = new Uint8Array(cmd.data);
  const casFilename = cmd.filename ?? "";
  const label = casFilename || "tape";
  // What the tape's reader could not play as the tape asks: told to whoever put the tape in.
  const warnings: string[] = [];

  // No try/catch here previously: a corrupt image threw straight out of self.onmessage
  // and reached worker.onerror, which stops the emulator with no explanation.
  try {
    // Try container format detection first (TZX, TAP, WAV, CSW, UEF, etc.). Strict:
    // an extension alone does not make a file a container. `.cas` is an Atari tape, an
    // MSX tape and the TRS-80's own, and only the first two say so in their first bytes;
    // a TRS-80 tape went to the Atari reader and "decoded to no audio".
    const format = cassetteFormatRegistry.detect(casData, casFilename, { strict: true });
    if (format && cachedCassetteIO.loadTransitions) {
      const clockHz = machine?.config.clockSpeedHz ?? 3500000;
      const transitions = format.toTransitions(casData, clockHz, warnings);
      if (transitions.length === 0) {
        // A detected container that decodes to nothing is a failure, not an empty tape.
        post({
          type: "error",
          message: `"${label}" was detected as ${format.name} but decoded to no audio.`,
          requestId: cmd.requestId,
        });
        return;
      }
      cachedCassetteIO.loadTransitions(transitions);
    } else {
      // Fall back to raw-byte loading (component applies its own encoding)
      cachedCassetteIO.loadTape(casData);
    }
  } catch (e) {
    // The answer to whoever put the tape in. The deck is as it was: its state goes to the page at large.
    post({
      type: "error",
      message: `Could not load "${label}": ${errorMessage(e)}`,
      requestId: cmd.requestId,
    });
    postCassetteState();
    return;
  }
  postCassetteState(cmd.requestId, warnings);
}

function handleCassetteRecord(_cmd: Cmd<"cassetteRecord">) {
  if (!cachedCassetteIO) return;
  cachedCassetteIO.startRecording();
  postCassetteState();
}

function handleCassetteStop(cmd: Cmd<"cassetteStop">) {
  if (!cachedCassetteIO) return noCassetteInterface(cmd.requestId);
  if (cachedCassetteIO.mode === "recording") {
    const data = cachedCassetteIO.stopRecording();
    const buf = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    post({ type: "cassetteData", data: buf });
  } else {
    // The tape stays in the deck, where it is. It was ejected here, and the deck went on showing it.
    cachedCassetteIO.stop();
  }
  postCassetteState(cmd.requestId);
}

function handleCassetteRewind(cmd: Cmd<"cassetteRewind">) {
  if (!cachedCassetteIO) return noCassetteInterface(cmd.requestId);
  cachedCassetteIO.rewind();
  postCassetteState(cmd.requestId);
}

function handleCassetteEject(_cmd: Cmd<"cassetteEject">) {
  if (!cachedCassetteIO) return;
  cachedCassetteIO.eject();
  postCassetteState();
}

function handleDiskLoad(cmd: Cmd<"diskLoad">) {
  if (!cachedDiskIO) return;
  // createDiskImage throws "Unknown disk format" for anything unrecognised, and this had
  // no try/catch — so a bad image killed the worker rather than reporting.
  try {
    cachedDiskIO.loadDisk(cmd.drive, new Uint8Array(cmd.data), cmd.format);
  } catch (e) {
    post({
      type: "error",
      message: `Could not load disk in drive ${cmd.drive}: ${
        errorMessage(e)
      }`,
    });
  }
}

function handleDiskEject(cmd: Cmd<"diskEject">) {
  if (!cachedDiskIO) return;
  cachedDiskIO.ejectDisk(cmd.drive);
}

/** The disk in a drive as the file it is now: what a program wrote to it is in the machine and nowhere else. */
function handleDiskSave(cmd: Cmd<"diskSave">) {
  const bytes = cachedDiskIO?.getDiskBytes(cmd.drive) ?? null;
  if (!bytes) {
    post({ type: "error", message: cachedDiskIO ? `Drive ${cmd.drive} holds no disk.` : "This machine has no floppy drives.", requestId: cmd.requestId });
    return;
  }
  // A copy: the image goes on being written to.
  post({ type: "diskData", drive: cmd.drive, data: bytes.slice().buffer, requestId: cmd.requestId });
}

/** The Stringy Floppy, as far as its wafer goes. */
type WaferDrive = BusComponent & {
  loadWafer(data: Uint8Array, writeProtect?: boolean): void;
  createBlankWafer(size: number): void;
  ejectWafer(): Uint8Array | null;
  getWaferBytes(): Uint8Array | null;
};

const MAX_WAFER_BYTES = 1024 * 1024;
const isWaferSize = (bytes: number) => Number.isInteger(bytes) && bytes >= 1 && bytes <= MAX_WAFER_BYTES;

/** The machine's Stringy Floppy. Where it has none, the request is told so. */
function waferDrive(requestId: number | undefined): WaferDrive | null {
  if (!machine) return null;
  const drive = machine.bus.getComponents().find((comp): comp is WaferDrive => "loadWafer" in comp && typeof comp.loadWafer === "function") ?? null;
  if (!drive) post({ type: "error", message: "The Stringy Floppy is not plugged in.", requestId });
  return drive;
}

/** What the drive holds now, to whoever put a wafer in or took it out. */
function postWaferState(drive: WaferDrive, requestId: number | undefined) {
  const state = drive.getState?.() ?? {};
  post({ type: "waferState", loaded: state.waferLoaded === true, length: Number(state.waferLength ?? 0), writeProtected: state.writeProtected === true, requestId });
}

function handleWaferLoad(cmd: Cmd<"waferLoad">) {
  const drive = waferDrive(cmd.requestId);
  if (!drive) return;
  const data = new Uint8Array(cmd.data);
  if (!isWaferSize(data.length)) {
    post({ type: "error", message: "A wafer holds from 1 byte to 1,048,576.", requestId: cmd.requestId });
    return;
  }
  drive.loadWafer(data, cmd.writeProtect === true);
  postWaferState(drive, cmd.requestId);
}

function handleWaferBlank(cmd: Cmd<"waferBlank">) {
  const drive = waferDrive(cmd.requestId);
  if (!drive) return;
  if (!isWaferSize(cmd.size)) {
    post({ type: "error", message: "A wafer holds from 1 byte to 1,048,576.", requestId: cmd.requestId });
    return;
  }
  drive.createBlankWafer(cmd.size);
  postWaferState(drive, cmd.requestId);
}

function handleWaferEject(cmd: Cmd<"waferEject">) {
  const drive = waferDrive(cmd.requestId);
  if (!drive) return;
  if (!drive.ejectWafer()) {
    post({ type: "error", message: "The drive holds no wafer.", requestId: cmd.requestId });
    return;
  }
  postWaferState(drive, cmd.requestId);
}

function handleWaferSave(cmd: Cmd<"waferSave">) {
  const drive = waferDrive(cmd.requestId);
  if (!drive) return;
  const bytes = drive.getWaferBytes();
  if (!bytes) {
    post({ type: "error", message: "The drive holds no wafer.", requestId: cmd.requestId });
    return;
  }
  post({ type: "waferData", data: bytes.buffer as ArrayBuffer, requestId: cmd.requestId });
}

/** Where the stick is held, for the joystick interface to show a program at its port. */
function handleJoystickState(cmd: Cmd<"joystickState">) {
  for (const comp of machine?.bus.getComponents() ?? []) {
    // The interface takes the five switches from what it is handed, and nothing else of it.
    if ("setJoystickState" in comp && typeof comp.setJoystickState === "function") (comp as BusComponent & { setJoystickState(held: JoystickSwitches): void }).setJoystickState(cmd);
  }
}

/** The Screen Printer has no port a program can reach: it prints the screen when it is asked to. */
function handleScreenCapture(cmd: Cmd<"screenCapture">) {
  if (!machine) return;
  const printer = machine.bus.getComponents().find((comp): comp is BusComponent & { capture(): string } => "capture" in comp && typeof comp.capture === "function");
  if (!printer) {
    post({ type: "error", message: "The Screen Printer is not plugged in.", requestId: cmd.requestId });
    return;
  }
  const text = printer.capture();
  // Onto the paper the way anything printed gets there, with the line ended.
  post({ type: "peripheralOutput", componentId: printer.id, output: { kind: "printer", bytes: [...`${text}\n`].map((char) => char.charCodeAt(0)) } });
  post({ type: "screenCaptured", text, requestId: cmd.requestId });
}

function handleConnectPorts(cmd: Cmd<"connectPorts">) {
  if (!machine) return;
  machine.peripheralBus.connect(cmd.portKeyA, cmd.portKeyB);
}

function handleDisconnectPort(cmd: Cmd<"disconnectPort">) {
  if (!machine) return;
  machine.peripheralBus.disconnect(cmd.portKey);
}

function handleGetAvailablePorts(cmd: Cmd<"getAvailablePorts">) {
  if (!machine) return;
  const ports = machine.peripheralBus.getAvailablePorts(
    cmd.filterType as import("@/tools/ide/lib/types/peripheral-port").PortType | undefined
  );
  post({
    type: "availablePorts",
    ports: ports.map((p) => ({
      id: p.id,
      label: p.label,
      type: p.type,
      direction: p.direction,
      componentId: p.componentId,
    })),
  });
}

function handleGetPortConnections(_cmd: Cmd<"getPortConnections">) {
  if (!machine) return;
  post({
    type: "portConnections",
    connections: machine.peripheralBus.getConnections(),
  });
}

function handleAddComponent(cmd: Cmd<"addComponent">) {
  if (!machine) return;
  try {
    const comp = defaultRegistry.create(cmd.componentType, cmd.componentId, cmd.config);
    machine.bus.addComponent(comp);
    // As the machine does for the components it is built with. One plugged in
    // afterwards was never given the bus: the Screen Printer reads the screen through it.
    comp.attach?.(machine.bus);
    machine.peripheralBus.scanComponents(machine.bus.getComponents());
    rescanCachedInterfaces();
  } catch (e) {
    log.error("the component could not be added", e);
    post({ type: "error", message: `Could not add the component: ${errorMessage(e)}` });
  }
}

function handleRemoveComponent(cmd: Cmd<"removeComponent">) {
  if (!machine) return;
  machine.bus.removeComponent(cmd.componentId);
  machine.peripheralBus.scanComponents(machine.bus.getComponents());
  rescanCachedInterfaces();
}

function handleLoadBasicProgram(cmd: Cmd<"loadBasicProgram">) {
  if (!machine) return;
  const binary = new Uint8Array(cmd.binary);
  const loadAddr = cmd.address;

  // Write tokenized bytes using debug-write (bypass ROM protection)
  debugWriteBlock(machine, loadAddr, binary);

  // Apply system pointer patches (16-bit LE writes)
  for (const patch of cmd.patches) {
    machine.bus.writeByte(patch.address, patch.value & 0xff);
    machine.bus.writeByte(patch.address + 1, (patch.value >> 8) & 0xff);
  }

  // Auto-RUN: queue keystrokes "RUN\r" into the keyboard
  if (cmd.autoRun && cachedKeyboard) {
    // Queue RUN + Enter as key events
    // This uses the keyboard queue mechanism — will be processed by drainKeyQueue
    const runKeys = "RUN\r";
    for (const ch of runKeys) {
      keyQueue.push(
        { type: "down", row: 0, bit: 0 }, // placeholder — actual key routing needed
      );
    }
    // For simplicity, we'll skip auto-RUN keyboard injection here
    // and let the user click RUN or type it. The binary is already loaded.
  }

  sendFrame();
}

function handleStepBasicLine(cmd: Cmd<"stepBasicLine">) {
  if (!machine) return;
  const cpu = machine.getCpu();
  const cell = cmd.lineNumberAddress;

  const line = runToNextBasicLine({
    step: stepLogged,
    // The debugger's own look at the cell: no watchpoint on it is the program's.
    currentLine: () => peek(cell) | (peek(cell + 1) << 8),
    lines: new Set(cmd.lineNumbers),
    // A breakpoint or a watchpoint ends it as it ends a run.
    interrupted: () => cpu.halted || watchpointTripped() || breaksAt(cpu),
  });
  pausedAtBreakpoint = breaksAt(cpu, false) ? cpu.pc : null;

  sendFrame();
  sendDebugInfo();
  flushExecutionLog();
  post({ type: "basicLinePaused", basicLineNumber: line, address: cpu.pc });
}

/** The word in the interpreter's current-line cell, read as the debugger reads: no watchpoint on it is the program's. */
const currentBasicLine = () => peek(basicLineCell) | (peek(basicLineCell + 1) << 8);

function handleSetBasicBreakpoints(cmd: Cmd<"setBasicBreakpoints">) {
  basicLineCell = cmd.lineNumberAddress;
  // The line the program is on now does not stop it: it stops on coming to a line.
  basicBreakpoints.set(cmd.lines, machine ? currentBasicLine() : -1);
}

function handleReadBasicVariables(cmd: Cmd<"readBasicVariables">) {
  if (!machine) return;
  const dialect = getDialect(cmd.dialect);
  const variables = (dialect && readBasicVariables(peek, dialect)) ?? [];
  post({ type: "basicVariables", variables, requestId: cmd.requestId });
}

/** The components whose bytes are the machine's memory: RAM, a screen's RAM, the RAM inside an I/O chip. */
function memoryHolders(m: Machine): (BusComponent & MemoryHolder)[] {
  return m.bus.getComponents().filter((component): component is BusComponent & MemoryHolder => "getData" in component && "loadData" in component);
}

// What a savestate that failed is told in is the whole sentence: the page
// shows it as it is, and an agent is answered with it. Each named its
// context again ("Savestate: Save failed: Error: …").
function handleSaveState(cmd: Cmd<"saveState">) {
  if (!machine) { post({ type: "stateError", message: "The state was not saved: no machine is loaded.", requestId: cmd.requestId }); return; }
  try {
    const cpu = machine.getCpu();
    const cpuState = cpu.getState();
    // The machine's memory, from the components that hold it. It used to be
    // every address read through the bus: the registers among them, and at an
    // address the C64 has a ROM banked in, the ROM and not the RAM under it.
    const state = {
      cpuState,
      memory: new Map(memoryHolders(machine).map((holder) => [holder.id, Uint8Array.from(holder.getData())])),
      totalCycles: machine.getTotalCycles(),
      timestamp: Date.now(),
    };
    const dropped = savedStates.save(currentMachineId, cmd.slotName, state);
    // The page keeps it for the next visit: a copy, which the machine's next write is not in.
    const snapshot = { ...state, memory: [...state.memory].map(([id, bytes]): [string, Uint8Array] => [id, bytes.slice()]) };
    post({ type: "stateSaved", slotName: cmd.slotName, state: snapshot, dropped, requestId: cmd.requestId });
  } catch (e) {
    log.error("the state could not be saved", e);
    post({ type: "stateError", message: `The state was not saved: ${errorMessage(e)}`, requestId: cmd.requestId });
  }
}

function handleLoadState(cmd: Cmd<"loadState">) {
  if (!machine) { post({ type: "stateError", message: "The state was not loaded: no machine is loaded.", requestId: cmd.requestId }); return; }
  const state = savedStates.get(currentMachineId, cmd.slotName);
  if (!state) { post({ type: "stateError", message: `There is no saved state "${cmd.slotName}".`, requestId: cmd.requestId }); return; }
  try {
    const cpu = machine.getCpu();
    // Restore memory, into the components that hold it. It used to be written
    // back address by address, and an address that is a register did what a
    // register does with a write: the disk controller's status, put back,
    // was a command, and the Apple I printed its last character again.
    for (const holder of memoryHolders(machine)) {
      const bytes = state.memory.get(holder.id);
      if (bytes && bytes.length === holder.getData().length) holder.loadData(bytes);
    }
    // Restore CPU state
    cpu.setState(state.cpuState);
    machine.setTotalCycles(state.totalCycles);
    running = false;
    sendFrame();
    sendDebugInfo();
    post({ type: "stateLoaded", slotName: cmd.slotName, requestId: cmd.requestId });
    post({ type: "paused", reason: "user", address: cpu.pc });
  } catch (e) {
    log.error("the state could not be loaded", e);
    post({ type: "stateError", message: `The state was not loaded: ${errorMessage(e)}`, requestId: cmd.requestId });
  }
}

function handleListStates(cmd: Cmd<"listStates">) {
  post({ type: "stateList", slots: savedStates.slotsOf(currentMachineId), requestId: cmd.requestId });
}

function handleDeleteState(cmd: Cmd<"deleteState">) {
  if (!savedStates.delete(currentMachineId, cmd.slotName)) {
    post({ type: "stateError", message: `There is no saved state "${cmd.slotName}".`, requestId: cmd.requestId });
    return;
  }
  post({ type: "stateDeleted", slotName: cmd.slotName, requestId: cmd.requestId });
}

/** The loaded machine's states as the page kept them from an earlier visit. A slot saved since keeps what it has. */
function handleRestoreStates(cmd: Cmd<"restoreStates">) {
  if (machine) {
    for (const { slotName, state } of cmd.states) savedStates.restore(currentMachineId, slotName, { ...state, memory: new Map(state.memory) });
  }
  post({ type: "stateList", slots: savedStates.slotsOf(currentMachineId), requestId: cmd.requestId });
}

function handleWriteRegister(cmd: Cmd<"writeRegister">) {
  if (!machine) return;
  const cpu = machine.getCpu();
  if (!cpu.setRegister(cmd.register, cmd.value)) {
    post({ type: "error", message: `${machine.config.cpu} has no register "${cmd.register}"` });
    return;
  }
  sendFrame();
  sendDebugInfo();
}

function handleSearchMemory(cmd: Cmd<"searchMemory">) {
  if (!machine) return;
  const { pattern, startAddress } = cmd;
  const spaceId = cmd.space ?? "memory";
  let found = false;
  let foundAddr = 0;
  const maxAddr = spaceId === "io" ? 0x100 : 0x10000;

  for (let offset = 0; offset < maxAddr; offset++) {
    const addr = (startAddress + offset) % maxAddr;
    let match = true;
    for (let j = 0; j < pattern.length; j++) {
      const byte = spaceId === "io"
        ? machine.bus.ioReadRaw((addr + j) % maxAddr)
        : peek((addr + j) % maxAddr);
      if (byte !== pattern[j]) { match = false; break; }
    }
    if (match) {
      found = true;
      foundAddr = addr;
      break;
    }
  }
  post({ type: "searchResult", address: foundAddr, found, requestId: cmd.requestId });
}

function handleEvalWatchExpressions(cmd: Cmd<"evalWatchExpressions">) {
  if (!machine) return;
  const cpu = machine.getCpu();
  const cpuState = cpu.getState() as Record<string, unknown>;
  const watchResults = cmd.expressions.map((e: { id: string; expr: string }) => ({
    id: e.id,
    value: evaluateWatch(e.expr, cpuState, peek, cpu.type),
  }));
  post({ type: "watchValues", values: watchResults, requestId: cmd.requestId });
}

/** A component that puts bytes on a serial line: a UART, whose output the terminal shows. */
type SerialSender = import("@/tools/ide/lib/types/emulator").BusComponent & { drainOutput(): number[] };
const sendsSerial = (comp: import("@/tools/ide/lib/types/emulator").BusComponent): comp is SerialSender =>
  "drainOutput" in comp && typeof (comp as { drainOutput?: unknown }).drainOutput === "function";

function handleSerialInput(cmd: Cmd<"serialInput">) {
  if (!machine) return;
  if (cmd.portKey !== undefined) {
    const handler = machine.peripheralBus.getHandler(cmd.portKey);
    if (handler && "send" in handler) handler.send(cmd.byte);
    return;
  }
  // No port named: a key typed in the Terminal panel. It comes in on the line
  // whose output the panel shows, the UART's port; or, on a machine whose
  // terminal is its keyboard, as a key typed there. It used to be sent to a
  // port called external:terminal, which nothing registers: every key was dropped.
  const uart = machine.bus.getComponents().find(sendsSerial);
  const line = uart ? machine.peripheralBus.getHandler(`${uart.id}:serial-0`) : null;
  if (line && "receive" in line) line.receive(cmd.byte & 0xff);
  else if (cachedSerialKeyboard) cachedSerialKeyboard.sendByte(cmd.byte & 0xff);
  else return;
  if (kickNextTick) kickNextTick();
}

// --- Dispatch map ---

/** Every command in the protocol must have a handler, and every handler must be for a
 *  command that exists. Record<string, ...> asserted neither: a command added to the
 *  protocol with no handler was a silent no-op at runtime, and a handler for a command
 *  that had been renamed was dead code nothing pointed at. */
type CommandHandlers = { [K in WorkerCommand["type"]]: (cmd: Cmd<K>) => void };

const handlers: CommandHandlers = {
  loadMachine: handleLoadMachine,
  loadProgram: handleLoadProgram,
  loadRom: handleLoadRom,
  start: handleStart,
  pause: handlePause,
  step: handleStep,
  reset: handleReset,
  nmi: handleNmi,
  cpuReset: handleCpuReset,
  setBreakpoints: handleSetBreakpoints,
  setWatchpoints: handleSetWatchpoints,
  readMemory: handleReadMemory,
  writeMemory: handleWriteMemory,
  debugWriteMemory: handleDebugWriteMemory,
  getAddressSpaces: handleGetAddressSpaces,
  getMemoryMap: handleGetMemoryMap,
  stepOver: handleStepOver,
  stepOut: handleStepOut,
  getDisassembly: handleGetDisassembly,
  keyDown: handleKeyDown,
  frontPanel: handleFrontPanel,
  keyUp: handleKeyUp,
  releaseAllKeys: handleReleaseAllKeys,
  getStack: handleGetStack,
  setThrottle: handleSetThrottle,
  setLiveDebugInfo: handleSetLiveDebugInfo,
  setExecutionLog: handleSetExecutionLog,
  refreshDebugInfo: handleRefreshDebugInfo,
  cassetteLoad: handleCassetteLoad,
  cassetteRecord: handleCassetteRecord,
  cassetteStop: handleCassetteStop,
  cassetteRewind: handleCassetteRewind,
  cassetteEject: handleCassetteEject,
  diskLoad: handleDiskLoad,
  diskEject: handleDiskEject,
  diskSave: handleDiskSave,
  screenCapture: handleScreenCapture,
  joystickState: handleJoystickState,
  waferLoad: handleWaferLoad,
  waferBlank: handleWaferBlank,
  waferEject: handleWaferEject,
  waferSave: handleWaferSave,
  connectPorts: handleConnectPorts,
  disconnectPort: handleDisconnectPort,
  getAvailablePorts: handleGetAvailablePorts,
  getPortConnections: handleGetPortConnections,
  addComponent: handleAddComponent,
  removeComponent: handleRemoveComponent,
  loadBasicProgram: handleLoadBasicProgram,
  stepBasicLine: handleStepBasicLine,
  setBasicBreakpoints: handleSetBasicBreakpoints,
  readBasicVariables: handleReadBasicVariables,
  saveState: handleSaveState,
  loadState: handleLoadState,
  listStates: handleListStates,
  restoreStates: handleRestoreStates,
  deleteState: handleDeleteState,
  writeRegister: handleWriteRegister,
  searchMemory: handleSearchMemory,
  evalWatchExpressions: handleEvalWatchExpressions,
  serialInput: handleSerialInput,
};

function handleCommand(cmd: WorkerCommand) {
  // The cast is the one place the union has to be collapsed: TypeScript cannot correlate
  // handlers[cmd.type] with cmd itself. Both sides are checked by CommandHandlers.
  const handler = handlers[cmd.type] as ((c: WorkerCommand) => void) | undefined;
  // A command asked under an id is owed an answer under it. These errors went
  // out without one, so whoever asked was never told and waited out its two
  // minutes.
  const { requestId } = cmd as Requested;
  answeredRequestId = undefined;
  if (!handler) {
    post({ type: "error", message: `Unknown worker command: ${(cmd as { type: string })?.type}`, requestId });
    return;
  }
  try {
    handler(cmd);
  } catch (e) {
    // Individual handlers were hardened one at a time; this catches the ones that were not,
    // so a bad payload produces an error event instead of killing the dispatcher.
    post({ type: "error", message: `${cmd.type}: ${errorMessage(e)}`, requestId });
    return;
  }
  // Every handler answers before it returns. One that had nothing to answer
  // with - no machine is loaded, or the machine has no such part - returned
  // without a word.
  if (requestId !== undefined && answeredRequestId !== requestId) {
    post({ type: "error", message: `${cmd.type}: ${machine ? "this machine has nothing to answer that with" : "no machine is loaded"}`, requestId });
  }
}

/** Rescan cached keyboard/cassette/disk interfaces after dynamic component changes */
function rescanCachedInterfaces(): void {
  if (!machine) return;
  const config = machine.config;

  const kbdId = config.keyboard?.componentId ?? "keyboard";
  const kbdComp = machine.bus.getComponent(kbdId);
  cachedKeyboard = kbdComp && "keyDown" in kbdComp && "keyUp" in kbdComp
    ? kbdComp as typeof cachedKeyboard
    : null;

  cachedCassetteIO = null;
  cachedDiskIO = null;
  for (const comp of machine.bus.getComponents()) {
    if (!cachedCassetteIO && isCassetteCapable(comp)) {
      cachedCassetteIO = comp;
    }
    if (!cachedDiskIO && isDiskCapable(comp)) {
      cachedDiskIO = comp;
    }
  }
  postMediaInterfaces();
}

/**
 * Which media the machine takes. The deck and the drives are panels of every
 * machine, and one with no interface for them took tapes and disks that
 * reached nothing: the page is told, so they can say so.
 */
function postMediaInterfaces(): void {
  post({ type: "mediaInterfaces", cassette: cachedCassetteIO !== null, disk: cachedDiskIO !== null });
}

/** Get stack pointer from CPU state */
function getStackPointer(cpu: CpuComponent): number {
  const state = cpu.getState();
  return Number(state.sp ?? 0);
}

// Track when each key was pressed (row<<8|bit -> timestamp in ms)
const activeKeyPresses = new Map<number, number>();

/** Drain the keyboard event queue, enforcing minimum hold time for key presses */
function drainKeyQueue() {
  const kbd = cachedKeyboard;
  if (!kbd || keyQueue.length === 0) return;

  const now = performance.now();
  let i = 0;
  while (i < keyQueue.length) {
    const evt = keyQueue[i];
    const key = (evt.row << 8) | evt.bit;
    // Only keyUp events remain in the queue; apply once hold time has elapsed
    const pressedAt = activeKeyPresses.get(key) ?? 0;
    if (now - pressedAt >= MIN_KEY_HOLD_MS) {
      kbd.keyUp(evt.row, evt.bit);
      activeKeyPresses.delete(key);
      keyQueue.splice(i, 1);
    } else {
      i++;
    }
  }
}

function startEmulationLoop() {
  if (!machine || !running) return;

  // Cancel any pending frame
  if (frameInterval) { clearTimeout(frameInterval); frameInterval = null; }

  const config = machine.config;
  const fps = config.displayFrequencyHz ?? 60;
  const cyclesPerFrame = Math.floor(config.clockSpeedHz / fps);
  const msPerFrame = 1000 / fps;
  const cpu = machine.getCpu();
  const bus = machine.bus;

  // In unthrottled mode, run multiple frames per tick to amortize setTimeout's
  // ~4ms minimum delay. 8 frames ≈ 2ms compute, so ~8 frames / ~6ms ≈ 50-80x.
  const BATCH_FRAMES = 8;

  /**
   * When the next throttled frame is due. Each frame moves it on by one
   * frame's time, whenever the frame itself ran: a frame was timed from when
   * the one before it began, so a timer that fired late was never made up
   * for, and one run early for a key press bought a frame outright.
   */
  let nextDue = performance.now();

  // A throw inside a frame used to leave `running` true with no timer scheduled: the worker
  // believed it was running, the UI was told nothing, and no command could restart it.
  function tick() {
    try {
      runTick();
    } catch (e) {
      running = false;
      if (frameInterval) { clearTimeout(frameInterval); frameInterval = null; }
      post({
        type: "error",
        message: `Emulation stopped: ${errorMessage(e)}`,
        fatal: true,
      });
    }
  }

  function runTick() {
    if (!machine || !running) return;

    drainKeyQueue();

    const framesToRun = throttled ? 1 : BATCH_FRAMES;
    const targetCycles = cyclesPerFrame * framesToRun;
    let cyclesRun = 0;

    /** Stop for a watchpoint the instruction just run tripped. */
    const stoppedAtWatchpoint = (): boolean => {
      if (!watchpointTripped()) return false;
      running = false;
      pausedAtBreakpoint = cpu.pc;
      sendFrame();
      sendDebugInfo();
      // What led here, before the pause it explains.
      flushExecutionLog();
      post({ type: "paused", reason: "breakpoint", address: cpu.pc });
      return true;
    };

    while (cyclesRun < targetCycles && running) {
      // Check watchpoints from previous instruction's memory accesses
      if (stoppedAtWatchpoint()) return;

      // And whether that instruction brought the interpreter to a line with a breakpoint.
      if (basicBreakpoints.armed) {
        const line = basicBreakpoints.arrivedOn(currentBasicLine());
        if (line !== null) {
          running = false;
          pausedAtBreakpoint = null;
          sendFrame();
          sendDebugInfo();
          flushExecutionLog();
          post({ type: "paused", reason: "breakpoint", address: cpu.pc });
          post({ type: "basicLinePaused", basicLineNumber: line, address: cpu.pc });
          return;
        }
      }

      if (hasBreakpoints && cpu.pc === resumeSkipAddress && breakpointsAt.has(cpu.pc)) {
        // The breakpoint the run was resumed from. Let this one instruction
        // through and arm it again, so an instruction that jumps to itself still
        // stops on the next pass rather than spinning.
        resumeSkipAddress = null;
      } else if (breaksAt(cpu)) {
        running = false;
        pausedAtBreakpoint = cpu.pc;
        sendFrame();
        sendDebugInfo();
        flushExecutionLog();
        post({ type: "paused", reason: "breakpoint", address: cpu.pc });
        return;
      }

      if (cpu.halted) {
        bus.tick(4);
        cyclesRun += 4;
        machine!.addCycles(4);
        // Check for INT first (e.g. EI 40 Hz heartbeat), then fall back to NMI.
        // What wakes the CPU is logged, with the state it slept in to say what changed.
        const asleep = executionLogEnabled ? cpu.getState() : null;
        const from = cpu.pc;
        const interruptedAt = machine!.getTotalCycles();
        const intCycles = cpu.handleInterrupts();
        if (intCycles > 0) {
          bus.tick(intCycles);
          cyclesRun += intCycles;
          machine!.addCycles(intCycles);
          if (asleep) logInterrupt("INT", from, interruptedAt, asleep);
        } else if (config.haltTriggersNmi && cpu.triggerNmi) {
          const nmiCycles = cpu.triggerNmi();
          bus.tick(nmiCycles);
          cyclesRun += nmiCycles;
          machine!.addCycles(nmiCycles);
          if (asleep) logInterrupt("NMI", from, interruptedAt, asleep);
        }
      } else {
        let beforeState: Record<string, unknown> | null = null;
        let stepCycle = 0;
        if (executionLogEnabled) {
          beforeState = cpu.getState();
          stepCycle = machine!.getTotalCycles();
        }
        const stepPC = cpu.pc;
        const cycles = cpu.step();
        bus.tick(cycles);
        let afterState: Record<string, unknown> | null = null;
        if (executionLogEnabled && beforeState) {
          afterState = cpu.getState();
          logInstruction(stepPC, stepCycle, beforeState, afterState);
        }
        const from = cpu.pc;
        const intCycles = cpu.handleInterrupts();
        if (intCycles > 0) {
          bus.tick(intCycles);
          if (afterState) logInterrupt("INT", from, stepCycle + cycles, afterState);
        }
        const total = cycles + intCycles;
        machine!.addCycles(total);
        cyclesRun += total;
      }
    }

    // The last instruction of the frame too: left for the next frame's first
    // look, a pause that came in between would have had Continue drop it.
    if (running && stoppedAtWatchpoint()) return;

    sendFrame();

    if (liveDebugInfo) {
      const now = performance.now();
      if (now - lastDebugInfoTime >= 200) {
        lastDebugInfoTime = now;
        sendDebugInfo();
      }
    }

    if (executionLogEnabled && executionLog.size > 0) {
      // Five times a second while the disassembly is being sent as well, and
      // every frame when it is not. It used to ask how long since the
      // disassembly was sent, just after sending it: with Track PC on, which
      // is how the debugger starts, a running machine's log never arrived.
      const now = performance.now();
      if (now - lastLogFlushTime >= 200 || !liveDebugInfo) {
        lastLogFlushTime = now;
        flushExecutionLog();
      }
    }

    if (!running) return;

    if (throttled) {
      // A frame behind at most: a machine that was held up, or cannot keep
      // up, does not run on to make up all it missed.
      const now = performance.now();
      nextDue = Math.max(nextDue + msPerFrame, now - msPerFrame);
      frameInterval = setTimeout(tick, Math.max(0, nextDue - now));
    } else {
      frameInterval = setTimeout(tick, 0);
    }
  }

  // A key press runs the frame that is waiting at once, so the machine sees
  // the key without waiting it out. One such frame: the frame after it is
  // due when it would have been, and until then another key runs nothing
  // early. Every key used to: a key held down, which repeats, ran the
  // machine half as fast again.
  kickNextTick = () => {
    // (A timer's delay is whole milliseconds, so a frame can run a fraction of one before it is due.)
    if (throttled && frameInterval && nextDue - performance.now() <= msPerFrame + 1) {
      clearTimeout(frameInterval);
      frameInterval = setTimeout(tick, 0);
    }
  };

  tick();
}

function sendFrame() {
  if (!machine) return;

  const cpu = machine.getCpu();
  const cpuState = cpu.getState();

  // Collect extra frame state from components (e.g., TRS-80 wideMode)
  for (const comp of machine.bus.getComponents()) {
    if (comp.getFrameState) {
      Object.assign(cpuState, comp.getFrameState(running));
    }
  }

  // Report cassette state for any machine with a cassette interface
  postCassetteState();

  // Report disk state for any machine with a floppy controller
  if (cachedDiskIO) {
    post({ type: "diskState", drives: cachedDiskIO.getDriveState() });
  }

  // Drain serial output from any UART-like components via peripheral bus
  drainSerialOutput();

  // Drain peripheral outputs (printer, votrax, audio)
  drainPeripheralOutputs();

  // Get display buffer using cached display component
  const display = machine.bus.getDisplayComponent();
  if (display) {
    // Inject terminal cursor position into cpuState for UI rendering
    if ("getCursor" in display) {
      const cursor = (display as { getCursor(): { x: number; y: number } }).getCursor();
      cpuState.cursorX = cursor.x;
      cpuState.cursorY = cursor.y;
    }
    // A fresh copy per frame, transferred rather than cloned. An A/B "double buffer" used
    // to sit here, but a transferred ArrayBuffer is detached on arrival, so both halves
    // were re-allocated every frame anyway — the same allocation, without the pretence.
    const src = display.getDisplayBuffer();
    const displayBuffer = new ArrayBuffer(src.length);
    new Uint8Array(displayBuffer).set(src);
    self.postMessage(
      { type: "frame", cpuState, displayBuffer, totalCycles: machine.getTotalCycles() },
      { transfer: [displayBuffer] },
    );
  } else {
    post({
      type: "frame",
      cpuState,
      displayBuffer: new ArrayBuffer(0),
      totalCycles: machine.getTotalCycles(),
    });
  }
}

/** Flush execution log entries to main thread */
function flushExecutionLog() {
  const entries = executionLog.drain();
  if (entries.length === 0) return;
  post({ type: "executionLog", entries });
}

/** Send disassembly and stack info to main thread for debug panel */
function sendDebugInfo() {
  if (!machine) return;
  // How often each breakpoint has been reached. One that logs and carries on
  // never pauses for itself: this is where its count is told.
  if (hasBreakpoints) {
    post({ type: "breakpointHits", hits: [...breakpointsAt.keys()].map((address) => ({ address, count: breakpointHitCounts.get(address) ?? 0 })) });
  }
  const cpu = machine.getCpu();
  const pc = cpu.pc;
  const sp = getStackPointer(cpu);
  const cpuType = machine.config.cpu as CpuType;

  // Disassemble around PC: start ~30 bytes before PC, disassemble 40 instructions,
  // then find PC in the result and take a window of ~10 before + ~10 after
  try {
    const startAddr = Math.max(0, pc - 30);
    const allLines = disassemble(cpuType, startAddr, 40, peek);
    // Find PC index in the disassembled lines
    let pcIndex = allLines.findIndex((l) => l.address === pc);
    if (pcIndex === -1) {
      // PC not found in backward scan — fall back to disassembling from PC
      const fallback = disassemble(cpuType, pc, 20, peek);
      pcIndex = 0;
      allLines.length = 0;
      allLines.push(...fallback);
    }
    // Take a window of ~10 before + ~10 after PC
    const windowStart = Math.max(0, pcIndex - 10);
    const windowEnd = Math.min(allLines.length, pcIndex + 11);
    const windowLines = allLines.slice(windowStart, windowEnd);

    post({
      type: "disassembly",
      lines: windowLines.map((l) => ({
        address: l.address,
        bytes: l.bytes,
        mnemonic: l.mnemonic,
        operands: l.operands,
        isCurrentPC: l.address === pc,
        hasBreakpoint: breakpointsAt.has(l.address),
      })),
    });
  } catch (e) {
    // The rest of the debug info still goes out.
    disassemblyFailed(e);
  }

  // Send stack data: the 16 bytes on top. Where the top is from the pointer is
  // the CPU's: read from the pointer itself, a 6502's stack was shown out of
  // the zero page and a 6800's a byte too low.
  const stackEntries: { address: number; value: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const addr = stackAddress(machine.config.cpu, sp, i);
    stackEntries.push({ address: addr, value: peek(addr) });
  }
  post({ type: "stackData", entries: stackEntries });
}

/**
 * Drain every OutputProvider once per frame. A new peripheral only has to implement the
 * interface; nothing here or on the main thread lists device types.
 */
function drainPeripheralOutputs(): void {
  if (!machine) return;
  for (const comp of machine.bus.getComponents()) {
    if (!isOutputProvider(comp)) continue;
    const output = comp.drainPeripheralOutput();
    if (output) post({ type: "peripheralOutput", componentId: comp.id, output });
  }
}

/**
 * Drain serial output from UART components: the ones with a `drainOutput()`
 * method (duck-typed). What each sent goes two ways: to the Terminal panel, as
 * a serialOutput event, and down the line to whatever is plugged into its
 * port. The bus's handler for a connected port passes what is sent to the
 * other end, and nothing called it: a printer on the RS-232 printed nothing.
 */
function drainSerialOutput(): void {
  if (!machine) return;
  for (const comp of machine.bus.getComponents()) {
    if (!sendsSerial(comp)) continue;
    const bytes = comp.drainOutput();
    if (bytes.length === 0) continue;
    const portKey = `${comp.id}:serial-0`;
    const line = machine.peripheralBus.getConnection(portKey) ? machine.peripheralBus.getHandler(portKey) : null;
    if (line && "send" in line) for (const byte of bytes) line.send(byte);
    post({ type: "serialOutput", bytes, portKey });
  }
}

self.onmessage = (e: MessageEvent<WorkerCommand>) => {
  handleCommand(e.data);
};

// A command that cannot be structured-cloned never reaches onmessage, and without this it
// disappears without a trace — the UI just waits for a reply that is never coming.
self.onmessageerror = (e: MessageEvent) => {
  // The event's type is "messageerror" every time: it told whoever read the toast nothing.
  log.error("a command could not be deserialised", e);
  post({ type: "error", message: "The emulator could not read a command it was sent, so nothing was done." });
};

post({ type: "ready" });
