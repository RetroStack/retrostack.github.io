/**
 * Worker state hygiene across a machine load.
 *
 * The emulator worker keeps its session state in module-scope variables, and
 * `loadMachine` used to clear exactly one of them (`breakpointHitCounts`). Everything
 * else — breakpoints, watchpoints, savestates, the key queue, the run loop — carried
 * over onto a machine where those addresses mean something entirely different.
 *
 * These tests drive the real worker module rather than a reimplementation of it: the
 * module installs its own `self.onmessage`, so stubbing `globalThis.self` before the
 * import gives us the production dispatch path, message protocol and all.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { WorkerCommand, WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { defaultRegistry } from "@/tools/ide/lib/core/emulator/registry";
import { MAX_SAVED_STATES } from "@/tools/ide/lib/core/emulator/worker/saved-states";
import { JV1DiskImage } from "@/tools/ide/lib/core/emulator/components/trs80/disk/jv1";
import { blankDisk } from "@/tools/ide/lib/blank-disk";
import { fmFormat } from "@/tools/ide/testing/format-streams";

const MACHINES_DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");
const trs80 = readFileSync(path.join(MACHINES_DIR, "trs80-model1.json"), "utf8");
const c64 = readFileSync(path.join(MACHINES_DIR, "c64.json"), "utf8");
const apple1 = readFileSync(path.join(MACHINES_DIR, "apple1.json"), "utf8");
const trs80Ei = readFileSync(path.join(MACHINES_DIR, "trs80-model1-ei.json"), "utf8");
const kim1 = readFileSync(path.join(MACHINES_DIR, "kim1.json"), "utf8");
const sdk85 = readFileSync(path.join(MACHINES_DIR, "sdk85.json"), "utf8");
const mpf1 = readFileSync(path.join(MACHINES_DIR, "mpf1.json"), "utf8");

/** 0x4000 is the base of main-ram on the Model I — writable, and not the reset PC. */
const RAM = 0x4000;
/** Z80 `JR -2`: an unconditional two-byte self-loop, so the CPU touches nothing else. */
const SELF_LOOP = [0x18, 0xfe];

let events: WorkerEvent[] = [];
let send: (cmd: WorkerCommand) => void;

/** Every event of one type posted since the last clear. */
function of<T extends WorkerEvent["type"]>(type: T) {
  return events.filter((e) => e.type === type) as Extract<WorkerEvent, { type: T }>[];
}

beforeAll(async () => {
  const stub = {
    postMessage: (event: WorkerEvent) => { events.push(event); },
    onmessage: null as null | ((e: { data: WorkerCommand }) => void),
  };
  (globalThis as unknown as { self: typeof stub }).self = stub;

  await import("@/tools/ide/lib/core/emulator/worker/emulator.worker");

  send = (cmd) => stub.onmessage!({ data: cmd });
  expect(of("ready")).toHaveLength(1);
});

beforeEach(() => {
  // Execution logging is a UI preference and deliberately survives a machine load, so it
  // is the one thing these tests have to put back themselves.
  send({ type: "setExecutionLog", enabled: false });
  events = [];
});

/** Run one synchronous frame and stop. startEmulationLoop() calls tick() inline before
 *  scheduling the next one, so a start/pause pair executes a real frame without timers. */
function runOneFrame() {
  send({ type: "start" });
  send({ type: "pause" });
}

describe("breakpoints do not survive a machine load", () => {
  it("pauses on a breakpoint set for the machine that is loaded", () => {
    // Positive control: without this, the negative test below passes vacuously.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setBreakpoints", breakpoints: [{ address: RAM }] });
    events = [];

    runOneFrame();

    const hits = of("paused").filter((p) => p.reason === "breakpoint");
    expect(hits).toHaveLength(1);
    expect(hits[0].address).toBe(RAM);
  });

  it("does not pause on the previous machine's breakpoints", () => {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setBreakpoints", breakpoints: [{ address: RAM }] });

    // Loading a machine must clear them. It previously cleared only the hit counts.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeRegister", register: "pc", value: RAM });
    events = [];

    runOneFrame();

    expect(of("paused").filter((p) => p.reason === "breakpoint")).toHaveLength(0);
    // ...and it genuinely ran, so the absence above means something.
    expect(of("frame").length).toBeGreaterThan(0);
  });
});

/**
 * Continuing from a breakpoint.
 *
 * The run loop tests the breakpoint set against the PC at the top of every
 * iteration, and stopping at a breakpoint leaves the PC sitting *on* it. So
 * resuming re-triggered the same breakpoint before executing a single
 * instruction: F5 and the Continue button were permanent no-ops once stopped,
 * and the only ways forward were to single-step off the address or delete the
 * breakpoint.
 */
describe("resuming from a breakpoint", () => {
  /** Z80 `NOP; NOP; JR -2`: two instructions, then a self-loop that touches nothing. */
  const NOPS_THEN_LOOP = [0x00, 0x00, 0x18, 0xfe];

  function stopAtBreakpoint() {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: NOPS_THEN_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setBreakpoints", breakpoints: [{ address: RAM }] });
    events = [];
    runOneFrame();

    const hits = of("paused").filter((p) => p.reason === "breakpoint");
    expect(hits).toHaveLength(1);
    expect(hits[0].address).toBe(RAM);
  }

  it("gets past the breakpoint it stopped on", () => {
    stopAtBreakpoint();
    events = [];

    // Continue. Before the fix this re-broke at the same address, having run
    // nothing, and did so again on every subsequent attempt.
    runOneFrame();

    expect(of("paused").filter((p) => p.reason === "breakpoint")).toHaveLength(0);
    const stoppedAt = of("paused").filter((p) => p.reason === "user");
    expect(stoppedAt).toHaveLength(1);
    expect(stoppedAt[0].address).toBeGreaterThan(RAM);
  });

  it("still stops on that breakpoint the next time it is reached", () => {
    // Stepping over it once must not disarm it. Otherwise the fix trades a
    // breakpoint that fires forever for one that fires once.
    stopAtBreakpoint();
    runOneFrame();

    send({ type: "writeRegister", register: "pc", value: RAM });
    events = [];
    runOneFrame();

    expect(of("paused").filter((p) => p.reason === "breakpoint")).toHaveLength(1);
  });

  it("stops on a different breakpoint met on the way", () => {
    // The skip is for the resume address alone, not "the next breakpoint".
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: NOPS_THEN_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({
      type: "setBreakpoints",
      breakpoints: [{ address: RAM }, { address: RAM + 1 }],
    });
    events = [];
    runOneFrame();
    expect(of("paused").filter((p) => p.reason === "breakpoint")[0].address).toBe(RAM);

    events = [];
    runOneFrame();

    const hits = of("paused").filter((p) => p.reason === "breakpoint");
    expect(hits).toHaveLength(1);
    expect(hits[0].address).toBe(RAM + 1);
  });
});

/**
 * Who decides the UI is "running".
 *
 * `start()` used to set the run state on the main thread the moment it posted
 * the command, which lost a race whenever a `reset` had been posted just before
 * it — which is exactly what Build & Run does. The reset's `stopped` reply
 * landed after the optimistic "running" and overwrote it, so the status bar read
 * "Ready" for the whole run, the power icon stayed "Power On", Machine Reset
 * stayed disabled and F5 restarted instead of pausing. Meanwhile the machine was
 * executing: the clock display ticked along at 1.5 MHz.
 */
describe("the worker reports when it is running", () => {
  it("posts running once the loop is going", () => {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    events = [];

    runOneFrame();

    expect(of("running")).toHaveLength(1);
  });

  it("posts running after the stopped that a preceding reset produces", () => {
    // Build & Run's exact order. The UI takes the last of the two, so `running`
    // has to be the one that arrives second.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    events = [];

    send({ type: "reset" });
    send({ type: "start" });
    send({ type: "pause" });

    const order = events
      .map((e) => e.type)
      .filter((t) => t === "running" || t === "stopped");
    expect(order).toEqual(["stopped", "running"]);
  });

  it("does not overwrite a pause the first tick produced", () => {
    // The other side of the same ordering. `startEmulationLoop` runs its first
    // tick synchronously, so a breakpoint on the starting PC posts `paused`
    // before `start` has finished — and announcing `running` afterwards buried
    // it. The machine really was stopped on the breakpoint; the status bar said
    // "Running" and the debug controls offered Pause, so the only way to notice
    // was that nothing ever advanced.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setBreakpoints", breakpoints: [{ address: RAM }] });
    events = [];

    send({ type: "start" });

    const order = events
      .map((e) => e.type)
      .filter((t) => t === "running" || t === "paused");
    expect(order).toEqual(["running", "paused"]);
  });
});

/** Z80 `LD (4010H),A` and then the self-loop: a program that writes one byte, once, to WRITTEN. */
const WRITER = [0x32, 0x10, 0x40, ...SELF_LOOP];
const WRITTEN = 0x4010;

describe("watchpoints do not survive a machine load", () => {
  it("pauses on a watched write for the machine that is loaded", () => {
    // The program's own write. This used to put the byte there with
    // `writeMemory` and run NOPs: it was the debugger's write that tripped it.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: WRITER });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setWatchpoints", watchpoints: [{ address: WRITTEN, size: 1, type: "write" }] });
    events = [];

    runOneFrame();

    expect(of("paused").filter((p) => p.reason === "breakpoint")).toHaveLength(1);
  });

  it("pauses on a watched read for the machine that is loaded", () => {
    // Positive control for the savestate test below: read watchpoints really are attached
    // after a machine load, so a dump that stayed silent stayed silent on purpose.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setWatchpoints", watchpoints: [{ address: RAM, size: 1, type: "read" }] });
    events = [];

    runOneFrame();

    expect(of("paused").filter((p) => p.reason === "breakpoint")).toHaveLength(1);
  });

  it("does not revive the previous machine's watchpoints when hooks are rebuilt", () => {
    // The sharp edge. loadMachine hand-rolled half of rebuildBusHooks() — the execution-log
    // half — and skipped the watchpoint half entirely. So `hasWatchpoints` stayed true while
    // the new bus had no hooks at all, and the watchpoints came back to life pointing at the
    // OLD machine's addresses the next time anything called rebuildBusHooks().
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "setWatchpoints", watchpoints: [{ address: WRITTEN, size: 1, type: "write" }] });

    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "setExecutionLog", enabled: true }); // the innocent trigger
    send({ type: "writeMemory", address: RAM, data: WRITER });
    send({ type: "writeRegister", register: "pc", value: RAM });
    events = [];

    runOneFrame();

    expect(of("paused").filter((p) => p.reason === "breakpoint")).toHaveLength(0);
    expect(of("frame").length).toBeGreaterThan(0);
  });
});

describe("what the debugger reads and writes is not the program's doing", () => {
  // A watchpoint stops the program when the program touches an address. The
  // debugger's own reads went through the same hooked read, and its writes
  // through the hooked write: each pause reads the memory view, the stack and
  // the code around PC, so a read watchpoint anywhere in those was armed again
  // by the pause itself, and Continue stopped before running an instruction.
  const WATCHED = RAM + 2;
  const breakpointPauses = () => of("paused").filter((p) => p.reason === "breakpoint");

  /** The CPU in its two-byte loop at RAM, which reads RAM and RAM+1 and nothing else, with WATCHED watched. */
  function loopWithWatch(type: "read" | "write") {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setWatchpoints", watchpoints: [{ address: WATCHED, size: 1, type }] });
  }

  it("lets Continue run after a pause, where the pause's own reads stopped it again", () => {
    loopWithWatch("read");
    runOneFrame();
    events = [];

    runOneFrame();

    expect(breakpointPauses()).toEqual([]);
    expect(of("frame").length).toBeGreaterThan(0);
  });

  const reads: [string, WorkerCommand][] = [
    ["the memory view", { type: "readMemory", address: RAM, length: 16 }],
    ["a disassembly", { type: "getDisassembly", address: RAM, count: 4 }],
    ["the stack", { type: "getStack", sp: WATCHED, count: 4 }],
    ["a memory search", { type: "searchMemory", pattern: [0xde, 0xad, 0xbe, 0xef], startAddress: 0 }],
    ["a watch expression", { type: "evalWatchExpressions", expressions: [{ id: "w", expr: "$4002" }] }],
    ["the BASIC variables", { type: "readBasicVariables", dialect: "trs80-l2" }],
    ["a refresh of the debug panels", { type: "refreshDebugInfo" }],
  ];

  it.each(reads)("does not trip a read watchpoint by reading %s", (_what, command) => {
    loopWithWatch("read");
    events = [];

    send(command);
    runOneFrame();

    expect(breakpointPauses()).toEqual([]);
  });

  it("does not trip a write watchpoint by a memory edit, or by loading a program", () => {
    loopWithWatch("write");
    events = [];

    send({ type: "writeMemory", address: WATCHED, data: [0x55] });
    send({ type: "debugWriteMemory", address: WATCHED, data: [0x56] });
    runOneFrame();
    expect(breakpointPauses()).toEqual([]);

    send({ type: "loadProgram", binary: Uint8Array.from([...SELF_LOOP, 0x00, 0x00]).buffer, address: RAM });
    runOneFrame();
    expect(breakpointPauses()).toEqual([]);
  });

  it("still makes the edit", () => {
    loopWithWatch("write");
    send({ type: "writeMemory", address: WATCHED, data: [0x55] });
    events = [];

    send({ type: "readMemory", address: WATCHED, length: 1 });

    expect([...new Uint8Array(of("memoryData")[0].data)]).toEqual([0x55]);
  });

  it("does not stop a Continue for an access made by a single step before it", () => {
    // LD A,(4005H) and then the loop. The step makes the read; the run after it makes none.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: [0x3a, 0x05, 0x40, ...SELF_LOOP] });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setWatchpoints", watchpoints: [{ address: RAM + 5, size: 1, type: "read" }] });
    send({ type: "step" });
    events = [];

    runOneFrame();

    expect(breakpointPauses()).toEqual([]);
  });

  it("still stops for the program's own read", () => {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: [0x00, 0x3a, 0x05, 0x40, ...SELF_LOOP] });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setWatchpoints", watchpoints: [{ address: RAM + 5, size: 1, type: "read" }] });
    send({ type: "readMemory", address: RAM, length: 16 });
    events = [];

    runOneFrame();

    expect(breakpointPauses()).toHaveLength(1);
  });
});

