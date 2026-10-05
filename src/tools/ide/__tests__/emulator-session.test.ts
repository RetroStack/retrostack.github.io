/**
 * The main-thread session, against the real worker in this thread: what it
 * does with the worker's events, and the reads it asks.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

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

  it("fails reads still waiting when it disconnects", async () => {
    const { session: idle, disconnect: stop } = connectInProcessEmulator();
    stop();
    await expect(idle.request({ type: "listStates" })).rejects.toThrow("The emulator is not running.");
  });
});
