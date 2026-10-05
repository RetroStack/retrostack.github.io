"use client";

import { useRef, useEffect, useCallback, useMemo } from "react";
import type { WorkerCommand, WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { WorkerRequests, type WorkerRequest } from "@/tools/ide/lib/worker-requests";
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

export function useEmulatorWorker() {
  const workerRef = useRef<Worker | null>(null);
  /** Reads awaiting their answer. */
  const requestsRef = useRef(new WorkerRequests());
  /** The last frame's display, kept even while no panel shows it, for reading the screen. */
  const screenRef = useRef<Uint8Array | null>(null);
  const lastFrameRef = useRef<{ time: number; cycles: number } | null>(null);
  const clockSamplesRef = useRef<number[]>([]);
  const lastCpuUpdateRef = useRef(0);

  useEffect(() => {
    const worker = new Worker(
      new URL("./core/emulator/worker/emulator.worker.ts", import.meta.url),
      { type: "module" }
    );
    workerRef.current = worker;

    worker.onmessage = (e: MessageEvent<WorkerEvent>) => {
      const msg = e.data;
      // An answer to a request goes to the asker alone: the panels keep what they show.
      if (requestsRef.current.answer(msg)) return;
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
          if (!isRunning || now - lastCpuUpdateRef.current > 200) {
            updates.cpuState = msg.cpuState;
            if (typeof msg.cpuState.pc === "number") {
              updates.pc = msg.cpuState.pc;
            }
            lastCpuUpdateRef.current = now;
          }

          // Only update displayBuffer when the emulator panel is visible
          // Fallback: if getVisiblePanelIds() returns empty (corrupted layout), always update
          if (msg.displayBuffer.byteLength > 0) {
            screenRef.current = new Uint8Array(msg.displayBuffer);
            const visible = useLayoutStore.getState().getVisiblePanelIds();
            if (visible.length === 0 || visible.includes("emulator-display")) {
              updates.displayBuffer = screenRef.current;
            }
          }

          emuStore.batchUpdate(updates);

          // Compute effective clock speed from cycle delta / time delta, smoothed
          const last = lastFrameRef.current;
          if (last) {
            const dtMs = now - last.time;
            const dCycles = msg.totalCycles - last.cycles;
            if (dtMs > 250) {
              const hz = Math.round((dCycles / dtMs) * 1000);
              const samples = clockSamplesRef.current;
              samples.push(hz);
              if (samples.length > 8) samples.shift();
              const avg = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
              emuStore.setEffectiveClockHz(avg);
              lastFrameRef.current = { time: now, cycles: msg.totalCycles };
            }
          } else {
            lastFrameRef.current = { time: now, cycles: msg.totalCycles };
          }
          break;
        }
        case "paused":
          lastFrameRef.current = null;
          clockSamplesRef.current = [];
          emuStore.setRunState("paused");
          // Worker already sends frame + debug info (disassembly, stack) on pause/step.
          // Also request memory for the memory panel.
          workerRef.current?.postMessage({
            type: "readMemory",
            address: dbgStore.memoryViewAddress,
            length: dbgStore.memoryViewSize,
            space: dbgStore.activeAddressSpace,
          });
          // Request watch expression updates
          {
            const watches = dbgStore.watchExpressions;
            if (watches.length > 0) {
              workerRef.current?.postMessage({
                type: "evalWatchExpressions",
                expressions: watches.map((w) => ({ id: w.id, expr: w.expr })),
              });
            }
          }
          break;
        case "running":
          emuStore.setRunState("running");
          break;
        case "stopped":
          lastFrameRef.current = null;
          clockSamplesRef.current = [];
          emuStore.setEffectiveClockHz(0);
          emuStore.setRunState("stopped");
          break;
        case "error":
          console.error("[Worker Error]", msg.message);
          useToastStore.getState().addToast(msg.message, "error");
          // A fatal error means the emulation loop is gone; keep the UI's run state honest.
          if (msg.fatal) emuStore.setRunState("stopped");
          break;
        case "machineLoaded": {
          screenRef.current = null;
          emuStore.setLoadedMachineId(msg.machineId);
          emuStore.setMissingRoms(msg.missingRoms);
          emuStore.setRunState("stopped");
          // Everything on screen was read out of the machine that has just been
          // replaced, and none of it is true any more. Without this, switching
          // Apple I to Altair 8800 left CPU State showing the 6502's registers
          // relabelled as 8080 ones, and the Disassembly panel showing WozMon
          // decoded with the 6502 table under an 8080 machine.
          emuStore.clearMachineState();
          dbgStore.clearMachineState();
          lastFrameRef.current = null;
          clockSamplesRef.current = [];
          // Re-add the peripherals the user enabled for this machine. The worker rebuilds
          // its component list from the machine config, which knows nothing about them, so
          // without this a machine switch — or a reload — silently dropped every one while
          // the ConfigPanel went on showing them as enabled.
          replayPeripherals(
            (cmd) => workerRef.current?.postMessage(cmd),
            useEditorStore.getState().machineId,
          );
          break;
        }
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
          lastFrameRef.current = null;
          clockSamplesRef.current = [];
          break;
        case "cassetteState": {
          // One set() rather than two — this arrives per frame, and each set is a
          // separate notification pass over every subscriber.
          useCassetteStore.getState().setTransport(msg.mode, msg.position, msg.length);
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
          useEditorStore.getState().appendBasicLog?.(`State saved: ${msg.slotName}`);
          break;
        }
        case "stateLoaded": {
          useEditorStore.getState().appendBasicLog?.(`State loaded: ${msg.slotName}`);
          break;
        }
        case "stateError": {
          console.error("[Savestate]", msg.message);
          useToastStore.getState().addToast(`Savestate: ${msg.message}`, "error");
          break;
        }
        case "searchResult": {
          if (msg.found) {
            useDebuggerStore.getState().setMemoryViewAddress(msg.address);
            workerRef.current?.postMessage({
              type: "readMemory",
              address: msg.address,
              length: useDebuggerStore.getState().memoryViewSize,
              space: useDebuggerStore.getState().activeAddressSpace,
            });
          }
          break;
        }
        case "watchValues": {
          useDebuggerStore.getState().updateWatchValues(msg.values);
          break;
        }
        case "basicLinePaused": {
          useDebuggerStore.getState().setCurrentBasicLine(msg.basicLineNumber);
          useEmulatorStore.getState().setRunState("paused");
          useEditorStore.getState().appendBasicLog(`Line ${msg.basicLineNumber}`);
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

        default: {
          const unhandled: never = msg;
          const { type } = unhandled as { type: string };
          console.error("[Worker] unhandled event", type);
          useToastStore.getState().addToast(`Emulator sent an unknown event: ${type}`, "error");
        }
      }
    };

    worker.onerror = (err) => {
      console.error("Emulator worker error:", err);
      useEmulatorStore.getState().setRunState("stopped");
      useToastStore
        .getState()
        .addToast(`Emulator stopped: ${err.message || "worker crashed"}`, "error");
    };

    worker.onmessageerror = (e) => {
      console.error("Emulator worker message error:", e);
      useToastStore.getState().addToast("Emulator sent an unreadable message.", "error");
    };

    // Wire trackPC → worker liveDebugInfo. Send initial trackPC state
    worker.postMessage({
      type: "setLiveDebugInfo",
      enabled: useDebuggerStore.getState().trackPC,
    });
    // Subscribe to trackPC changes
    let prevTrackPC = useDebuggerStore.getState().trackPC;
    const unsubTrackPC = useDebuggerStore.subscribe((state) => {
      if (state.trackPC !== prevTrackPC) {
        prevTrackPC = state.trackPC;
        worker.postMessage({ type: "setLiveDebugInfo", enabled: state.trackPC });
      }
    });

    // Wire executionLogEnabled → worker
    let prevExecLogEnabled = useDebuggerStore.getState().executionLogEnabled;
    const unsubExecLog = useDebuggerStore.subscribe((state) => {
      if (state.executionLogEnabled !== prevExecLogEnabled) {
        prevExecLogEnabled = state.executionLogEnabled;
        worker.postMessage({ type: "setExecutionLog", enabled: state.executionLogEnabled });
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
          worker.postMessage({ type: "refreshDebugInfo" });
          const dbg = useDebuggerStore.getState();
          worker.postMessage({
            type: "readMemory",
            address: dbg.memoryViewAddress,
            length: dbg.memoryViewSize,
            space: dbg.activeAddressSpace,
          });
        }, 1000);
      }
    });

    const requests = requestsRef.current;
    return () => {
      if (pollTimer) clearInterval(pollTimer);
      unsub();
      unsubTrackPC();
      unsubExecLog();
      worker.terminate();
      workerRef.current = null;
      requests.rejectAll("The emulator stopped before it answered.");
    };
  }, []);

  const send = useCallback((cmd: WorkerCommand) => {
    workerRef.current?.postMessage(cmd);
  }, []);

  /** What the machine's display showed in the last frame, whether or not a panel shows it. */
  const screen = useCallback(() => screenRef.current, []);

  /** Send a read and resolve with the worker's answer to it, which no panel sees. */
  const request = useCallback((cmd: WorkerRequest): Promise<WorkerEvent> => {
    const worker = workerRef.current;
    if (!worker) return Promise.reject(new Error("The emulator is not running."));
    return requestsRef.current.ask((message) => worker.postMessage(message), cmd);
  }, []);

  const loadMachine = useCallback(
    (configJson: string) => {
      // The worker clears its own per-machine state on load; this is the main-thread half.
      // Breakpoints, watchpoints, disassembly and the memory view are all keyed by address,
      // and an address means something different on the machine being loaded — without this
      // the debugger UI shows the previous machine's data annotated onto the new one.
      useDebuggerStore.getState().resetForNewMachine();
      send({ type: "loadMachine", configJson });
    },
    [send]
  );

  const loadProgram = useCallback(
    (binary: Uint8Array, address: number) => {
      send({
        type: "loadProgram",
        binary: (binary.buffer as ArrayBuffer).slice(binary.byteOffset, binary.byteOffset + binary.byteLength),
        address,
      });
    },
    [send]
  );

  const start = useCallback(() => {
    // No optimistic "running" here: the worker reports it once the loop is
    // actually going. Setting it from this side lost a race against the
    // `stopped` reply to a `reset` posted moments earlier — which is exactly
    // what Build & Run does — and left the UI claiming "Ready" throughout a run.
    send({ type: "start" });
  }, [send]);


  const step = useCallback(() => {
    useEmulatorStore.getState().setRunState("stepping");
    send({ type: "step" });
  }, [send]);

  const stepOver = useCallback(() => {
    useEmulatorStore.getState().setRunState("stepping");
    send({ type: "stepOver" });
  }, [send]);

  const stepOut = useCallback(() => {
    useEmulatorStore.getState().setRunState("stepping");
    send({ type: "stepOut" });
  }, [send]);




  const loadRomBuffer = useCallback(
    (componentId: string, data: Uint8Array) => {
      send({
        type: "loadRom",
        componentId,
        data: (data.buffer as ArrayBuffer).slice(data.byteOffset, data.byteOffset + data.byteLength),
      });
    },
    [send]
  );








  const loadCassette = useCallback(
    (data: Uint8Array, filename?: string) => {
      const buf = (data.buffer as ArrayBuffer).slice(data.byteOffset, data.byteOffset + data.byteLength);
      send({ type: "cassetteLoad", data: buf, filename });
    },
    [send]
  );




  const loadDisk = useCallback(
    (drive: number, data: Uint8Array, format: string) => {
      const buf = (data.buffer as ArrayBuffer).slice(data.byteOffset, data.byteOffset + data.byteLength);
      send({ type: "diskLoad", drive, data: buf, format });
    },
    [send]
  );


  const sendSerialInput = useCallback(
    (byte: number, portKey?: string) =>
      send({ type: "serialInput", byte, portKey }),
    [send]
  );




  // Wire terminal store's sendInput to our sendSerialInput
  useEffect(() => {
    useTerminalStore.getState().setSendInput((byte: number) => {
      sendSerialInput(byte);
    });
    return () => {
      useTerminalStore.getState().setSendInput(null);
    };
  }, [sendSerialInput]);

  // Only wrappers that do more than post a command live here: a store update, a buffer
  // transfer, argument shaping. Everything else is `send({ type, ... })` at the call site,
  // so the protocol union is the API and there is no second list to keep in step with it.
  return useMemo(() => ({
    loadMachine,
    loadProgram,
    loadRomBuffer,
    start,
    step,
    stepOver,
    stepOut,
    loadCassette,
    loadDisk,
    sendSerialInput,
    send,
    request,
    screen,
  }), [
    loadMachine, loadProgram, loadRomBuffer, start, step, stepOver, stepOut,
    loadCassette, loadDisk, sendSerialInput, send, request, screen,
  ]);
}