describe("a memory edit on the C64 changes what the processor has at that address", () => {
  // The 6510's port decides what answers A000-BFFF, D000-DFFF and E000-FFFF:
  // a ROM, the I/O chips, or the RAM under them. A debugger write was handed
  // to the first chip that would take it, and the three ROMs take their whole
  // range whatever the port says. An edit of D020, the border colour, went
  // into the character ROM; one under a banked-out BASIC went into BASIC.
  const LORAM = 0x01;
  const HIRAM = 0x02;
  const CHAREN = 0x04;

  /** Set the three lines the PLA goes by, as a program does through $00 and $01. */
  function bank(lines: number) {
    send({ type: "writeRegister", register: "iodirection", value: 0x07 });
    send({ type: "writeRegister", register: "ioport", value: lines });
  }
  /** The byte at an address, as the processor would read it now. */
  function byteAt(address: number): number {
    events = [];
    send({ type: "readMemory", address, length: 1 });
    return new Uint8Array(of("memoryData")[0].data)[0];
  }
  const edit = (address: number, value: number) => send({ type: "debugWriteMemory", address, data: [value] });

  beforeEach(() => {
    send({ type: "loadMachine", configJson: c64 });
  });

  it("writes D020 to the VIC, and leaves the character ROM as it was", () => {
    bank(LORAM | HIRAM);
    const inRom = byteAt(0xd020);
    bank(LORAM | HIRAM | CHAREN);

    edit(0xd020, 0x05);

    expect(byteAt(0xd020) & 0x0f).toBe(0x05);
    bank(LORAM | HIRAM);
    expect(byteAt(0xd020)).toBe(inRom);
  });

  it("writes the RAM under BASIC when BASIC is banked out, and leaves BASIC as it was", () => {
    const inRom = byteAt(0xa000);
    bank(HIRAM | CHAREN);
    expect(byteAt(0xa000)).not.toBe(0x77);

    edit(0xa000, 0x77);

    expect(byteAt(0xa000)).toBe(0x77);
    bank(LORAM | HIRAM | CHAREN);
    expect(byteAt(0xa000)).toBe(inRom);
  });

  it("still patches a ROM that is banked in, and leaves the RAM under it", () => {
    bank(CHAREN);
    const inRam = [byteAt(0xa000), byteAt(0xe000)];
    bank(LORAM | HIRAM | CHAREN);

    edit(0xa000, 0x55);
    edit(0xe000, 0x66);

    expect([byteAt(0xa000), byteAt(0xe000)]).toEqual([0x55, 0x66]);
    bank(CHAREN);
    expect([byteAt(0xa000), byteAt(0xe000)]).toEqual(inRam);
  });

  it("patches the character ROM when that is what is banked in at D000", () => {
    bank(LORAM | HIRAM);

    edit(0xd020, 0x3c);

    expect(byteAt(0xd020)).toBe(0x3c);
  });
});

describe("a BASIC line step", () => {
  // A stand-in for the interpreter: it puts 10 and then 20 in the cell Level II
  // keeps the current line's number in, and stays on 20.
  const CURLIN = 0x40a2;
  const PROGRAM = RAM + 0x200;
  const STAND_IN = [
    0x21, 0x0a, 0x00, // LD HL,10
    0x22, 0xa2, 0x40, // LD (40A2H),HL
    0x00, //             NOP
    0x21, 0x14, 0x00, // LD HL,20
    0x22, 0xa2, 0x40, // LD (40A2H),HL
    ...SELF_LOOP,
  ];
  const step: WorkerCommand = { type: "stepBasicLine", lineNumberAddress: CURLIN, lineNumbers: [10, 20] };

  beforeEach(() => {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: PROGRAM, data: STAND_IN });
    send({ type: "writeMemory", address: CURLIN, data: [0xff, 0xff] });
    send({ type: "writeRegister", register: "pc", value: PROGRAM });
    events = [];
  });

  it("stops on each line as the interpreter reaches it, where it stopped on line -1", () => {
    send(step);
    send(step);

    expect(of("basicLinePaused").map((paused) => [paused.basicLineNumber, paused.address])).toEqual([
      [10, PROGRAM + 6],
      [20, PROGRAM + 13],
    ]);
  });

  it("stops at a breakpoint on the way, on the line it had reached", () => {
    send({ type: "setBreakpoints", breakpoints: [{ address: PROGRAM + 7 }] });
    send(step);
    events = [];

    send(step);

    expect(of("basicLinePaused").map((paused) => [paused.basicLineNumber, paused.address])).toEqual([[10, PROGRAM + 7]]);
    send({ type: "setBreakpoints", breakpoints: [] });
  });

  it("does not trip a read watchpoint on the cell by looking at it", () => {
    send({ type: "setWatchpoints", watchpoints: [{ address: CURLIN, size: 1, type: "read" }] });
    send(step);
    send(step);
    events = [];

    runOneFrame();

    expect(of("paused").filter((p) => p.reason === "breakpoint")).toEqual([]);
  });
});

/*
 * A state was the worker's alone, in memory, and a reload emptied every slot.
 * The page keeps each one for the next visit: it is handed the state when it
 * is saved, and hands a machine's kept states back when the machine loads.
 */
describe("a machine's states, kept by the page", () => {
  const byte = () => {
    events = [];
    send({ type: "readMemory", address: RAM, length: 1, requestId: 99 });
    return new Uint8Array(of("memoryData")[0]!.data)[0];
  };
  const poke = (value: number) => send({ type: "writeMemory", address: RAM, data: [value] });

  beforeEach(() => {
    send({ type: "loadMachine", configJson: trs80 });
    events = [];
  });

  it("hands the page the state it saved: the processor, the memory by component, the cycles and the time", () => {
    poke(0xaa);

    send({ type: "saveState", slotName: "kept-1" });

    const saved = of("stateSaved")[0]!;
    expect(saved.slotName).toBe("kept-1");
    expect(saved.state.cpuState).toMatchObject({ pc: expect.any(Number) });
    expect(saved.state.memory.map(([id]) => id)).toEqual(expect.arrayContaining(["main-ram"]));
    const ram = saved.state.memory.find(([id]) => id === "main-ram")![1];
    expect(ram).toBeInstanceOf(Uint8Array);
    expect(ram[0]).toBe(0xaa);
    expect(saved.state.totalCycles).toEqual(expect.any(Number));
    expect(saved.state.timestamp).toBeGreaterThan(0);
  });

  it("hands over a copy: what the machine does next is not in it", () => {
    poke(0xaa);
    send({ type: "saveState", slotName: "kept-2" });
    const ram = of("stateSaved")[0]!.state.memory.find(([id]) => id === "main-ram")![1];

    poke(0x55);

    expect(ram[0]).toBe(0xaa);
  });

  it("takes back the states the page kept, lists them, and loads one as it was saved", () => {
    poke(0xaa);
    send({ type: "saveState", slotName: "kept-3" });
    const kept = of("stateSaved")[0]!.state;
    poke(0x55);
    events = [];

    // Under a name the worker has never held: as after a reload, when it holds none.
    send({ type: "restoreStates", states: [{ slotName: "from-the-store", state: kept }], requestId: 7 });

    expect(of("stateList")).toEqual([{ type: "stateList", slots: expect.arrayContaining(["from-the-store"]), requestId: 7 }]);
    send({ type: "loadState", slotName: "from-the-store" });
    expect(of("stateError")).toEqual([]);
    expect(byte()).toBe(0xaa);
  });

  it("does not put a kept state over one saved since", () => {
    poke(0xaa);
    send({ type: "saveState", slotName: "kept-4" });
    const older = of("stateSaved")[0]!.state;
    poke(0x55);
    send({ type: "saveState", slotName: "kept-4" });
    poke(0x00);

    send({ type: "restoreStates", states: [{ slotName: "kept-4", state: older }] });
    send({ type: "loadState", slotName: "kept-4" });

    expect(byte()).toBe(0x55);
  });

  it("says which state it let go to make room, so the page can let go of it too", () => {
    const dropped: { machineId: string; slotName: string }[] = [];
    for (let index = 0; index < MAX_SAVED_STATES + 1; index++) {
      events = [];
      send({ type: "saveState", slotName: `room-${index}` });
      const let_go = of("stateSaved")[0]!.dropped;
      if (let_go) dropped.push(let_go);
    }

    // More than the limit were saved here alone, so at least one went; states of earlier tests may have gone first.
    expect(dropped.length).toBeGreaterThanOrEqual(1);
    events = [];
    send({ type: "listStates" });
    const mine = dropped.filter((slot) => slot.machineId === "trs80-model1").map((slot) => slot.slotName);
    for (const slotName of mine) expect(of("stateList")[0]!.slots).not.toContain(slotName);
  });

  it("says nothing was let go where there was room", () => {
    // After the test above the worker is full: saving over a slot it holds lets nothing go.
    send({ type: "saveState", slotName: "over" });
    events = [];

    send({ type: "saveState", slotName: "over" });

    expect(of("stateSaved")[0]!.dropped).toBeNull();
  });
});

/*
 * A state could be saved and loaded, and never deleted: a slot, once used,
 * was there until twenty newer ones pushed it out.
 */
describe("deleting a saved state", () => {
  beforeEach(() => {
    send({ type: "loadMachine", configJson: trs80 });
    events = [];
  });
  const slots = () => {
    events = [];
    send({ type: "listStates" });
    return of("stateList")[0]!.slots;
  };

  it("takes the slot away: it is not listed, and there is nothing in it to load", () => {
    send({ type: "saveState", slotName: "to-delete" });
    send({ type: "saveState", slotName: "to-keep" });
    events = [];

    send({ type: "deleteState", slotName: "to-delete", requestId: 5 });

    expect(of("stateDeleted")).toEqual([{ type: "stateDeleted", slotName: "to-delete", requestId: 5 }]);
    expect(slots()).toContain("to-keep");
    expect(slots()).not.toContain("to-delete");
    events = [];
    send({ type: "loadState", slotName: "to-delete" });
    expect(of("stateError")).toEqual([{ type: "stateError", message: 'There is no saved state "to-delete".' }]);
  });

  it("says there is no such state where the slot holds none, under the asker's id", () => {
    send({ type: "deleteState", slotName: "never-saved", requestId: 6 });

    expect(of("stateDeleted")).toEqual([]);
    expect(of("stateError")).toEqual([{ type: "stateError", message: 'There is no saved state "never-saved".', requestId: 6 }]);
  });

  it("leaves another machine's slot of the same name alone", () => {
    send({ type: "saveState", slotName: "shared-name" });
    send({ type: "loadMachine", configJson: c64 });
    send({ type: "saveState", slotName: "shared-name" });

    send({ type: "deleteState", slotName: "shared-name" });

    expect(slots()).not.toContain("shared-name");
    send({ type: "loadMachine", configJson: trs80 });
    expect(slots()).toContain("shared-name");
  });
});

describe("savestates are namespaced per machine", () => {
  it("saves and restores within one machine", () => {
    send({ type: "loadMachine", configJson: trs80 });
    events = [];

    send({ type: "saveState", slotName: "slot-a" });
    expect(of("stateSaved").map((e) => e.slotName)).toEqual(["slot-a"]);

    send({ type: "listStates" });
    expect(of("stateList")[0].slots).toContain("slot-a");

    send({ type: "loadState", slotName: "slot-a" });
    expect(of("stateLoaded").map((e) => e.slotName)).toEqual(["slot-a"]);
    expect(of("stateError")).toHaveLength(0);
  });

  it("hides a state saved on another machine", () => {
    // A savestate is one machine's memory, component by component, plus that CPU's
    // register file. A Model I's has nothing in it that a C64 could take.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "saveState", slotName: "slot-a" });

    send({ type: "loadMachine", configJson: c64 });
    events = [];

    send({ type: "listStates" });
    expect(of("stateList")[0].slots).not.toContain("slot-a");

    send({ type: "loadState", slotName: "slot-a" });
    expect(of("stateLoaded")).toHaveLength(0);
    expect(of("stateError")[0].message).toBe('There is no saved state "slot-a".');
  });

  it("keeps them when switching away and back", () => {
    // Namespaced, not cleared — round-tripping through another machine must not throw the
    // user's saved states away.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "saveState", slotName: "slot-b" });
    send({ type: "loadMachine", configJson: c64 });
    send({ type: "loadMachine", configJson: trs80 });
    events = [];

    send({ type: "listStates" });
    expect(of("stateList")[0].slots).toContain("slot-b");

    send({ type: "loadState", slotName: "slot-b" });
    expect(of("stateLoaded").map((e) => e.slotName)).toEqual(["slot-b"]);
  });

  it("does not fire read watchpoints while dumping memory", () => {
    // handleSaveState walked all 64KB through the hooked read, so a single read watchpoint
    // anywhere in the space turned "save state" into "save state and halt", and every
    // read-sensitive I/O register in the machine was clocked on the way past.
    //
    // The CPU sits in a two-byte self-loop at RAM, so the only thing that can ever read
    // RAM+2 is the savestate dump.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setWatchpoints", watchpoints: [{ address: RAM + 2, size: 1, type: "read" }] });
    events = [];

    send({ type: "saveState", slotName: "slot-c" });
    expect(of("stateSaved")).toHaveLength(1);

    runOneFrame();
    expect(of("paused").filter((p) => p.reason === "breakpoint")).toHaveLength(0);
  });
});

