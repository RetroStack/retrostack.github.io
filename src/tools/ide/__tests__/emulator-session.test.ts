/**
 * The main-thread session, against the real worker in this thread: what it
 * does with the worker's events, and the reads it asks.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

const altair = readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines/altair8800.json"), "utf8");

let session: EmulatorSession;
let disconnect: () => void;

beforeAll(loadInProcessWorker);

beforeEach(() => {
  ({ session, disconnect } = connectInProcessEmulator());
  session.loadMachine(altair);
});

afterEach(() => disconnect());

describe("EmulatorSession", () => {
  it("records which machine the worker loaded", () => {
    expect(useEmulatorStore.getState()).toMatchObject({ loadedMachineId: "altair8800", runState: "stopped", missingRoms: [] });
  });

  it("answers a read to its asker, leaving the Memory panel's view alone", async () => {
    session.send({ type: "debugWriteMemory", address: 0x100, data: [0x12, 0x34] });
    useDebuggerStore.getState().setMemoryData(new Uint8Array([9]));
    const answer = await session.request({ type: "readMemory", address: 0x100, length: 2 });
    expect(answer.type === "memoryData" && [...new Uint8Array(answer.data)]).toEqual([0x12, 0x34]);
    expect([...useDebuggerStore.getState().memoryData!]).toEqual([9]);
  });

  it("routes a step's pause into the stores, with the registers and the frame", () => {
    session.loadProgram(new Uint8Array([0x3e, 0x42, 0x76]), 0); // MVI A,42H; HLT
    session.step();
    const emulator = useEmulatorStore.getState();
    expect(emulator.runState).toBe("paused");
    expect(emulator.cpuState).toMatchObject({ a: 0x42, pc: 2 });
  });

  it("shows where a run stopped, even when the frame before the pause was throttled", () => {
    session.loadProgram(new Uint8Array([0x00, 0x00, 0x76]), 0); // NOP; NOP; HLT
    session.send({ type: "setBreakpoints", breakpoints: [{ address: 2 }] });
    session.step(); // a fresh register update, so the run's frames fall inside the throttle
    session.handle({ type: "running" });
    session.handle({ type: "frame", cpuState: { pc: 2, a: 7 }, displayBuffer: new ArrayBuffer(0), totalCycles: 8 });
    session.handle({ type: "paused", reason: "breakpoint", address: 2 });
    expect(useEmulatorStore.getState()).toMatchObject({ runState: "paused", pc: 2, cpuState: { pc: 2, a: 7 } });
  });

  it("also reports an applied request's answer as the UI does", async () => {
    const answer = await session.request({ type: "saveState", slotName: "one" }, { apply: true });
    expect(answer).toMatchObject({ type: "stateSaved", slotName: "one" });
    expect(useEditorStore.getState().basicLog).toContain("State saved: one");
  });

  it("says so when a save went over a slot that held a state, and not for a new slot", async () => {
    // Writing over a slot is always asked about first, by the menu and by an
    // agent's call alike, so this is the word that follows a confirmation.
    const toasts = () => useToastStore.getState().toasts.map((t) => t.message);
    useEmulatorStore.setState({ stateSlots: [] });

    await session.request({ type: "saveState", slotName: "one" }, { apply: true });
    expect(toasts()).toEqual([]);

    await session.request({ type: "saveState", slotName: "one" }, { apply: true });
    expect(toasts()).toEqual(['Replaced the state "one".']);
  });

  it("fails reads still waiting when it disconnects", async () => {
    const { session: idle, disconnect: stop } = connectInProcessEmulator();
    stop();
    await expect(idle.request({ type: "listStates" })).rejects.toThrow("The emulator is not running.");
  });
});
