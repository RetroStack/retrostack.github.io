/**
 * One emulator session on the main thread: what the IDE does with the
 * worker's events, the commands it sends, and the reads it asks.
 *
 * The worker hook wraps it around a real Worker. Tests run it against the
 * worker module in the same thread, so they exercise the same routing.
 *
 * @module tools/ide/lib/emulator-session
 */

import { createLogger } from "@/core/lib/log";
import { errorMessage } from "@/core/lib/errors";
import type { WorkerCommand, WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import type { ProgramSegment } from "@/tools/ide/lib/types/assembler";
import { WorkerRequests, type WorkerRequest } from "@/tools/ide/lib/worker-requests";
import { useJoystickStore } from "@/tools/ide/store/joystick-store";
import { useWaferStore } from "@/tools/ide/store/wafer-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useLayoutStore } from "@/tools/ide/store/layout-store";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import { useTerminalStore } from "@/tools/ide/store/terminal-store";
import { routePeripheralOutput } from "@/tools/ide/lib/peripheral-output";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { replayPeripherals } from "@/tools/ide/lib/peripherals";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { forgetState, storedStates, storeState } from "@/tools/ide/lib/saved-state-store";
import { MAX_SAVED_STATES } from "@/tools/ide/lib/core/emulator/worker/saved-states";

const log = createLogger("ide");

export class EmulatorSession {
  private post: ((cmd: WorkerCommand) => void) | null = null;
  /** Reads awaiting their answer. */
  private readonly requests = new WorkerRequests();
  /** The last frame's display, kept even while no panel shows it, for reading the screen. */
  private lastScreen: Uint8Array | null = null;
  private lastFrame: { time: number; cycles: number } | null = null;
  private clockSamples: number[] = [];
  private lastCpuUpdate = 0;
  /** The registers of a frame the throttle held back, in case it is the last before a pause. */
  private heldCpuState: Record<string, unknown> | null = null;

  /**
   * Start talking to a worker through `post`: send the debug preferences and
   * follow the stores that drive it. Returns the disconnect, which also fails
   * every read still waiting.
   */
  connect(post: (cmd: WorkerCommand) => void): () => void {
    this.post = post;

    // Wire trackPC → worker liveDebugInfo. Send initial trackPC state
    post({ type: "setLiveDebugInfo", enabled: useDebuggerStore.getState().trackPC });
    let prevTrackPC = useDebuggerStore.getState().trackPC;
    const unsubTrackPC = useDebuggerStore.subscribe((state) => {
      if (state.trackPC !== prevTrackPC) {
        prevTrackPC = state.trackPC;
        post({ type: "setLiveDebugInfo", enabled: state.trackPC });
      }
    });

    // Wire executionLogEnabled → worker
    let prevExecLogEnabled = useDebuggerStore.getState().executionLogEnabled;
    const unsubExecLog = useDebuggerStore.subscribe((state) => {
      if (state.executionLogEnabled !== prevExecLogEnabled) {
        prevExecLogEnabled = state.executionLogEnabled;
        post({ type: "setExecutionLog", enabled: state.executionLogEnabled });
      }
    });

    // Poll debug info every second while paused (memory may change via DMA, etc.)
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let prevRunState: string | undefined;
    const unsub = useEmulatorStore.subscribe((state) => {
      if (state.runState === prevRunState) return;
      prevRunState = state.runState;
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      if (state.runState === "paused") {
        pollTimer = setInterval(() => {
          post({ type: "refreshDebugInfo" });
          const dbg = useDebuggerStore.getState();
          post({
            type: "readMemory",
            address: dbg.memoryViewAddress,
            length: dbg.memoryViewSize,
            space: dbg.activeAddressSpace,
          });
        }, 1000);
      }
    });

    // A watch added to a paused machine is asked for at once. The values were
    // asked for when the machine paused and at no other time, so a watch
    // added at a breakpoint showed a dash until the next step, which changes
    // the state it was added to look at.
    let prevWatchCount = useDebuggerStore.getState().watchExpressions.length;
    const unsubWatches = useDebuggerStore.subscribe((state) => {
      const count = state.watchExpressions.length;
      const added = count > prevWatchCount;
      prevWatchCount = count;
      // It fails only when the emulator stops before answering, which is reported where it stops.
      if (added) this.refreshWatches().catch(() => undefined);
    });

    // Wire terminal store's sendInput to our sendSerialInput
    useTerminalStore.getState().setSendInput((byte: number) => this.sendSerialInput(byte));

    return () => {
      if (pollTimer) clearInterval(pollTimer);
      unsub();
      unsubTrackPC();
      unsubExecLog();
      unsubWatches();
      useTerminalStore.getState().setSendInput(null);
      this.requests.rejectAll("The emulator stopped before it answered.");
      this.post = null;
    };
  }

  /**
   * Ask for the BASIC variables, while the program in the editor is BASIC: the
   * Variables panel shows them at every pause, and nothing ever asked.
   */
  private readBasicVariables(): void {
    const { editorMode, basicDialect } = useEditorStore.getState();
    if (editorMode === "basic" && basicDialect) this.post?.({ type: "readBasicVariables", dialect: basicDialect });
  }

  /** What the worker said, applied to the stores; an answer to a read goes to its asker alone. */
  handle(msg: WorkerEvent): void {
    // An answer to a request goes to the asker alone: the panels keep what they show.
    if (this.requests.answer(msg)) return;
    const emuStore = useEmulatorStore.getState();
    const dbgStore = useDebuggerStore.getState();
    switch (msg.type) {
      case "ready":
        break;
      case "frame": {
        // Batch store updates: combine cpuState, totalCycles, displayBuffer into one set()
        const updates: Record<string, unknown> = { totalCycles: msg.totalCycles };

        // Throttle cpuState updates to ~200ms while running
        const now = performance.now();
        const isRunning = emuStore.runState === "running";
        if (!isRunning || now - this.lastCpuUpdate > 200) {
          updates.cpuState = msg.cpuState;
          if (typeof msg.cpuState.pc === "number") {
            updates.pc = msg.cpuState.pc;
          }
          this.lastCpuUpdate = now;
          this.heldCpuState = null;
        } else {
          this.heldCpuState = msg.cpuState;
        }

        // Only update displayBuffer when the emulator panel is visible
        // Fallback: if getVisiblePanelIds() returns empty (corrupted layout), always update
        if (msg.displayBuffer.byteLength > 0) {
          this.lastScreen = new Uint8Array(msg.displayBuffer);
          const visible = useLayoutStore.getState().getVisiblePanelIds();
          if (visible.length === 0 || visible.includes("emulator-display")) {
            updates.displayBuffer = this.lastScreen;
          }
        }

        emuStore.batchUpdate(updates);

        // Compute effective clock speed from cycle delta / time delta, smoothed
        const last = this.lastFrame;
        if (last) {
          const dtMs = now - last.time;
          const dCycles = msg.totalCycles - last.cycles;
          if (dtMs > 250) {
            const hz = Math.round((dCycles / dtMs) * 1000);
            const samples = this.clockSamples;
            samples.push(hz);
            if (samples.length > 8) samples.shift();
            const avg = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
            emuStore.setEffectiveClockHz(avg);
            this.lastFrame = { time: now, cycles: msg.totalCycles };
          }
        } else {
          this.lastFrame = { time: now, cycles: msg.totalCycles };
        }
        break;
      }
      case "paused":
        this.lastFrame = null;
        this.clockSamples = [];
        // The worker sends its last frame just before pausing, while this side still
        // counts as running; a throttled one is where the machine stopped.
        if (this.heldCpuState) {
          emuStore.batchUpdate({ cpuState: this.heldCpuState });
          this.heldCpuState = null;
        }
        emuStore.setRunState("paused");
        // Worker already sends frame + debug info (disassembly, stack) on pause/step.
        // Also request memory for the memory panel.
        this.post?.({
          type: "readMemory",
          address: dbgStore.memoryViewAddress,
          length: dbgStore.memoryViewSize,
          space: dbgStore.activeAddressSpace,
        });
        // Request watch expression updates
        {
          const watches = dbgStore.watchExpressions;
          if (watches.length > 0) {
            this.post?.({
              type: "evalWatchExpressions",
              expressions: watches.map((w) => ({ id: w.id, expr: w.expr })),
            });
          }
        }
        this.readBasicVariables();
        break;
      case "running":
        emuStore.setRunState("running");
        break;
      case "stopped":
        this.lastFrame = null;
        this.clockSamples = [];
        emuStore.setEffectiveClockHz(0);
        emuStore.setRunState("stopped");
        break;
      case "error":
        log.error("the emulator reported an error:", msg.message);
        useToastStore.getState().addToast(msg.message, "error");
        // A fatal error means the emulation loop is gone; keep the UI's run state honest.
        if (msg.fatal) emuStore.setRunState("stopped");
        break;
      case "mediaInterfaces":
        emuStore.setHasCassette(msg.cassette);
        emuStore.setHasDisk(msg.disk);
        break;
      case "machineLoaded": {
        this.lastScreen = null;
        emuStore.setLoadedMachineId(msg.machineId);
        // Each machine has its own slots; the new one's are not known until listed.
        emuStore.setStateSlots(null);
        emuStore.setMissingRoms(msg.missingRoms);
        emuStore.setRunState("stopped");
        // Everything on screen was read out of the machine that has just been
        // replaced, and none of it is true any more. Without this, switching
        // Apple I to Altair 8800 left CPU State showing the 6502's registers
        // relabelled as 8080 ones, and the Disassembly panel showing WozMon
        // decoded with the 6502 table under an 8080 machine.
        emuStore.clearMachineState();
        dbgStore.clearMachineState();
        // The deck, the drives and the terminal are the machine's too, and a
        // machine without one of them never says anything about it: after
        // TRS-80 to KIM-1 the deck still said Playing and the drives stayed
        // loaded, with Eject enabled.
        useCassetteStore.getState().reset();
        // The new machine's joystick, if it has one, starts with nothing held.
        useJoystickStore.getState().release();
        // And its Stringy Floppy, if it has one, is empty.
        useWaferStore.getState().reset();
        useDiskStore.getState().reset();
        useTerminalStore.getState().resetTerminal();
        this.lastFrame = null;
        this.clockSamples = [];
        // Re-add the peripherals the user enabled for this machine. The worker rebuilds
        // its component list from the machine config, which knows nothing about them, so
        // without this a machine switch — or a reload — silently dropped every one while
        // the ConfigPanel went on showing them as enabled.
        replayPeripherals(
          (cmd) => this.post?.(cmd),
          useEditorStore.getState().machineId,
        );
        // And its saved states from earlier visits: the worker holds only this visit's.
        this.restoreKeptStates(msg.machineId);
        break;
      }
      case "stateList":
        // The machine's slots, as the worker has them once it has taken back what was kept.
        emuStore.setStateSlots(msg.slots);
        break;
      case "memoryData":
        // Only update store if the response matches the currently active space
        if (msg.space === dbgStore.activeAddressSpace) {
          dbgStore.setMemoryData(new Uint8Array(msg.data));
        }
        break;
      case "addressSpaces":
        dbgStore.setAddressSpaces(msg.spaces);
        break;
      case "disassembly":
        dbgStore.setDisassembly(msg.lines);
        break;
      case "stackData":
        dbgStore.setStackData(msg.entries);
        break;
      case "memoryMap":
        dbgStore.setMemoryRegions(msg.regions);
        break;
      case "executionLog":
        dbgStore.appendExecutionLog(msg.entries);
        break;
      case "throttleChanged":
        // Reset clock speed averaging so display settles immediately
        this.lastFrame = null;
        this.clockSamples = [];
        break;
      case "cassetteState": {
        // One set() rather than two — this arrives per frame, and each set is a
        // separate notification pass over every subscriber.
        useCassetteStore.getState().setTransport(msg.mode, msg.position, msg.length, msg.clockHz);
        break;
      }
      case "cassetteData": {
        useCassetteStore.getState().setRecordedData(new Uint8Array(msg.data));
        break;
      }
      case "diskState": {
        useDiskStore.getState().setDrives(msg.drives);
        break;
      }
      case "serialOutput": {
        useTerminalStore.getState().appendOutput(msg.bytes);
        break;
      }
      case "peripheralOutput": {
        routePeripheralOutput(msg.output);
        break;
      }
      case "stateSaved": {
        // Writing over a slot is asked about first, by the menu and by an
        // agent's call, so this is the word that follows the confirmation -
        // said once the worker has done it, not when it was asked to.
        if (emuStore.stateSlots?.includes(msg.slotName)) {
          useToastStore.getState().addToast(`Replaced the state "${msg.slotName}".`, "success");
        }
        emuStore.addStateSlot(msg.slotName);
        useEditorStore.getState().appendBasicLog?.(`State saved: ${msg.slotName}`);
        this.keepState(msg);
        break;
      }
      case "stateLoaded": {
        useEditorStore.getState().appendBasicLog?.(`State loaded: ${msg.slotName}`);
        break;
      }
      case "stateDeleted": {
        // Asked about first, by the menu and by an agent's call: said once the worker has done it.
        emuStore.removeStateSlot(msg.slotName);
        useToastStore.getState().addToast(`Deleted the state "${msg.slotName}".`, "success");
        useEditorStore.getState().appendBasicLog?.(`State deleted: ${msg.slotName}`);
        // And it is not to come back with the next visit.
        const machineId = emuStore.loadedMachineId;
        if (machineId) forgetState(machineId, msg.slotName).catch((e: unknown) => log.warn("a deleted state could not be removed from the browser", e));
        break;
      }
      case "stateError": {
        log.error("a savestate failed:", msg.message);
        // The worker's sentence says what was not saved or loaded; nothing is put before it.
        useToastStore.getState().addToast(msg.message, "error");
        break;
      }
      case "searchResult": {
        if (msg.found) {
          useDebuggerStore.getState().setMemoryViewAddress(msg.address);
          this.post?.({
            type: "readMemory",
            address: msg.address,
            length: useDebuggerStore.getState().memoryViewSize,
            space: useDebuggerStore.getState().activeAddressSpace,
          });
        }
        break;
      }
      case "breakpointHits":
        dbgStore.setBreakpointHits(msg.hits);
        break;
      case "watchValues": {
        useDebuggerStore.getState().updateWatchValues(msg.values);
        break;
      }
      case "basicLinePaused": {
        useDebuggerStore.getState().setCurrentBasicLine(msg.basicLineNumber);
        useEmulatorStore.getState().setRunState("paused");
        useEditorStore.getState().appendBasicLog(`Line ${msg.basicLineNumber}`);
        // A step to the next line comes with no "paused" of its own.
        this.readBasicVariables();
        break;
      }
      case "basicVariables": {
        useDebuggerStore.getState().setBasicVariables(msg.variables);
        break;
      }

      // Events with no consumer yet. They are listed rather than left to fall through,
      // because the exhaustiveness check below is the whole point: an event added to the
      // protocol from now on is a compile error here, not a message silently dropped.
      case "availablePorts":
      case "portConnections":
        // The peripherals UI adds components and connects ports but never queries them
        // back, so nothing sends getAvailablePorts/getPortConnections either.
        break;
      case "stateList":
        // The savestate UI prompts for a slot name rather than offering a list.
        break;
      case "frontPanelState":
        // The lamps reach the panel with the frame; this answers whoever asked.
        break;
      case "diskData":
        // A drive's disk as a file: it goes to whoever asked for it, and to no panel.
        break;
      case "screenCaptured":
        // The paper gets the print as the printer's output; this answers whoever asked.
        break;
      case "waferState":
      case "waferData":
        // The Stringy Floppy's wafer: each answers whoever put it in, took it out or asked for it.
        break;

      default: {
        const unhandled: never = msg;
        const { type } = unhandled as { type: string };
        log.error("the emulator sent an event this page does not know:", type);
        // The event's name is the console's. What it means here: the page and the worker are not the same build.
        useToastStore.getState().addToast("The emulator sent a message this page does not know. Reload the page to bring the two back in step.", "error");
      }
    }
  }

  /** The worker crashed. Whoever reports it has logged the error; the exception's text is not the toast's. */
  crashed(): void {
    useEmulatorStore.getState().setRunState("stopped");
    useToastStore.getState().addToast("The emulator hit an internal error and stopped. Reset the machine, or reload the page if that does not bring it back.", "error");
  }

  /** The worker sent something that could not be deserialised. */
  unreadable(): void {
    useToastStore.getState().addToast("The emulator sent a message that could not be read. Reload the page if it stops responding.", "error");
  }

  /**
   * Hand the machine its saved states from earlier visits. The worker holds
   * the states of this visit in memory, and a reload emptied every slot.
   */
  private restoreKeptStates(machineId: string | null): void {
    if (!machineId) return;
    // The browser is read in its own time: by then another machine may be the one loaded.
    const stillLoaded = () => useEmulatorStore.getState().loadedMachineId === machineId;
    storedStates(machineId).then(
      // Sent where there are none, too: the answer is the machine's slots, which is how the page comes to know them.
      (states) => {
        if (stillLoaded()) this.post?.({ type: "restoreStates", states });
      },
      // They are not listed, and the ones saved this visit are: there is nothing here for the user to act on.
      (e: unknown) => {
        log.warn("the saved states of earlier visits could not be read", e);
        if (stillLoaded()) this.post?.({ type: "listStates" });
      },
    );
  }

  /** Keep a state the worker has saved for the next visit, and let go of the one it let go to make room. */
  private keepState(msg: Extract<WorkerEvent, { type: "stateSaved" }>): void {
    const machineId = useEmulatorStore.getState().loadedMachineId;
    if (!machineId) return;
    storeState(machineId, msg.slotName, msg.state).catch((e: unknown) => {
      log.error("a saved state could not be kept for the next visit", e);
      // One standing word, however many states are saved: it is the one cause.
      useToastStore.getState().addToast(`The state is saved for this visit, but could not be kept for the next: ${errorMessage(e)}`, "error", { key: "saved-state-not-kept" });
    });
    const { dropped } = msg;
    if (!dropped) return;
    forgetState(dropped.machineId, dropped.slotName).catch((e: unknown) => log.warn("a saved state that was let go could not be removed from the browser", e));
    if (dropped.machineId === machineId) useEmulatorStore.getState().removeStateSlot(dropped.slotName);
    useToastStore.getState().addToast(`The oldest saved state, "${dropped.slotName}", was let go to make room: ${MAX_SAVED_STATES} are kept.`, "info");
  }

  send = (cmd: WorkerCommand) => {
    this.post?.(cmd);
  };

  /**
   * Send a request and resolve with the worker's answer to it. A read's answer
   * goes to the asker alone; `apply` also routes it as an unrequested one, for
   * a command whose reply the UI reports, such as a saved state.
   */
  request = (cmd: WorkerRequest, options: { apply?: boolean } = {}): Promise<WorkerEvent> => {
    const post = this.post;
    if (!post) return Promise.reject(new Error("The emulator is not running."));
    const answer = this.requests.ask(post, cmd);
    if (!options.apply) return answer;
    return answer.then((event) => {
      this.handle({ ...event, requestId: undefined } as WorkerEvent);
      return event;
    });
  };

  /**
   * Ask a paused machine what the watches are worth now, and put the answer
   * in the Watch panel. A machine that is not paused is not asked: the pause
   * it comes to asks, and until then a value would be one it has left behind.
   */
  refreshWatches = async (): Promise<void> => {
    const watches = useDebuggerStore.getState().watchExpressions;
    if (watches.length === 0 || useEmulatorStore.getState().runState !== "paused") return;
    await this.request({ type: "evalWatchExpressions", expressions: watches.map((w) => ({ id: w.id, expr: w.expr })) }, { apply: true });
  };

  /** What the machine's display showed in the last frame, whether or not a panel shows it. */
  screen = () => this.lastScreen;

  loadMachine = (configJson: string) => {
    // The worker clears its own per-machine state on load; this is the main-thread half.
    // Breakpoints, watchpoints, disassembly and the memory view are all keyed by address,
    // and an address means something different on the machine being loaded — without this
    // the debugger UI shows the previous machine's data annotated onto the new one.
    useDebuggerStore.getState().resetForNewMachine();
    this.send({ type: "loadMachine", configJson });
  };

  loadProgram = (binary: Uint8Array, address: number, setPc = true) => {
    this.send({
      type: "loadProgram",
      binary: (binary.buffer as ArrayBuffer).slice(binary.byteOffset, binary.byteOffset + binary.byteLength),
      address,
      ...(setPc ? {} : { setPc: false }),
    });
  };

  /** Load a build: each segment at its address, in the order the source wrote them, to start at the first. */
  loadSegments = (segments: ProgramSegment[]) => {
    segments.forEach((segment, index) => this.loadProgram(segment.bytes, segment.address, index === 0));
  };

  start = () => {
    // No optimistic "running" here: the worker reports it once the loop is
    // actually going. Setting it from this side lost a race against the
    // `stopped` reply to a `reset` posted moments earlier — which is exactly
    // what Build & Run does — and left the UI claiming "Ready" throughout a run.
    this.send({ type: "start" });
  };

  step = () => {
    useEmulatorStore.getState().setRunState("stepping");
    this.send({ type: "step" });
  };

  stepOver = () => {
    useEmulatorStore.getState().setRunState("stepping");
    this.send({ type: "stepOver" });
  };

  stepOut = () => {
    useEmulatorStore.getState().setRunState("stepping");
    this.send({ type: "stepOut" });
  };

  loadRomBuffer = (componentId: string, data: Uint8Array) => {
    this.send({
      type: "loadRom",
      componentId,
      data: (data.buffer as ArrayBuffer).slice(data.byteOffset, data.byteOffset + data.byteLength),
    });
  };

  loadDisk = (drive: number, data: Uint8Array, format: string) => {
    const buf = (data.buffer as ArrayBuffer).slice(data.byteOffset, data.byteOffset + data.byteLength);
    this.send({ type: "diskLoad", drive, data: buf, format });
  };

  sendSerialInput = (byte: number, portKey?: string) => this.send({ type: "serialInput", byte, portKey });
}