describe("the register file", () => {
  /** The cpuState from the most recent frame the worker posted. */
  function cpuState(): Record<string, unknown> {
    const frames = of("frame");
    expect(frames.length).toBeGreaterThan(0);
    return frames[frames.length - 1].cpuState;
  }

  it("is writable by name, not just the program counter", () => {
    // handleWriteRegister reflected over the emulator object, and every CPU keeps its
    // registers in a sub-object — so `key in cpu` was false for every name but `pc` and
    // the command silently did nothing.
    send({ type: "loadMachine", configJson: trs80 });
    events = [];

    send({ type: "writeRegister", register: "b", value: 0x77 });
    expect(cpuState().b).toBe(0x77);

    send({ type: "writeRegister", register: "HL", value: 0x8765 });
    expect(cpuState().h).toBe(0x87);
    expect(cpuState().l).toBe(0x65);
  });

  it("reports a register the CPU does not have", () => {
    send({ type: "loadMachine", configJson: trs80 });
    events = [];
    send({ type: "writeRegister", register: "zz", value: 1 });
    expect(of("error")).toHaveLength(1);
  });

  it("survives a savestate round-trip", () => {
    // Savestates dumped getState() and restored it by the same reflection, so they carried
    // the whole register file out and brought only the program counter back.
    send({ type: "loadMachine", configJson: trs80 });
    // LD A,$5A : LD BC,$1234 : LD HL,$8765, then the same registers cleared.
    send({ type: "writeMemory", address: RAM, data: [0x3e, 0x5a, 0x01, 0x34, 0x12, 0x21, 0x65, 0x87] });
    send({ type: "writeMemory", address: RAM + 0x20, data: [0x3e, 0x00, 0x01, 0x00, 0x00, 0x21, 0x00, 0x00] });

    send({ type: "writeRegister", register: "pc", value: RAM });
    for (let i = 0; i < 3; i++) send({ type: "step" });
    send({ type: "saveState", slotName: "regs" });

    send({ type: "writeRegister", register: "pc", value: RAM + 0x20 });
    events = [];
    for (let i = 0; i < 3; i++) send({ type: "step" });
    expect(cpuState().a).toBe(0x00);

    send({ type: "loadState", slotName: "regs" });
    expect(of("stateLoaded")).toHaveLength(1);
    expect(cpuState().a).toBe(0x5a);
    expect(cpuState().b).toBe(0x12);
    expect(cpuState().c).toBe(0x34);
    expect(cpuState().h).toBe(0x87);
    expect(cpuState().l).toBe(0x65);
  });
});

describe("execution logging", () => {
  /** LD A,$5A : LD B,$01 : LD ($4100),A — the store gives the log a memory write. */
  const PROGRAM = [0x3e, 0x5a, 0x06, 0x01, 0x32, 0x00, 0x41];

  function runProgram(steps: number) {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: PROGRAM });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setExecutionLog", enabled: true });
    events = [];
    for (let i = 0; i < steps; i++) send({ type: "step" });
  }

  function entries() {
    return of("executionLog").flatMap((e) => e.entries);
  }

  it("records each instruction it executed, in order", () => {
    runProgram(3);
    const log = entries();
    expect(log).toHaveLength(3);
    expect(log.map((e) => e.address)).toEqual([RAM, RAM + 2, RAM + 4]);
    expect(log[0].mnemonic).toBe("LD");
    expect(log[0].bytes).toEqual([0x3e, 0x5a]);
  });

  it("attributes a memory write to the instruction that made it", () => {
    runProgram(3);
    const log = entries();
    expect(log[0].memWrites).toEqual([]);
    expect(log[2].memWrites).toEqual([{ address: 0x4100, from: 0x00, value: 0x5a }]);
  });

  it("records the registers each instruction changed, and only those", () => {
    runProgram(2);
    const log = entries();
    const changed = (i: number, reg: string) => log[i].changes.find((c) => c.reg === reg);

    expect(changed(0, "a")?.to).toBe(0x5a);
    expect(changed(1, "b")?.to).toBe(0x01);
    // LD B,$01 does not touch A, so A must not appear in that entry. (R does, on every
    // instruction — it is the Z80's refresh counter.)
    expect(changed(1, "a")).toBeUndefined();
  });

  it("does not record MEMPTR, the Z80's own scratch register, which the state carries and no program can read", () => {
    runProgram(3);

    // LD ($4100),A moves it (A above, the low byte of the next address below), and the
    // state has it, for BIT n,(HL) shows two bits of it in F.
    expect(of("frame").at(-1)?.cpuState.memptr).toBe(0x5a01);
    expect(entries().flatMap((entry) => entry.changes.map((change) => change.reg))).not.toContain("memptr");
  });

  describe("on a 6502, whose state holds its flags as an object as well", () => {
    // The log compared each value as a number, and an object is not one: it
    // was never equal to itself. Every instruction recorded a change of
    // "flags", which the panel showed as FLAGS:00→00 ahead of what did change.
    /** LDA #1 : NOP : CLC : SEC, by single steps or by a run to the address after them. */
    function logged(machineConfig: string, by: "step" | "run") {
      const at = 0x0200;
      send({ type: "loadMachine", configJson: machineConfig });
      send({ type: "writeMemory", address: at, data: [0xa9, 0x01, 0xea, 0x18, 0x38, 0xea] });
      send({ type: "writeRegister", register: "pc", value: at });
      send({ type: "setExecutionLog", enabled: true });
      events = [];
      if (by === "step") {
        for (let i = 0; i < 4; i++) send({ type: "step" });
      } else {
        send({ type: "setBreakpoints", breakpoints: [{ address: at + 5 }] });
        send({ type: "start" });
        runOneFrame();
      }
      return entries().slice(0, 4).map((entry) => entry.changes.map((change) => `${change.reg}:${change.from}>${change.to}`));
    }

    it.each([["apple1", apple1], ["c64", c64]] as const)("records what a step changed on the %s, and no flags that did not", (_name, config) => {
      const changes = logged(config, "step");

      // LDA #1 changes A, and P where it clears Z. NOP changes nothing. CLC changes nothing here, and SEC sets C.
      expect(changes.flat().filter((change) => change.startsWith("flags"))).toEqual([]);
      expect(changes[0]).toContain("a:0>1");
      expect(changes[1]).toEqual([]);
      expect(changes[3].filter((change) => change.startsWith("p:"))).toHaveLength(1);
    });

    it("records the same from a run", () => {
      expect(logged(apple1, "run")).toEqual(logged(apple1, "step"));
    });
  });

  it("still records a flip-flop, which is a yes or a no: the Z80's EI", () => {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: [0xfb, 0x00] }); // EI : NOP
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setExecutionLog", enabled: true });
    events = [];
    send({ type: "step" });
    send({ type: "step" });

    // It takes effect after the instruction that follows it.
    expect(entries().flatMap((entry) => entry.changes)).toEqual(expect.arrayContaining([{ reg: "iff1", from: 0, to: 1 }]));
  });

  it("stops recording when logging is switched off", () => {
    runProgram(1);
    expect(entries().length).toBeGreaterThan(0);

    send({ type: "setExecutionLog", enabled: false });
    events = [];
    send({ type: "step" });
    expect(of("executionLog")).toHaveLength(0);
  });

  it("keeps the preference across a machine load", () => {
    // Execution logging is a UI preference, not machine state — resetWorkerStateForMachine
    // clears the buffer but deliberately leaves the switch where the user put it.
    runProgram(1);
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: PROGRAM });
    send({ type: "writeRegister", register: "pc", value: RAM });
    events = [];

    send({ type: "step" });
    expect(entries()).toHaveLength(1);
  });

  it("discards the previous machine's entries", () => {
    runProgram(3);
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: PROGRAM });
    send({ type: "writeRegister", register: "pc", value: RAM });
    events = [];

    send({ type: "step" });
    // One entry, not four: the buffer is drained on load, so the old machine's instructions
    // cannot appear under the new machine's addresses.
    expect(entries()).toHaveLength(1);
  });
});

describe("command dispatch", () => {
  it("reports a command it has no handler for", () => {
    // Record<string, handler> silently dropped anything unrecognised, so a command the
    // worker did not implement looked exactly like one that had run and produced nothing.
    send({ type: "notARealCommand" } as unknown as WorkerCommand);
    expect(of("error")).toHaveLength(1);
    expect(of("error")[0].message).toContain("notARealCommand");
  });

  it("reports a command it could not deserialise", () => {
    // A structured-clone failure never reaches onmessage at all; without a handler the
    // command vanished and the UI waited for a reply that was never coming.
    const stub = globalThis as unknown as {
      self: { onmessageerror: ((e: MessageEvent) => void) | null };
    };
    expect(typeof stub.self.onmessageerror).toBe("function");
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    stub.self.onmessageerror!({ type: "messageerror" } as MessageEvent);
    // In words for whoever is at the page: it gave the event's type, "messageerror".
    expect(of("error").map((event) => event.message)).toEqual(["The emulator could not read a command it was sent, so nothing was done."]);
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });

  it("says a machine that will not load could not be loaded, with the reason and no exception class", () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    events = [];
    send({ type: "loadMachine", configJson: "{ this is not json" });

    const [said] = of("error").map((event) => event.message);
    expect(said).toMatch(/^Could not load the machine: /);
    expect(said).not.toMatch(/Error:/);
    expect(logged).toHaveBeenCalledWith("[emulator] the machine could not be loaded", expect.anything());
    logged.mockRestore();
  });
});

describe("a malformed config leaves the running session alone", () => {
  it("reports the error without discarding the loaded machine", () => {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setBreakpoints", breakpoints: [{ address: RAM }] });
    events = [];

    send({ type: "loadMachine", configJson: "{ not json" });
    expect(of("error")).toHaveLength(1);
    expect(of("machineLoaded")).toHaveLength(0);

    // The previous machine and its breakpoints are still there.
    events = [];
    runOneFrame();
    expect(of("paused").filter((p) => p.reason === "breakpoint")).toHaveLength(1);
  });
});

describe("key releases reach the matrix even when the machine is not running", () => {
  /** The Model I matrix is memory-mapped at 0x3800; address bit n selects row n. */
  const ROW1 = 0x3802;
  const matrixByte = (address: number) => {
    events = [];
    send({ type: "readMemory", address, length: 1 });
    return new Uint8Array(of("memoryData")[0].data as ArrayBuffer)[0];
  };
  const key = (row: number, bit: number) => (row << 8) | bit;

  beforeEach(() => {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeRegister", register: "pc", value: RAM });
  });

  it("applies a keyUp received while paused instead of queueing it until the next run", () => {
    send({ type: "keyDown", key: "a", code: key(1, 2) });
    expect(matrixByte(ROW1) & 0x04).toBe(0x04);
    runOneFrame(); // now paused
    send({ type: "keyUp", key: "a", code: key(1, 2) });
    expect(matrixByte(ROW1) & 0x04).toBe(0);
  });

  it("releaseAllKeys lets go of every tracked key and drops queued releases", () => {
    send({ type: "keyDown", key: "a", code: key(1, 2) });
    send({ type: "keyDown", key: "b", code: key(2, 0) });
    expect(matrixByte(ROW1) & 0x04).toBe(0x04);
    expect(matrixByte(0x3804) & 0x01).toBe(0x01);
    events = [];
    send({ type: "releaseAllKeys" });
    expect(of("error")).toHaveLength(0);
    expect(matrixByte(ROW1)).toBe(0);
    expect(matrixByte(0x3804)).toBe(0);
  });
});

describe("a throwing handler or tick is reported, not fatal to the worker", () => {
  it("reports a command whose handler throws and keeps serving the next one", () => {
    send({ type: "loadMachine", configJson: trs80 });
    events = [];
    // breakpoints: null makes the handler's `.map` throw.
    send({ type: "setBreakpoints", breakpoints: null } as unknown as WorkerCommand);
    expect(of("error")).toHaveLength(1);
    expect(of("error")[0].message).toContain("setBreakpoints");

    events = [];
    send({ type: "readMemory", address: RAM, length: 1 });
    expect(of("memoryData")).toHaveLength(1);
  });

  it("stops the run loop and reports a fatal error when the emulation tick throws", () => {
    // 0x3000–0x37DF is unmapped on the Model I; a component whose read throws goes there.
    const BOOM = 0x3000;
    defaultRegistry.register("boom-device", (id: string) => ({
      id,
      type: "boom-device",
      start: BOOM,
      size: 0x100,
      read: () => {
        throw new Error("bus boom");
      },
      write: () => true,
      reset: () => {},
      getState: () => ({}),
    }));
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "addComponent", componentType: "boom-device", componentId: "boom", config: {} });
    send({ type: "writeRegister", register: "pc", value: BOOM });
    events = [];

    send({ type: "start" });
    const fatal = of("error").filter((e) => e.fatal);
    expect(fatal).toHaveLength(1);
    expect(fatal[0].message).toContain("bus boom");

    // The worker is still alive and consistent: it answers, and a fresh start fails the
    // same way rather than silently doing nothing with `running` stuck on.
    events = [];
    send({ type: "readMemory", address: RAM, length: 1 });
    expect(of("memoryData")).toHaveLength(1);
    send({ type: "start" });
    expect(of("error").filter((e) => e.fatal)).toHaveLength(1);
  });
});

/*
 * What the worker swallowed so the machine could go on, it swallowed without
 * a word: a debugger hook that threw on every memory write, a trace entry
 * that could not be made, a disassembly that failed. Each is said once for
 * the machine that is loaded, and the machine goes on as it did.
 */
describe("a failure the worker carries on past", () => {
  // 0x3000-0x37DF is unmapped on the Model I. A part goes there that can be written and not read back.
  const TOUCHY = 0x3000;
  const nonFatal = () => of("error").filter((event) => !event.fatal);
  let logged: jest.SpyInstance;

  beforeEach(() => {
    logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    defaultRegistry.register("touchy-device", (id: string) => ({
      id,
      type: "touchy-device",
      start: TOUCHY,
      size: 0x100,
      read: () => {
        throw new Error("no reading this");
      },
      write: () => true,
      reset: () => {},
      getState: () => ({}),
    }));
  });
  afterEach(() => logged.mockRestore());

  /** A program that writes to the part over and over: LD A,1; LD (3000h),A; JR back to the write. */
  function writingForever() {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "addComponent", componentType: "touchy-device", componentId: "touchy", config: {} });
    send({ type: "writeMemory", address: RAM, data: [0x3e, 0x01, 0x32, 0x00, 0x30, 0x18, 0xfb] });
    send({ type: "writeRegister", register: "pc", value: RAM });
    // The log's write hook reads what was there before each write, and this part will not be read.
    send({ type: "setExecutionLog", enabled: true });
    events = [];
  }

  it("says a debugger hook failed once, however many writes it failed on", () => {
    writingForever();

    runOneFrame();
    runOneFrame();

    expect(nonFatal().map((event) => event.message)).toEqual([
      "A debugger hook failed on a memory write, so watchpoints and the execution log may miss some: no reading this",
    ]);
    expect(logged).toHaveBeenCalledWith("[emulator] a debugger hook failed on a memory write", expect.any(Error));
    // The machine went on: no fatal error, and it still answers.
    expect(of("error").filter((event) => event.fatal)).toEqual([]);
    send({ type: "setExecutionLog", enabled: false });
  });

  it("says it again for the next machine that is loaded", () => {
    writingForever();
    runOneFrame();
    expect(nonFatal()).toHaveLength(1);

    writingForever();
    runOneFrame();
    expect(nonFatal()).toHaveLength(1);
    send({ type: "setExecutionLog", enabled: false });
  });
});

describe("peripheral output leaves the worker through one channel", () => {
  it("posts a printer's bytes as a peripheralOutput event", () => {
    send({ type: "loadMachine", configJson: trs80 });
    // A memory-mapped Epson in the Model I's unmapped 0x3000 gap; the program prints one
    // byte and spins: LD A,'H'; LD (3000h),A; JR $
    send({ type: "addComponent", componentType: "epson-mx80", componentId: "printer", config: { start: "0x3000" } });
    send({ type: "writeMemory", address: RAM, data: [0x3e, 0x48, 0x32, 0x00, 0x30, ...SELF_LOOP] });
    send({ type: "writeRegister", register: "pc", value: RAM });
    events = [];

    runOneFrame();
    expect(of("peripheralOutput")).toEqual([
      { type: "peripheralOutput", componentId: "printer", output: { kind: "printer", bytes: [0x48] } },
    ]);
  });

  it("drains any OutputProvider, with no per-type list to keep in step", () => {
    // Armed only for the frame under test: the worker also drains on the UI refresh that
    // follows every memory or register write, and those happen before `events` is cleared.
    let armed = false;
    defaultRegistry.register("fake-output", (id: string) => ({
      id,
      type: "fake-output",
      reset: () => {},
      getState: () => ({}),
      drainPeripheralOutput: () => {
        if (!armed) return null;
        armed = false;
        return { kind: "audio" as const, left: [1], right: [2] };
      },
    }));
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "addComponent", componentType: "fake-output", componentId: "fake", config: {} });
    send({ type: "writeMemory", address: RAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    events = [];
    armed = true;

    runOneFrame();
    expect(of("peripheralOutput")).toEqual([
      { type: "peripheralOutput", componentId: "fake", output: { kind: "audio", left: [1], right: [2] } },
    ]);
  });
});

describe("each frame carries its own display buffer", () => {
  it("never hands the same ArrayBuffer to two frames", () => {
    // A transferred buffer is detached on arrival, so the old A/B "double buffer"
    // re-allocated every frame anyway — and without a transfer, as here, it handed frame 3
    // the buffer frame 1's consumer still held.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    events = [];
    runOneFrame();
    runOneFrame();
    runOneFrame();

    const buffers = of("frame").map((e) => e.displayBuffer);
    expect(buffers.length).toBeGreaterThanOrEqual(3);
    expect(new Set(buffers).size).toBe(buffers.length);
    for (const b of buffers) expect(b.byteLength).toBe(0x400); // the Model I's 1K video RAM
  });
});

describe("reads asked under a request id", () => {
  beforeEach(() => {
    send({ type: "loadMachine", configJson: trs80 });
    events = [];
  });

  it("answers each read with the id it was asked under", () => {
    send({ type: "debugWriteMemory", address: RAM, data: [0xab, 0xcd] });
    send({ type: "readMemory", address: RAM, length: 2, requestId: 7 });
    send({ type: "getStack", sp: RAM, count: 1, requestId: 8 });
    send({ type: "getDisassembly", address: RAM, count: 1, requestId: 9 });
    send({ type: "searchMemory", pattern: [0xab, 0xcd], startAddress: 0, requestId: 10 });
    const [read] = of("memoryData");
    expect(read).toMatchObject({ requestId: 7 });
    expect([...new Uint8Array(read!.data)]).toEqual([0xab, 0xcd]);
    expect(of("stackData")).toEqual([{ type: "stackData", entries: [{ address: RAM, value: 0xab }], requestId: 8 }]);
    expect(of("disassembly")[0]).toMatchObject({ requestId: 9 });
    expect(of("searchResult")).toEqual([{ type: "searchResult", address: RAM, found: true, requestId: 10 }]);
  });

  it("answers savestate commands, failures included, under their ids", () => {
    send({ type: "saveState", slotName: "a", requestId: 1 });
    send({ type: "listStates", requestId: 2 });
    send({ type: "loadState", slotName: "missing", requestId: 3 });
    expect(of("stateSaved")).toMatchObject([{ type: "stateSaved", slotName: "a", requestId: 1 }]);
    // States saved by earlier tests in this module stay with the worker.
    expect(of("stateList")).toEqual([{ type: "stateList", slots: expect.arrayContaining(["a"]), requestId: 2 }]);
    expect(of("stateError")).toEqual([{ type: "stateError", message: 'There is no saved state "missing".', requestId: 3 }]);
  });

  it("gives a save that threw its reason once, with no exception class before it", () => {
    // "Save failed: Error: the clock stopped", which the page then put "Savestate:" before.
    const clock = jest.spyOn(Date, "now").mockImplementation(() => {
      throw new Error("the clock stopped");
    });
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      send({ type: "saveState", slotName: "b", requestId: 4 });
    } finally {
      clock.mockRestore();
    }

    expect(of("stateError")).toEqual([{ type: "stateError", message: "The state was not saved: the clock stopped", requestId: 4 }]);
    // The stack stays where a developer looks for it.
    expect(logged).toHaveBeenCalledWith("[emulator] the state could not be saved", expect.any(Error));
    logged.mockRestore();
  });

  it("names the machine it loaded", () => {
    send({ type: "loadMachine", configJson: c64 });
    expect(of("machineLoaded")[0]).toMatchObject({ machineId: JSON.parse(c64).id });
  });
});

describe("the debugger looks at a register without using up what is in it", () => {
  // Some registers change by being read. The debugger read them the way the
  // program does (debugger-peek.test.ts has each chip): a saved state reads
  // all of memory, and took the key that was waiting on an Apple I with it.
  const byteAt = (address: number, space?: "io") => {
    events = [];
    send({ type: "readMemory", address, length: 1, ...(space ? { space } : {}) });
    return new Uint8Array(of("memoryData")[0].data)[0];
  };

  it("keeps a key that is waiting on the Apple I through a saved state", () => {
    send({ type: "loadMachine", configJson: apple1 });
    // As the monitor sets the keyboard's half of the PIA up: D010 is its data.
    send({ type: "debugWriteMemory", address: 0xd011, data: [0xa7] });
    send({ type: "keyDown", key: "A", code: 0xc1 });
    expect(byteAt(0xd011) & 0x80).toBe(0x80);

    send({ type: "saveState", slotName: "with-a-key" });

    expect(byteAt(0xd011) & 0x80).toBe(0x80);
    expect(byteAt(0xd010)).toBe(0xc1);
    expect(byteAt(0xd011) & 0x80).toBe(0x80);
  });

  it("keeps the expansion interface's heartbeat through a look at its port, and a search of the ports", () => {
    send({ type: "loadMachine", configJson: trs80Ei });
    // Two frames are more than the fortieth of a second between two beats.
    runOneFrame();
    runOneFrame();
    const beat = byteAt(0xe0, "io");
    expect(beat & 0x04).toBe(0x04);

    send({ type: "searchMemory", pattern: [0x12, 0x34], startAddress: 0, space: "io" });

    expect(byteAt(0xe0, "io")).toBe(beat);
  });
});

describe("the execution log reaches the page", () => {
  // LD A,5AH : LD B,1 : LD (4100H),A : JR to itself.
  const PROGRAM = [0x3e, 0x5a, 0x06, 0x01, 0x32, 0x00, 0x41, ...SELF_LOOP];
  const logged = () => of("executionLog").flatMap((event) => event.entries);

  function load() {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: PROGRAM });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "setExecutionLog", enabled: true });
  }

  afterEach(() => {
    send({ type: "pause" });
    send({ type: "setLiveDebugInfo", enabled: false });
    send({ type: "setBreakpoints", breakpoints: [] });
    send({ type: "setWatchpoints", watchpoints: [] });
  });

  it("while the machine runs with Track PC on, which is how the debugger starts", () => {
    // The log was sent only when the disassembly had not been for a fifth of
    // a second, and was asked that just after the disassembly had been sent.
    load();
    send({ type: "setLiveDebugInfo", enabled: true });
    events = [];

    send({ type: "start" });

    // Still running, and the log has come: the last of a frame of instructions,
    // which by then is the loop the program ends in.
    expect(of("paused")).toEqual([]);
    expect(logged().length).toBeGreaterThan(0);
    expect(logged().at(-1)).toMatchObject({ address: RAM + 7, mnemonic: "JR" });
  });

  it("when a breakpoint stops the run: what led to it is there before the pause is", () => {
    load();
    send({ type: "setLiveDebugInfo", enabled: true });
    send({ type: "setBreakpoints", breakpoints: [{ address: RAM + 4 }] });
    events = [];

    send({ type: "start" });

    expect(of("paused")).toMatchObject([{ reason: "breakpoint", address: RAM + 4 }]);
    expect(logged().map((entry) => entry.address)).toEqual([RAM, RAM + 2]);
    expect(events.findIndex((event) => event.type === "executionLog")).toBeLessThan(events.findIndex((event) => event.type === "paused"));
  });

  it("when a watchpoint stops it, with the instruction that tripped it", () => {
    load();
    send({ type: "setLiveDebugInfo", enabled: true });
    send({ type: "setWatchpoints", watchpoints: [{ address: 0x4100, size: 1, type: "write" }] });
    events = [];

    send({ type: "start" });

    expect(of("paused")).toMatchObject([{ reason: "breakpoint" }]);
    expect(logged().map((entry) => entry.address)).toEqual([RAM, RAM + 2, RAM + 4]);
    expect(logged()[2]!.memWrites).toEqual([{ address: 0x4100, from: 0x00, value: 0x5a }]);
    expect(events.findIndex((event) => event.type === "executionLog")).toBeLessThan(events.findIndex((event) => event.type === "paused"));
  });

  it("without the bytes a load put into memory, which no instruction wrote", () => {
    // Whatever was written while the log was on was put down to the next
    // instruction it logged: here the program itself, to its own first one.
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "setExecutionLog", enabled: true });
    send({ type: "loadProgram", binary: Uint8Array.from(PROGRAM).buffer, address: RAM });
    events = [];

    send({ type: "step" });

    expect(logged()).toMatchObject([{ address: RAM, memWrites: [] }]);
  });
});

describe("Machine Reset", () => {
  // A KIM-1 whose monitor is only its vectors: NMI to 0300H, reset to 0200H.
  const RESET_TO = 0x0200;
  const NMI_TO = 0x0300;
  function kim() {
    const monitor = new Uint8Array(0x800).fill(0xea);
    monitor.set([NMI_TO & 0xff, NMI_TO >> 8, RESET_TO & 0xff, RESET_TO >> 8], 0x7fa);
    send({ type: "loadMachine", configJson: kim1 });
    send({ type: "loadRom", componentId: "monitor", data: monitor.buffer });
    // NOP : JMP 0200H, at both addresses.
    send({ type: "writeMemory", address: RESET_TO, data: [0xea, 0x4c, 0x00, 0x02] });
    send({ type: "writeMemory", address: NMI_TO, data: [0xea, 0x4c, 0x00, 0x03] });
  }
  const pc = () => (of("frame").at(-1)?.cpuState as { pc: number } | undefined)?.pc;

  it.each(["kim1", "c64", "mpf1", "apple1"])("is the %s's reset, the processor's own, and not its NMI", (id) => {
    // The page sends an NMI unless the machine asks for the other. On a KIM-1
    // that is the ST key, and on a C64 it is RESTORE, which alone does nothing.
    const config = JSON.parse(readFileSync(path.join(MACHINES_DIR, `${id}.json`), "utf8")) as { resetType?: string };

    expect(config.resetType).toBe("cpu-reset");
  });

  it("is still the TRS-80's NMI, which is what its reset button is wired to", () => {
    expect((JSON.parse(trs80) as { resetType?: string }).resetType ?? "nmi").toBe("nmi");
  });

  it("puts a KIM-1 at its reset vector, where an NMI put it at the ST key's", () => {
    kim();
    events = [];

    send({ type: "cpuReset" });
    expect(pc()).toBe(RESET_TO);

    send({ type: "nmi" });
    expect(pc()).toBe(NMI_TO);
  });

  it("shows where the machine now is when it is paused: the panels kept the address it was at", () => {
    kim();
    send({ type: "writeRegister", register: "pc", value: 0x0280 });
    events = [];

    send({ type: "cpuReset" });

    expect(pc()).toBe(RESET_TO);
    expect(of("disassembly").at(-1)?.lines.find((line) => line.isCurrentPC)?.address).toBe(RESET_TO);
  });

  it("stops at a breakpoint on the address it resets to, having run nothing", () => {
    // Paused on a breakpoint, Continue lets the one instruction under it
    // through. After a reset the machine has arrived there afresh.
    kim();
    send({ type: "cpuReset" });
    send({ type: "setBreakpoints", breakpoints: [{ address: RESET_TO }] });
    send({ type: "start" });
    expect(of("paused").at(-1)).toMatchObject({ reason: "breakpoint", address: RESET_TO });
    send({ type: "cpuReset" });
    const cycles = of("frame").at(-1)!.totalCycles;
    events = [];

    send({ type: "start" });

    expect(of("paused")).toMatchObject([{ reason: "breakpoint", address: RESET_TO }]);
    expect(of("frame").at(-1)!.totalCycles).toBe(cycles);
    send({ type: "setBreakpoints", breakpoints: [] });
  });
});

describe("a saved state is the machine's memory, and is put back as memory", () => {
  // A state was every address read through the bus, and was put back by
  // writing every address. An address that is a register is not memory: what
  // was read from it was written into it, and a register does something with
  // what is written. And what the bus shows at an address is not always the
  // RAM that is there.
  const byteAt = (address: number) => {
    events = [];
    send({ type: "readMemory", address, length: 1 });
    return new Uint8Array(of("memoryData")[0].data)[0];
  };
  const edit = (address: number, ...data: number[]) => send({ type: "debugWriteMemory", address, data });
  const saveAndLoad = (slotName: string) => {
    send({ type: "saveState", slotName });
    events = [];
    send({ type: "loadState", slotName });
    expect(of("stateLoaded")).toHaveLength(1);
  };

  it("prints nothing on the Apple I: its last character went to the screen a second time", () => {
    send({ type: "loadMachine", configJson: apple1 });
    // The display's half of the PIA as the monitor sets it up, and then an A.
    edit(0xd012, 0x7f);
    edit(0xd013, 0xa7);
    edit(0xd012, 0xc1);
    events = [];
    send({ type: "refreshDebugInfo" });
    send({ type: "step" });
    const screen = () => [...new Uint8Array(of("frame").at(-1)!.displayBuffer)].slice(0, 4);
    const before = screen();
    expect(before[0]).not.toBe(before[1]);

    saveAndLoad("apple-screen");

    expect(screen()).toEqual(before);
  });

  it("gives the disk controller no command: the head stays on the track it was on", () => {
    // What is read at 37ECH is the status, and what is written there is a
    // command: the status put back was a STEP.
    const TRACK = 3;
    const disk = Uint8Array.from({ length: 35 * 10 * 256 }, (_, index) => Math.floor(index / 2560));
    /** Read sector 0 where the head is, and give its first byte: the track's number, on this disk. */
    const trackUnderHead = () => {
      edit(0x37ee, 0x00);
      edit(0x37ec, 0x88);
      runOneFrame();
      return byteAt(0x37ef);
    };
    send({ type: "loadMachine", configJson: trs80Ei });
    send({ type: "writeMemory", address: RAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "diskLoad", drive: 0, data: disk.buffer, format: "jv1" });
    edit(0x37e0, 0x01);
    edit(0x37ef, TRACK);
    edit(0x37ec, 0x10); // SEEK
    runOneFrame();
    edit(0x37ec, 0xd0); // and nothing in hand
    runOneFrame();

    saveAndLoad("on-track-3");
    runOneFrame();

    expect(trackUnderHead()).toBe(TRACK);
  });

  it("puts back the RAM under a ROM on the C64, and leaves the ROM alone", () => {
    const LORAM = 0x01, HIRAM = 0x02, CHAREN = 0x04;
    const bank = (lines: number) => {
      send({ type: "writeRegister", register: "iodirection", value: 0x07 });
      send({ type: "writeRegister", register: "ioport", value: lines });
    };
    send({ type: "loadMachine", configJson: c64 });
    const inRom = byteAt(0xa000);
    bank(HIRAM | CHAREN);
    edit(0xa000, 0x77);
    bank(LORAM | HIRAM | CHAREN);
    send({ type: "saveState", slotName: "under-basic" });
    bank(HIRAM | CHAREN);
    edit(0xa000, 0x11);
    bank(LORAM | HIRAM | CHAREN);
    events = [];

    send({ type: "loadState", slotName: "under-basic" });

    expect(byteAt(0xa000)).toBe(inRom);
    bank(HIRAM | CHAREN);
    expect(byteAt(0xa000)).toBe(0x77);
  });

  it("puts back the count of cycles the machine had run", () => {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    runOneFrame();
    const saved = of("frame").at(-1)!.totalCycles;
    expect(saved).toBeGreaterThan(0);
    send({ type: "saveState", slotName: "cycles" });
    runOneFrame();
    expect(of("frame").at(-1)!.totalCycles).toBeGreaterThan(saved);
    events = [];

    send({ type: "loadState", slotName: "cycles" });

    expect(of("frame").at(-1)!.totalCycles).toBe(saved);
  });

  it.each([
    ["the Model I's screen", trs80, 0x3c00],
    ["the Model I's program memory", trs80, RAM + 0x100],
    ["the RAM inside the SDK-85's 8155, where its programs are", sdk85, 0x2010],
  ])("still puts back %s", (_name, config, address) => {
    send({ type: "loadMachine", configJson: config });
    edit(address, 0x5a);
    send({ type: "saveState", slotName: "memory" });
    edit(address, 0x11);

    send({ type: "loadState", slotName: "memory" });

    expect(byteAt(address)).toBe(0x5a);
  });
});

describe("a step stops for a breakpoint by the rules a run does", () => {
  // CALL routine / NOP, and the routine: NOP / LD (4100H),A / NOP / RET.
  const ROUTINE = RAM + 0x10;
  const INSIDE = ROUTINE + 1;
  const MAIN = [0xcd, ROUTINE & 0xff, ROUTINE >> 8, 0x00, ...SELF_LOOP];
  const BODY = [0x00, 0x32, 0x00, 0x41, 0x00, 0xc9];
  function load(a = 0) {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: RAM, data: MAIN });
    send({ type: "writeMemory", address: ROUTINE, data: BODY });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "writeRegister", register: "sp", value: 0x5000 });
    send({ type: "writeRegister", register: "a", value: a });
    events = [];
  }
  const stops = () => of("paused").map((event) => [event.reason, event.address]);

  afterEach(() => {
    send({ type: "pause" });
    send({ type: "setBreakpoints", breakpoints: [] });
    send({ type: "setWatchpoints", watchpoints: [] });
  });

  describe.each([
    ["Step Over", () => send({ type: "stepOver" }), RAM + 3],
    ["Step Out", () => { send({ type: "step" }); events = []; send({ type: "stepOut" }); }, RAM + 3],
  ] as const)("%s", (_name, step, comesBackTo) => {
    it("goes through a breakpoint whose condition does not hold", () => {
      // It stopped at any address that had a breakpoint, whatever the breakpoint asked.
      load(0);
      send({ type: "setBreakpoints", breakpoints: [{ address: INSIDE, condition: "A == 5" }] });

      step();

      expect(stops()).toEqual([["step", comesBackTo]]);
    });

    it("goes through one that only logs", () => {
      load(0);
      send({ type: "setBreakpoints", breakpoints: [{ address: INSIDE, action: "log", logExpression: "A" }] });

      step();

      expect(stops()).toEqual([["step", comesBackTo]]);
    });

    it("stops at one whose condition holds, and says it is a breakpoint", () => {
      load(5);
      send({ type: "setBreakpoints", breakpoints: [{ address: INSIDE, condition: "A == 5" }] });

      step();

      expect(stops()).toEqual([["breakpoint", INSIDE]]);
    });

    it("stops when the routine trips a watchpoint, on the instruction after", () => {
      load(0);
      send({ type: "setWatchpoints", watchpoints: [{ address: 0x4100, size: 1, type: "write" }] });

      step();

      expect(stops()).toEqual([["breakpoint", ROUTINE + 4]]);
    });
  });

  it("is run on from by Continue: it stopped there again, having run nothing", () => {
    load(5);
    send({ type: "setBreakpoints", breakpoints: [{ address: INSIDE, condition: "A == 5" }] });
    send({ type: "stepOver" });
    expect(stops()).toEqual([["breakpoint", INSIDE]]);
    events = [];

    send({ type: "start" });

    expect(stops()).toEqual([]);
  });

  it("is run on from by Continue after a single step onto it, too", () => {
    load(0);
    send({ type: "setBreakpoints", breakpoints: [{ address: ROUTINE }] });
    send({ type: "step" }); // the CALL, onto the breakpoint
    events = [];

    send({ type: "start" });

    expect(stops()).toEqual([]);
  });

  it.each([
    ["the plain one first", [{ address: INSIDE }, { address: INSIDE, condition: "A == 5" }]],
    ["the conditional one first", [{ address: INSIDE, condition: "A == 5" }, { address: INSIDE }]],
  ])("stops where two breakpoints are on one address and one of them holds: %s", (_name, breakpoints) => {
    // One address had room for one breakpoint: the later of two replaced the
    // earlier, its condition with it.
    load(0);
    send({ type: "setBreakpoints", breakpoints });

    send({ type: "start" });

    expect(stops()).toEqual([["breakpoint", INSIDE]]);
  });
});

/*
 * A disk in a drive is a file the machine holds. A program writes to it, and
 * New Disk makes one that exists nowhere else. JV1, JV3 and DMK can each be
 * written out as the file they are, and nothing asked: what was written was
 * lost when the disk was ejected or the page reloaded.
 */
describe("a disk the machine holds can be taken out as a file", () => {
  const edit = (address: number, ...data: number[]) => send({ type: "debugWriteMemory", address, data });
  /** A JV1 of 35 tracks, every byte the number of its track. */
  const disk = () => Uint8Array.from({ length: 35 * 10 * 256 }, (_, index) => Math.floor(index / 2560));

  function machineWithDisk() {
    send({ type: "loadMachine", configJson: trs80Ei });
    send({ type: "writeMemory", address: RAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "diskLoad", drive: 0, data: disk().buffer, format: "jv1" });
  }

  it("gives the image with the sector the program wrote, and the rest as it was", () => {
    machineWithDisk();
    edit(0x37e0, 0x01); // drive 0
    edit(0x37ee, 0x03); // sector 3 of the track under the head
    edit(0x37ec, 0xa8); // WRITE SECTOR
    runOneFrame();
    for (let byte = 0; byte < 256; byte++) edit(0x37ef, 0x5a);
    events = [];

    send({ type: "diskSave", drive: 0, requestId: 41 });

    const [answer] = of("diskData");
    expect(answer).toMatchObject({ drive: 0, requestId: 41 });
    const image = new JV1DiskImage(new Uint8Array(answer!.data));
    expect([...image.readSector(0, 3)!]).toEqual(new Array(256).fill(0x5a));
    expect(image.readSector(0, 4)![0]).toBe(0);
    expect(image.readSector(7, 3)![0]).toBe(7);
  });

  it("says so for a drive with no disk in it", () => {
    machineWithDisk();
    events = [];

    send({ type: "diskSave", drive: 2, requestId: 42 });

    expect(of("diskData")).toEqual([]);
    expect(of("error")).toEqual([{ type: "error", message: "Drive 2 holds no disk.", requestId: 42 }]);
  });

  it("says so for a machine with no floppy drives", () => {
    send({ type: "loadMachine", configJson: trs80 });
    events = [];

    send({ type: "diskSave", drive: 0, requestId: 43 });

    expect(of("error")).toEqual([{ type: "error", message: "This machine has no floppy drives.", requestId: 43 }]);
  });
});

/*
 * A BASIC breakpoint is on a line number, and the interpreter keeps the
 * number of the line it is running in a cell of its own. The machine was
 * never told of one. This program is no BASIC: it puts 10, 20 and 30 in the
 * Level II cell (40A2H) in turn and starts over, which is all a run sees of
 * an interpreter going from line to line.
 */
describe("BASIC line breakpoints stop a run", () => {
  const CELL = 0x40a2;
  const PROGRAM = 0x4200;
  // LD HL,n / LD (40A2H),HL for 10, 20 and 30, then JR back to the start.
  const LINES = [10, 20, 30].flatMap((line) => [0x21, line, 0x00, 0x22, 0xa2, 0x40]);
  const LOOP = [...LINES, 0x18, 0x100 - (LINES.length + 2)];

  function machineRunningLines() {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: CELL, data: [0xff, 0xff] });
    send({ type: "writeMemory", address: PROGRAM, data: LOOP });
    send({ type: "writeRegister", register: "pc", value: PROGRAM });
  }
  const stops = () => of("basicLinePaused").map((stop) => stop.basicLineNumber);

  it("stops on the line that has one, says which, and pauses as any breakpoint does", () => {
    machineRunningLines();
    send({ type: "setBasicBreakpoints", lineNumberAddress: CELL, lines: [20] });
    events = [];

    send({ type: "start" });

    expect(stops()).toEqual([20]);
    expect(of("paused").map((pause) => pause.reason)).toEqual(["breakpoint"]);
    // Just past the instruction that put 20 in the cell.
    expect(of("basicLinePaused")[0]!.address).toBe(PROGRAM + 12);
  });

  it("runs on from it, to the next line that has one, and round to the first again", () => {
    machineRunningLines();
    send({ type: "setBasicBreakpoints", lineNumberAddress: CELL, lines: [20, 30] });
    events = [];

    send({ type: "start" });
    send({ type: "start" });
    send({ type: "start" });

    expect(stops()).toEqual([20, 30, 20]);
  });

  it("stops on nothing once they are taken away", () => {
    machineRunningLines();
    send({ type: "setBasicBreakpoints", lineNumberAddress: CELL, lines: [20] });
    send({ type: "setBasicBreakpoints", lineNumberAddress: CELL, lines: [] });
    events = [];

    runOneFrame();

    expect(stops()).toEqual([]);
  });

  it("does not survive a machine load", () => {
    machineRunningLines();
    send({ type: "setBasicBreakpoints", lineNumberAddress: CELL, lines: [20] });
    machineRunningLines();
    events = [];

    runOneFrame();

    expect(stops()).toEqual([]);
  });
});

/*
 * The BASIC Variables panel was never filled. The request for them took the
 * two addresses the dialect names as the table's bounds, which are where
 * the interpreter keeps the bounds: and nothing sent it.
 */
describe("the BASIC variables are read where the interpreter keeps them", () => {
  const variables = () => of("basicVariables").map((answer) => answer.variables);

  /** A Level II machine with A = 5 as its one variable, at 4300H. */
  function machineWithA() {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: 0x40f9, data: [0x00, 0x43, 0x07, 0x43] });
    send({ type: "writeMemory", address: 0x4300, data: [0x04, 0x00, 0x41, 0x00, 0x00, 0x20, 0x83] });
    events = [];
  }

  it("follows the dialect's pointers to the table and reads it", () => {
    machineWithA();

    send({ type: "readBasicVariables", dialect: "trs80-l2", requestId: 7 });

    expect(variables()).toEqual([[{ name: "A", type: "number", value: 5, address: 0x4303 }]]);
    expect(of("basicVariables")[0]!.requestId).toBe(7);
  });

  it("answers with none for a BASIC whose variables it cannot read, and for one it does not know", () => {
    machineWithA();

    send({ type: "readBasicVariables", dialect: "trs80-l1" });
    send({ type: "readBasicVariables", dialect: "no-such-basic" });

    expect(variables()).toEqual([[], []]);
  });
});

/*
 * The machine counts how often each breakpoint is reached, and kept the count
 * to itself: the Breakpoints panel has a badge for it that never showed.
 */
describe("how often each breakpoint was reached", () => {
  const PROGRAM = 0x4200;
  // NOP / NOP / JR back to the first.
  const LOOP = [0x00, 0x00, 0x18, 0xfc];
  const hits = () => of("breakpointHits").at(-1)?.hits;

  function looping(breakpoints: Extract<WorkerCommand, { type: "setBreakpoints" }>["breakpoints"]) {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: PROGRAM, data: LOOP });
    send({ type: "writeRegister", register: "pc", value: PROGRAM });
    send({ type: "setBreakpoints", breakpoints });
    events = [];
  }

  it("is told with each pause: twice round the loop is two", () => {
    looping([{ address: PROGRAM + 1 }]);

    send({ type: "start" });
    expect(hits()).toEqual([{ address: PROGRAM + 1, count: 1 }]);

    send({ type: "start" });
    expect(hits()).toEqual([{ address: PROGRAM + 1, count: 2 }]);
  });

  it("counts a breakpoint that logs and carries on, which no pause of its own would tell", () => {
    looping([{ address: PROGRAM, action: "log", logExpression: "A" }, { address: PROGRAM + 1 }]);

    send({ type: "start" });
    send({ type: "start" });

    // Each run goes through the logging one on its way to the one that stops it.
    expect(hits()).toEqual([
      { address: PROGRAM, count: 2 },
      { address: PROGRAM + 1, count: 2 },
    ]);
    expect(of("paused")).toHaveLength(2);
  });

  it("says nothing while there are no breakpoints", () => {
    looping([]);

    send({ type: "step" });

    expect(of("breakpointHits")).toEqual([]);
  });
});

/*
 * A machine attaches its own components to the bus as it is built. One
 * plugged in afterwards was added to the bus and never attached: the Screen
 * Printer reads the screen through the bus, and had none.
 */
describe("the Screen Printer, plugged into a running machine", () => {
  const SCREEN = 0x3c00;
  const printed = () => of("peripheralOutput").map((event) => (event.output.kind === "printer" ? String.fromCharCode(...event.output.bytes) : ""));

  function machineShowing(text: string) {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "writeMemory", address: SCREEN, data: [...text.padEnd(64, " ")].map((char) => char.charCodeAt(0)) });
    events = [];
  }
  const plugIn = () => send({ type: "addComponent", componentType: "screen-printer", componentId: "screen-printer", config: { videoRamId: "video-ram", cols: 64, rows: 16 } });

  it("prints what the screen shows onto the printer's paper, and answers with it", () => {
    machineShowing("READY 123");
    plugIn();

    send({ type: "screenCapture", requestId: 4 });

    const answer = of("screenCaptured")[0]!;
    expect(answer.requestId).toBe(4);
    expect(answer.text.split("\n")).toHaveLength(16);
    expect(answer.text.split("\n")[0]).toBe("READY 123");
    // The paper gets the same, and the line after it starts on a new one.
    expect(printed()).toEqual([`${answer.text}\n`]);
  });

  it("says so where it is not plugged in, and when it has been taken out again", () => {
    machineShowing("READY");

    send({ type: "screenCapture", requestId: 5 });
    plugIn();
    send({ type: "removeComponent", componentId: "screen-printer" });
    send({ type: "screenCapture", requestId: 6 });

    expect(of("error").map((error) => [error.requestId, error.message])).toEqual([
      [5, "The Screen Printer is not plugged in."],
      [6, "The Screen Printer is not plugged in."],
    ]);
    expect(printed()).toEqual([]);
  });
});

/*
 * The joystick interface could be plugged in, and nothing ever told it where
 * the stick was: a program reading its port saw a stick nobody held.
 */
describe("the joystick, plugged into a running machine", () => {
  const PROGRAM = 0x4200;
  const SEEN = 0x4300;
  // IN A,(00H) / LD (4300H),A / JR back to the IN.
  const READING = [0xdb, 0x00, 0x32, 0x00, 0x43, 0x18, 0xf9];
  const RELEASED = { up: false, down: false, left: false, right: false, fire: false };

  function machineReadingThePort(pluggedIn = true) {
    send({ type: "loadMachine", configJson: trs80 });
    if (pluggedIn) send({ type: "addComponent", componentType: "trs80-joystick", componentId: "joystick", config: { port: 0x00 } });
    send({ type: "writeMemory", address: PROGRAM, data: READING });
    send({ type: "writeRegister", register: "pc", value: PROGRAM });
  }
  /** What the program last read from port 0. */
  function seen(): number {
    runOneFrame();
    events = [];
    send({ type: "readMemory", address: SEEN, length: 1, requestId: 9 });
    return new Uint8Array(of("memoryData")[0]!.data)[0]!;
  }

  it("is read by the program as it is held: nothing, then up with fire, then nothing again", () => {
    machineReadingThePort();
    expect(seen()).toBe(255);

    send({ type: "joystickState", ...RELEASED, up: true, fire: true });
    expect(255 - seen()).toBe(1 + 16);

    send({ type: "joystickState", ...RELEASED });
    expect(seen()).toBe(255);
  });

  it("says nothing, and breaks nothing, on a machine that has no joystick", () => {
    machineReadingThePort(false);
    events = [];

    send({ type: "joystickState", ...RELEASED, up: true });

    expect(of("error")).toEqual([]);
    expect(seen()).toBe(255);
  });
});

/*
 * The Stringy Floppy could be plugged in and never had a wafer: the drive
 * can take one, make a blank one and give one back, and nothing asked it to.
 */
describe("the Stringy Floppy's wafer", () => {
  const PROGRAM = 0x4200;
  const STATUS = 0xf8;
  const DATA = 0xf9;

  function machineWithTheDrive(pluggedIn = true) {
    send({ type: "loadMachine", configJson: trs80Ei });
    if (pluggedIn) send({ type: "addComponent", componentType: "stringy-floppy", componentId: "stringy-floppy", config: { statusPort: STATUS, dataPort: DATA, clockHz: 1780000 } });
    events = [];
  }
  /** Run a program from 4200H for a frame. */
  function run(program: number[]) {
    send({ type: "writeMemory", address: PROGRAM, data: program });
    send({ type: "writeRegister", register: "pc", value: PROGRAM });
    runOneFrame();
  }
  const port = (address: number) => {
    events = [];
    send({ type: "readMemory", address, length: 1, space: "io", requestId: 1 });
    return new Uint8Array(of("memoryData")[0]!.data)[0]!;
  };
  const states = () => of("waferState").map(({ loaded, length, writeProtected }) => ({ loaded, length, writeProtected }));

  it("is loaded, and a program that starts the motor reads it back", () => {
    machineWithTheDrive();

    send({ type: "waferLoad", data: new Uint8Array(64).fill(0x5a).buffer, requestId: 2 });
    expect(states()).toEqual([{ loaded: true, length: 64, writeProtected: false }]);

    // LD A,11H / OUT (F8H),A: the motor on, reading. Then round and round.
    run([0x3e, 0x11, 0xd3, STATUS, 0x18, 0xfe]);

    // A byte is ready, the motor runs, and the byte is the wafer's.
    expect(port(STATUS) & 0x05).toBe(0x05);
    expect(port(DATA)).toBe(0x5a);
  });

  it("is made blank, written by a program, and given back with what was written", () => {
    machineWithTheDrive();
    send({ type: "waferBlank", size: 4096, requestId: 3 });

    // LD A,21H / OUT (F8H),A: the motor on, writing. LD A,42H / OUT (F9H),A: one byte.
    run([0x3e, 0x21, 0xd3, STATUS, 0x3e, 0x42, 0xd3, DATA, 0x18, 0xfe]);
    events = [];
    send({ type: "waferSave", requestId: 4 });

    const saved = new Uint8Array(of("waferData")[0]!.data);
    expect(saved).toHaveLength(4096);
    expect([...saved.slice(0, 3)]).toEqual([0x42, 0x00, 0x00]);
  });

  it("is taken out, and then there is none to give back or take out", () => {
    machineWithTheDrive();
    send({ type: "waferBlank", size: 4096, requestId: 5 });
    events = [];

    send({ type: "waferEject", requestId: 6 });
    send({ type: "waferSave", requestId: 7 });
    send({ type: "waferEject", requestId: 8 });

    expect(states()).toEqual([{ loaded: false, length: 0, writeProtected: false }]);
    expect(of("error").map((error) => [error.requestId, error.message])).toEqual([
      [7, "The drive holds no wafer."],
      [8, "The drive holds no wafer."],
    ]);
  });

  it("keeps the write protection it was loaded with: a program's writes do not reach it", () => {
    machineWithTheDrive();
    send({ type: "waferLoad", data: new Uint8Array(16).fill(0x11).buffer, writeProtect: true, requestId: 9 });

    run([0x3e, 0x21, 0xd3, STATUS, 0x3e, 0x42, 0xd3, DATA, 0x18, 0xfe]);
    events = [];
    send({ type: "waferSave", requestId: 10 });

    expect(new Uint8Array(of("waferData")[0]!.data)[0]).toBe(0x11);
  });

  it("refuses a wafer of no length, and a blank one of a size no wafer has", () => {
    machineWithTheDrive();

    send({ type: "waferLoad", data: new ArrayBuffer(0), requestId: 11 });
    send({ type: "waferBlank", size: 0, requestId: 12 });
    send({ type: "waferBlank", size: 1024 * 1024 + 1, requestId: 13 });

    expect(of("error").map((error) => [error.requestId, error.message])).toEqual([
      [11, "A wafer holds from 1 byte to 1,048,576."],
      [12, "A wafer holds from 1 byte to 1,048,576."],
      [13, "A wafer holds from 1 byte to 1,048,576."],
    ]);
    expect(states()).toEqual([]);
  });

  it("says so on a machine that has no such drive", () => {
    machineWithTheDrive(false);

    send({ type: "waferBlank", size: 4096, requestId: 14 });

    expect(of("error").map((error) => [error.requestId, error.message])).toEqual([[14, "The Stringy Floppy is not plugged in."]]);
  });
});

/*
 * Stop took the tape out of the deck, while the deck went on showing it
 * loaded. A tape played to its end stayed there until its file was loaded
 * again. And the deck said how long a tape was only while it played.
 */
describe("the cassette deck's transport", () => {
  const PROGRAM = 0x4200;
  // LD A,04H / OUT (FFH),A: the motor on. Then round and round.
  const MOTOR_ON = [0x3e, 0x04, 0xd3, 0xff, 0x18, 0xfe];
  // XOR A / OUT (FFH),A / LD A,04H / OUT (FFH),A: the motor off, and on again.
  const MOTOR_OFF_THEN_ON = [0xaf, 0xd3, 0xff, 0x3e, 0x04, 0xd3, 0xff, 0x18, 0xfe];
  /** A frame of the Model I, in T-states. */
  const FRAME = 1780000 / 60;

  function machineWithATape(bytes: number) {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "cassetteLoad", data: new Uint8Array(bytes).fill(0x55).buffer, filename: "tape.cas" });
  }
  function run(program: number[], frames = 1) {
    send({ type: "writeMemory", address: PROGRAM, data: program });
    send({ type: "writeRegister", register: "pc", value: PROGRAM });
    for (let i = 0; i < frames; i++) runOneFrame();
  }
  /** What the deck last said of itself. */
  const deck = () => of("cassetteState").at(-1)!;

  it("says what the deck holds as soon as a tape goes in, and how fast the machine's clock runs", () => {
    send({ type: "loadMachine", configJson: trs80 });
    events = [];

    send({ type: "cassetteLoad", data: new Uint8Array(4).fill(0x55).buffer, filename: "tape.cas" });

    // No frame has run: a paused machine's deck showed nothing of the tape.
    expect(of("cassetteState")).toHaveLength(1);
    expect(deck()).toMatchObject({ mode: "playing", position: 0, clockHz: 1780000 });
    expect(deck().length).toBeGreaterThan(FRAME);
  });

  it("plays a tape to its end, keeps it, and plays it again once it is rewound", () => {
    machineWithATape(1);
    const length = deck().length;
    run(MOTOR_ON, 3 + Math.ceil(length / FRAME));

    // At its end: still in the deck, and as long as it was.
    expect(deck().mode).toBe("idle");
    expect(deck().length).toBe(length);
    expect(deck().position).toBeGreaterThanOrEqual(length);

    events = [];
    send({ type: "cassetteRewind", requestId: 5 });
    expect(of("cassetteState")).toHaveLength(1);
    expect(deck()).toMatchObject({ mode: "playing", position: 0, length, requestId: 5 });

    runOneFrame();
    expect(deck().position).toBeGreaterThan(0);
    for (let i = 0; i < 3 + Math.ceil(length / FRAME); i++) runOneFrame();
    expect(deck().mode).toBe("idle");
    expect(deck().position).toBeGreaterThanOrEqual(length);
  });

  it("holds the tape at Stop, and goes on with it when the motor comes on again", () => {
    machineWithATape(100);
    const length = deck().length;
    run(MOTOR_ON, 3);
    const playing = deck();
    expect(playing.mode).toBe("playing");
    expect(playing.position).toBeGreaterThan(2 * FRAME);

    events = [];
    send({ type: "cassetteStop", requestId: 6 });

    // Stop ejected the tape: the deck was idle, and no tape was in it.
    expect(deck()).toMatchObject({ mode: "idle", position: playing.position, length, requestId: 6 });

    // The motor runs on, and the tape is held.
    runOneFrame();
    expect(deck()).toMatchObject({ mode: "idle", position: playing.position, length });

    run(MOTOR_OFF_THEN_ON);
    expect(deck().mode).toBe("playing");
    // The same tape, further on: from its start it would stand at one frame.
    expect(deck().position).toBeGreaterThan(playing.position);
    expect(deck().position).toBeLessThan(length);
  });

  it("still ends a recording at Stop, and hands over what was recorded", () => {
    send({ type: "loadMachine", configJson: trs80 });
    send({ type: "cassetteRecord" });
    expect(deck().mode).toBe("recording");
    events = [];

    send({ type: "cassetteStop", requestId: 7 });

    expect(of("cassetteData")).toHaveLength(1);
    expect(deck()).toMatchObject({ mode: "idle", requestId: 7 });
  });

  it("says the deck is empty once the tape is taken out", () => {
    machineWithATape(4);
    events = [];

    send({ type: "cassetteEject" });

    expect(deck()).toMatchObject({ mode: "idle", position: 0, length: 0 });
  });

  it("tells whoever asks that a machine has no cassette interface, and says nothing unasked", () => {
    send({ type: "loadMachine", configJson: kim1 });
    events = [];

    send({ type: "cassetteStop" });
    send({ type: "cassetteRewind" });
    expect(events).toEqual([]);

    send({ type: "cassetteStop", requestId: 8 });
    send({ type: "cassetteRewind", requestId: 9 });
    expect(of("error").map((error) => [error.requestId, error.message])).toEqual([
      [8, "This machine has no cassette interface."],
      [9, "This machine has no cassette interface."],
    ]);
  });
});

/*
 * The cassette deck and the floppy drives opened for every machine, and took
 * tapes and disks that a machine with no interface for them never saw. The
 * page was not told which machines have one.
 */
describe("what media a machine takes", () => {
  const media = () => of("mediaInterfaces").map(({ cassette, disk }) => ({ cassette, disk }));

  it.each([
    ["a Model I has a cassette interface", () => trs80, { cassette: true, disk: false }],
    ["one with the expansion interface has floppy drives too", () => trs80Ei, { cassette: true, disk: true }],
    ["a KIM-1 has neither", () => kim1, { cassette: false, disk: false }],
  ])("%s", (_name, config, expected) => {
    send({ type: "loadMachine", configJson: config() });

    expect(media()).toEqual([expected]);
    // Said before the machine is said to be loaded, so no panel shows the new machine with the old one's media.
    expect(events.findIndex((event) => event.type === "mediaInterfaces")).toBeLessThan(events.findIndex((event) => event.type === "machineLoaded"));
  });

  it("says so again when a component is plugged in or taken out: either may bring an interface or take it away", () => {
    send({ type: "loadMachine", configJson: trs80 });
    events = [];

    send({ type: "addComponent", componentType: "trs80-joystick", componentId: "joystick", config: { port: 0x00 } });
    send({ type: "removeComponent", componentId: "joystick" });

    expect(media()).toEqual([
      { cassette: true, disk: false },
      { cassette: true, disk: false },
    ]);
  });
});

/*
 * The drive panel's light was on for any drive that held a disk: the machine
 * said which drives were loaded, and not which one it was using.
 */
describe("the drive a machine has in use", () => {
  const PROGRAM = 0x4200;
  // LD A,02H / LD (37E0H),A: select drive 1. Then round and round.
  const SELECT_DRIVE_1 = [0x3e, 0x02, 0x32, 0xe0, 0x37, 0x18, 0xfe];
  /** Which drives the machine last said were in use. */
  const inUse = () => of("diskState").at(-1)!.drives.map((drive) => drive.active);

  function machineWithDisks() {
    send({ type: "loadMachine", configJson: trs80Ei });
    for (const drive of [0, 1]) send({ type: "diskLoad", drive, data: new Uint8Array(35 * 10 * 256).buffer, format: "jv1" });
    send({ type: "writeMemory", address: PROGRAM, data: SELF_LOOP });
    send({ type: "writeRegister", register: "pc", value: PROGRAM });
  }

  it("is none while the program leaves the drives alone, though they hold disks", () => {
    machineWithDisks();

    runOneFrame();

    expect(of("diskState").at(-1)!.drives.map((drive) => drive.loaded)).toEqual([true, true, false, false]);
    expect(inUse()).toEqual([false, false, false, false]);
  });

  it("is the drive the program selects, and none again once the program has left it alone for a while", () => {
    machineWithDisks();
    send({ type: "writeMemory", address: PROGRAM, data: SELECT_DRIVE_1 });

    runOneFrame();
    expect(inUse()).toEqual([false, true, false, false]);

    // Three seconds of frames with no more said to the drives.
    for (let frame = 0; frame < 180; frame++) runOneFrame();
    expect(inUse()).toEqual([false, false, false, false]);
  });
});

/*
 * The controller answered Write Track with Record Not Found: a DOS could not
 * format a disk in the machine, a blank one from New Disk included.
 */
describe("formatting a disk in the machine", () => {
  const PROGRAM = 0x4200;
  const READ_TO = 0x5000;
  // LD HL,5000H / LD B,00H / LD A,(37EFH) / LD (HL),A / INC HL / DJNZ: 256 bytes off the data register. Then round and round.
  const READ_256 = [0x21, 0x00, 0x50, 0x06, 0x00, 0x3a, 0xef, 0x37, 0x77, 0x23, 0x10, 0xf9, 0x18, 0xfe];
  const poke = (address: number, value: number) => send({ type: "debugWriteMemory", address, data: [value] });
  function run(program: number[]) {
    send({ type: "writeMemory", address: PROGRAM, data: program });
    send({ type: "writeRegister", register: "pc", value: PROGRAM });
    runOneFrame();
  }

  it("lays a track out on a blank JV3 with Write Track, and a program then reads a sector as it was formatted", () => {
    send({ type: "loadMachine", configJson: trs80Ei });
    send({ type: "diskLoad", drive: 0, data: blankDisk("jv3", 35).data.slice().buffer, format: "jv3" });
    poke(0x37e0, 0x01); // drive 0

    poke(0x37ec, 0xf4); // WRITE TRACK
    // Sectors numbered from 1, each filled with a byte of its own; then filler, for as long as a track is.
    for (const byte of [...fmFormat(0, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], { fill: (sector) => 0xb0 + sector }), ...new Array<number>(200).fill(0xff)]) poke(0x37ef, byte);

    poke(0x37ee, 6); // sector 6
    poke(0x37ec, 0x88); // READ SECTOR
    run(SELF_LOOP); // the controller finds the sector
    run(READ_256);
    events = [];
    send({ type: "readMemory", address: READ_TO, length: 256, requestId: 3 });

    expect([...new Uint8Array(of("memoryData")[0]!.data)]).toEqual(new Array(256).fill(0xb6));
    // And the disk taken out of the drive is the formatted one: its first track has sectors 1 to 10.
    events = [];
    send({ type: "diskSave", drive: 0, requestId: 4 });
    const table = new Uint8Array(of("diskData")[0]!.data);
    expect(Array.from({ length: 10 }, (_, entry) => [table[entry * 3], table[entry * 3 + 1]])).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sector) => [0, sector]));
  });
});

/*
 * The log was written by Step and by a run, and by nothing else: Step Over,
 * Step Out and the BASIC step ran their instructions unlogged. It recorded
 * what an instruction wrote and never what it read. And an interrupt left no
 * entry, though the Interrupt Timeline looks for INT and NMI.
 */
describe("the execution log records every step, what was read, and the interrupts taken", () => {
  const logged = () => of("executionLog").flatMap((event) => event.entries);
  const brief = () => logged().map((entry) => `${entry.address.toString(16)} ${entry.mnemonic}`);

  function machineWith(program: number[], config = trs80) {
    send({ type: "loadMachine", configJson: config });
    send({ type: "writeMemory", address: RAM, data: program });
    send({ type: "writeRegister", register: "pc", value: RAM });
    send({ type: "writeRegister", register: "sp", value: 0x5000 });
    send({ type: "setExecutionLog", enabled: true });
    events = [];
  }
  afterEach(() => {
    send({ type: "pause" });
    send({ type: "setBreakpoints", breakpoints: [] });
    send({ type: "setExecutionLog", enabled: false });
  });

  // CALL 4010H / JR $; at 4010H: LD A,5 / RET.
  const CALLER = [0xcd, 0x10, 0x40, 0x18, 0xfe, ...new Array<number>(11).fill(0x00), 0x3e, 0x05, 0xc9];

  it("logs the instructions Step Over ran: the call, the routine and its return", () => {
    machineWith(CALLER);

    send({ type: "stepOver" });

    expect(brief()).toEqual(["4000 CALL", "4010 LD", "4012 RET"]);
    expect(of("paused")).toMatchObject([{ reason: "step", address: RAM + 3 }]);
    // Sent before the pause is, as a step's is.
    expect(events.findIndex((event) => event.type === "executionLog")).toBeLessThan(events.findIndex((event) => event.type === "paused"));
  });

  it("logs the instructions Step Out ran, to the return and no further", () => {
    machineWith(CALLER);
    send({ type: "step" });
    events = [];

    send({ type: "stepOut" });

    expect(brief()).toEqual(["4010 LD", "4012 RET"]);
  });

  it("logs the instructions a BASIC line step ran", () => {
    // A stand-in for the interpreter: LD HL,10 / LD (40A2H),HL / NOP, which is where line 10 is reached.
    machineWith([0x21, 0x0a, 0x00, 0x22, 0xa2, 0x40, 0x00, ...SELF_LOOP]);
    send({ type: "writeMemory", address: 0x40a2, data: [0xff, 0xff] });
    events = [];

    send({ type: "stepBasicLine", lineNumberAddress: 0x40a2, lineNumbers: [10] });

    expect(of("basicLinePaused")).toMatchObject([{ basicLineNumber: 10 }]);
    expect(brief()).toEqual(["4000 LD", "4003 LD"]);
  });

  it("logs a load as a read of the byte it loaded, and not the instruction's own bytes", () => {
    // LD A,(4100H) / LD (4101H),A / POP HL.
    machineWith([0x3a, 0x00, 0x41, 0x32, 0x01, 0x41, 0xe1]);
    send({ type: "writeMemory", address: 0x4100, data: [0x5a] });
    send({ type: "writeMemory", address: 0x5000, data: [0x34, 0x12] });
    events = [];

    for (let i = 0; i < 3; i++) send({ type: "step" });

    const [load, store, pop] = logged();
    expect(load).toMatchObject({ mnemonic: "LD", memReads: [{ address: 0x4100, value: 0x5a }], memWrites: [] });
    expect(store).toMatchObject({ memReads: [], memWrites: [{ address: 0x4101, from: 0x00, value: 0x5a }] });
    // A pull reads the stack.
    expect(pop).toMatchObject({ mnemonic: "POP", memReads: [{ address: 0x5000, value: 0x34 }, { address: 0x5001, value: 0x12 }] });
  });

  it("logs the reads of a run as it logs a step's", () => {
    machineWith([0x3a, 0x00, 0x41, ...SELF_LOOP]);
    send({ type: "writeMemory", address: 0x4100, data: [0x77] });
    // The run stops after the load, before the loop fills the log.
    send({ type: "setBreakpoints", breakpoints: [{ address: RAM + 3 }] });
    events = [];

    send({ type: "start" });

    expect(logged()).toMatchObject([{ address: RAM, memReads: [{ address: 0x4100, value: 0x77 }] }]);
  });

  it("stops recording reads when the log is turned off, and leaves none for the next entry", () => {
    machineWith([0x3a, 0x00, 0x41, 0x3a, 0x00, 0x41]);
    send({ type: "setExecutionLog", enabled: false });
    send({ type: "step" });
    send({ type: "setExecutionLog", enabled: true });
    events = [];

    send({ type: "step" });

    expect(logged()).toMatchObject([{ address: RAM + 3, memReads: [{ address: 0x4100 }] }]);
    expect(logged()[0]!.memReads).toHaveLength(1);
  });

  describe("an interrupt", () => {
    // IM 1 / EI / JR $: the expansion interface's 40 Hz interrupt is taken in the loop.
    const WAITING = [0xed, 0x56, 0xfb, 0x18, 0xfe];
    const LOOP = RAM + 3;

    it("the machine takes while it is stepped is an entry of its own: where it was taken, where it went, and what it pushed", () => {
      machineWith(WAITING, trs80Ei);
      // Most of the way to the interrupt at a run, unlogged; then by steps.
      send({ type: "setExecutionLog", enabled: false });
      runOneFrame();
      send({ type: "setExecutionLog", enabled: true });
      events = [];

      for (let step = 0; step < 3000 && !logged().some((entry) => entry.mnemonic === "INT"); step++) send({ type: "step" });

      const entries = logged();
      const at = entries.findIndex((entry) => entry.mnemonic === "INT");
      expect(entries[at]).toMatchObject({ address: LOOP, mnemonic: "INT", operands: "0038", bytes: [] });
      // The return address, pushed: the loop's, its high byte at the higher address.
      expect(new Map(entries[at]!.memWrites.map((write) => [write.address, write.value]))).toEqual(
        new Map([
          [0x4fff, 0x40],
          [0x4ffe, 0x03],
        ]),
      );
      expect(entries[at]!.memWrites).toHaveLength(2);
      // What it changed: the stack pointer moved, and interrupts are off until the handler turns them on.
      expect(entries[at]!.changes.map((change) => change.reg)).toEqual(expect.arrayContaining(["sp", "iff1"]));
      // The instruction before it is the loop's own, with none of the interrupt's writes.
      expect(entries[at - 1]).toMatchObject({ address: LOOP, mnemonic: "JR", memWrites: [] });
    });

    it("the machine takes while it runs is logged the same way", () => {
      machineWith(WAITING, trs80Ei);
      // The handler: a HALT at 0038H, so the log is not run over by what follows.
      send({ type: "debugWriteMemory", address: 0x0038, data: [0x76] });
      events = [];

      runOneFrame();
      runOneFrame();

      const entries = logged();
      const at = entries.findIndex((entry) => entry.mnemonic === "INT");
      expect(entries[at]).toMatchObject({ address: LOOP, mnemonic: "INT", operands: "0038" });
      expect(entries[at + 1]).toMatchObject({ address: 0x0038, mnemonic: "HALT" });
    });

    it("that cannot be masked is an NMI entry, and is sent at once when the machine is paused", () => {
      machineWith(SELF_LOOP);

      send({ type: "nmi" });

      expect(logged()).toMatchObject([{ address: RAM, mnemonic: "NMI", operands: "0066", bytes: [] }]);
      expect(logged()[0]!.memWrites).toHaveLength(2);
    });

    it("leaves no entry while the log is off, and none of what it pushed for the next one", () => {
      machineWith(SELF_LOOP);
      // A NOP where the interrupt goes.
      send({ type: "debugWriteMemory", address: 0x0066, data: [0x00] });
      send({ type: "setExecutionLog", enabled: false });

      send({ type: "nmi" });
      send({ type: "setExecutionLog", enabled: true });
      events = [];
      send({ type: "step" });

      expect(logged()).toMatchObject([{ address: 0x0066, mnemonic: "NOP", memWrites: [], memReads: [] }]);
    });
  });
});

/*
 * The Orchestra-85 could be plugged in, and a program that played through it
 * was not heard: the values it wrote were handed over without their timing,
 * and dropped by the page.
 */
describe("the Orchestra-85, plugged into a running machine", () => {
  const PROGRAM = 0x4200;
  // LD A,FFH / OUT (B5H),A / LD B,40H / DJNZ $ / XOR A / OUT (B5H),A / LD B,40H / DJNZ $ / JR to the start: a square wave on the left.
  const SQUARE_WAVE = [0x3e, 0xff, 0xd3, 0xb5, 0x06, 0x40, 0x10, 0xfe, 0xaf, 0xd3, 0xb5, 0x06, 0x40, 0x10, 0xfe, 0x18, 0xef];
  const sound = () =>
    of("peripheralOutput").flatMap((event) => (event.output.kind === "audio" ? [event.output] : []));

  function machineWithTheOrchestra() {
    send({ type: "loadMachine", configJson: trs80Ei });
    send({ type: "addComponent", componentType: "orchestra-85", componentId: "orchestra-85", config: { portLeft: 0xb5, portRight: 0xb9 } });
    send({ type: "writeMemory", address: PROGRAM, data: SQUARE_WAVE });
    send({ type: "writeRegister", register: "pc", value: PROGRAM });
    events = [];
  }

  it("hands the page a frame of sound for each frame the program plays: a wave on the left, nothing on the right", () => {
    machineWithTheOrchestra();

    runOneFrame();
    runOneFrame();

    const frames = sound();
    expect(frames).toHaveLength(2);
    // A sixtieth of a second at 44.1 kHz, give or take the sample a frame's end falls in.
    for (const frame of frames) {
      expect(frame.sampleRate).toBe(44100);
      expect(Math.abs(frame.left.length - 735)).toBeLessThanOrEqual(1);
      expect(frame.right).toHaveLength(frame.left.length);
    }
    const left = [...frames[1]!.left];
    expect(Math.max(...left)).toBeCloseTo(127 / 128);
    expect(Math.min(...left)).toBe(-1);
    // It swings many times in the frame, and is as often up as down.
    const swings = left.filter((sample, i) => i > 0 && sample !== left[i - 1]).length;
    expect(swings).toBeGreaterThan(20);
    expect(frames[1]!.right.every((sample) => sample === 0)).toBe(true);
  });

  it("hands over nothing from a machine whose program leaves it alone", () => {
    machineWithTheOrchestra();
    send({ type: "writeMemory", address: PROGRAM, data: SELF_LOOP });

    runOneFrame();

    expect(sound()).toEqual([]);
  });
});

/*
 * The MPF-1 has a speaker, and its monitor beeps through it at every key. The
 * emulated one had none: a Speaker component was registered, declared by no
 * machine and driven by nothing.
 */
describe("the MPF-1's speaker, in a running machine", () => {
  const PROGRAM = 0x1800;
  /*
   * The monitor's own TONE loop, as the listing at electrickery.nl has it,
   * after the mode its start-up sets (port A in, B and C out):
   *   LD A,90H / OUT (03H),A / LD A,FFH
   *   SQWAVE: OUT (02H),A / LD B,65 / DJNZ $ / XOR 80H / JR SQWAVE
   * Each half of the wave is 11 + 7 + (64 x 13 + 8) + 7 + 12 = 877 T states.
   */
  const TONE = [0x3e, 0x90, 0xd3, 0x03, 0x3e, 0xff, 0xd3, 0x02, 0x06, 0x41, 0x10, 0xfe, 0xee, 0x80, 0x18, 0xf6];
  /** The same with nothing toggled: the port written over and over with bit 7 held high, as the display's scan does. */
  const SCAN = [0x3e, 0x90, 0xd3, 0x03, 0x3e, 0xc1, 0xd3, 0x02, 0x07, 0xf6, 0xc0, 0x18, 0xf9];
  const sound = () => of("peripheralOutput").flatMap((event) => (event.output.kind === "audio" ? [event.output] : []));

  function machineRunning(program: number[]) {
    send({ type: "loadMachine", configJson: mpf1 });
    send({ type: "writeMemory", address: PROGRAM, data: program });
    send({ type: "writeRegister", register: "pc", value: PROGRAM });
    events = [];
  }

  it("sounds the tone a program makes on bit 7 of port C, at the pitch its loop gives", () => {
    machineRunning(TONE);

    for (let frame = 0; frame < 12; frame++) runOneFrame();

    const frames = sound();
    expect(frames).toHaveLength(12);
    expect(frames.every((frame) => frame.sampleRate === 44100)).toBe(true);
    const samples = frames.flatMap((frame) => [...frame.left]);
    const crossings = samples.filter((sample, i) => i > 0 && samples[i - 1]! < 0 && sample >= 0).length;
    // 1.78 MHz over two halves of 877 T states: the monitor's 1 kHz tone.
    const expected = 1_780_000 / (2 * 877);
    expect(Math.abs((crossings * 44100) / samples.length - expected)).toBeLessThan(expected * 0.03);
  });

  it("says who is making it", () => {
    machineRunning(TONE);

    runOneFrame();

    expect(of("peripheralOutput").map((event) => event.componentId)).toEqual(["speaker"]);
  });

  it("is silent while a program only scans the display: bit 7 held high is no sound", () => {
    machineRunning(SCAN);

    for (let frame = 0; frame < 12; frame++) runOneFrame();

    // The port coming to its mode and to its first value is a tick, and then nothing.
    const frames = sound();
    expect(frames.length).toBeLessThan(12);
    const settled = frames.flatMap((frame) => [...frame.left]).slice(-200);
    expect(Math.max(0, ...settled.map(Math.abs))).toBeLessThan(0.001);
    events = [];
    runOneFrame();
    expect(sound()).toEqual([]);
  });
});

/*
 * The C64's SID kept what a program wrote to it and made no sound of it.
 */
describe("the C64's SID, in a running machine", () => {
  const PROGRAM = 0xc000;
  // LDA #$0F / STA $D418: full volume. LDA #$32 / STA $D400, LDA #$1C / STA $D401: 440 Hz. LDA #$F0 / STA $D406: sustain at the top.
  // LDA #$21 / STA $D404: a sawtooth, gated. Then JMP to itself.
  const A_NOTE = [0xa9, 0x0f, 0x8d, 0x18, 0xd4, 0xa9, 0x32, 0x8d, 0x00, 0xd4, 0xa9, 0x1c, 0x8d, 0x01, 0xd4, 0xa9, 0xf0, 0x8d, 0x06, 0xd4, 0xa9, 0x21, 0x8d, 0x04, 0xd4, 0x4c, 0x19, 0xc0];
  const sound = () => of("peripheralOutput").flatMap((event) => (event.output.kind === "audio" ? [event.output] : []));

  function machineRunning(program: number[]) {
    send({ type: "loadMachine", configJson: c64 });
    send({ type: "writeMemory", address: PROGRAM, data: program });
    send({ type: "writeRegister", register: "pc", value: PROGRAM });
    events = [];
  }

  it("hands the page the note a program sets playing: 440 Hz, frame after frame", () => {
    machineRunning(A_NOTE);

    for (let frame = 0; frame < 12; frame++) runOneFrame();

    const samples = sound().flatMap((frame) => [...frame.left]);
    // A fifth of a second, less what went before the gate.
    expect(samples.length).toBeGreaterThan(8000);
    const crossings = samples.filter((sample, i) => i > 0 && samples[i - 1]! < 0 && sample >= 0).length;
    const hertz = (crossings * 44100) / samples.length;
    expect(hertz).toBeGreaterThan(430);
    expect(hertz).toBeLessThan(450);
    expect(Math.max(...samples.map(Math.abs))).toBeGreaterThan(0.2);
  });

  it("hands over nothing from a machine whose program makes no sound", () => {
    // JMP to itself.
    machineRunning([0x4c, 0x00, 0xc0]);

    runOneFrame();
    runOneFrame();

    expect(sound()).toEqual([]);
  });
});

/*
 * A tape goes into the deck and the machine reads it there: which reader it
 * is, whether it can be read, and what the reader left out of it. Whoever put
 * the tape in was told none of that. A tape that could not be read was
 * reported to the page at large, and one read with a block missing was not
 * reported at all.
 */
describe("a tape put in a machine's deck", () => {
  const header = [...new TextEncoder().encode("ZXTape!"), 0x1a, 1, 20];
  const TONE = [0x12, 0x78, 0x08, 100, 0];
  const UNKNOWN_BLOCK = [0x4b, 1, 0, 0, 0, 9];
  /** A CSW recording that says it is packed with Z-RLE and holds no zlib stream. */
  const BROKEN_RECORDING = [0x18, 15, 0, 0, 0, 0, 0, 0x44, 0xac, 0x00, 0x02, 2, 0, 0, 0, 0x78, 0x9c, 1, 2, 3];
  const tape = (...blocks: number[][]) => Uint8Array.from([...header, ...blocks.flat()]).buffer;
  const answers = (requestId: number) => events.filter((event) => "requestId" in event && event.requestId === requestId);

  beforeEach(() => {
    send({ type: "loadMachine", configJson: trs80 });
    events = [];
  });

  it("answers whoever put it in with the deck's state, and with what its reader left out of it", () => {
    send({ type: "cassetteLoad", data: tape(TONE, UNKNOWN_BLOCK, TONE), filename: "game.tzx", requestId: 21 });

    expect(of("error")).toEqual([]);
    expect(answers(21)).toEqual([
      expect.objectContaining({
        type: "cassetteState",
        warnings: ["TZX block 4B is not one this reader plays, so the tape is played without it."],
      }),
    ]);
    expect((answers(21)[0] as { length: number }).length).toBeGreaterThan(0);
  });

  it("says nothing was left out of a tape that was read whole", () => {
    send({ type: "cassetteLoad", data: tape(TONE, TONE), filename: "game.tzx", requestId: 22 });

    expect(answers(22)).toEqual([expect.objectContaining({ type: "cassetteState", warnings: [] })]);
  });

  it("answers with the reader's reason when the tape cannot be read, and the tape that was in the deck stays", () => {
    send({ type: "cassetteLoad", data: tape(TONE, TONE), filename: "first.tzx", requestId: 23 });
    const { length } = answers(23)[0] as { length: number };

    send({ type: "cassetteLoad", data: tape(TONE, BROKEN_RECORDING), filename: "broken.tzx", requestId: 24 });

    expect(answers(24)).toEqual([
      {
        type: "error",
        message: 'Could not load "broken.tzx": TZX block 18 (CSW recording) is packed with Z-RLE that does not unpack, so this tape cannot be played.',
        requestId: 24,
      },
    ]);
    expect(of("cassetteState").at(-1)).toMatchObject({ length });
  });

  it("says what was left out with the load alone: the deck's later states do not repeat it", () => {
    send({ type: "cassetteLoad", data: tape(TONE, UNKNOWN_BLOCK), filename: "game.tzx", requestId: 25 });

    send({ type: "cassetteRewind", requestId: 26 });

    expect(answers(26)).toHaveLength(1);
    expect(answers(26)[0]).not.toHaveProperty("warnings");
  });

  it("tells whoever asks that a machine has no deck to put it in, and says nothing unasked", () => {
    send({ type: "loadMachine", configJson: kim1 });
    events = [];

    send({ type: "cassetteLoad", data: tape(TONE), filename: "game.tzx" });
    expect(events).toEqual([]);

    send({ type: "cassetteLoad", data: tape(TONE), filename: "game.tzx", requestId: 27 });
    expect(events).toEqual([{ type: "error", message: "This machine has no cassette interface.", requestId: 27 }]);
  });

  it("still tells the page at large when nobody asked: a tape that cannot be read is an error", () => {
    send({ type: "cassetteLoad", data: tape(BROKEN_RECORDING), filename: "broken.tzx" });

    expect(of("error")).toEqual([expect.objectContaining({ message: expect.stringContaining('Could not load "broken.tzx"') })]);
    expect(of("error")[0]).not.toHaveProperty("requestId", expect.anything());
  });
});
