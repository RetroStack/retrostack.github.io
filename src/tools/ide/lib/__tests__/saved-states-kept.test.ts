/**
 * Saved states outlast the visit.
 *
 * A state was the worker's alone, in memory: a reload emptied every slot, and
 * Load State listed nothing of the work that had been saved. The page keeps
 * each one in the browser as it is saved, and hands a machine's back to the
 * worker when the machine loads.
 *
 * The real worker runs in this thread, behind the real session. A reload is a
 * worker that has just started, with nothing in memory.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { waitFor } from "@testing-library/react";
import { connectInProcessEmulator, loadInProcessWorker, restartInProcessWorker } from "@/tools/ide/testing/in-process-emulator";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import * as persistence from "@/tools/ide/lib/persistence";
import { storedStates, storeState } from "@/tools/ide/lib/saved-state-store";
import { MAX_SAVED_STATES } from "@/tools/ide/lib/core/emulator/worker/saved-states";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

const MACHINES = path.join(process.cwd(), "src/tools/ide/lib/machines");
const trs80 = readFileSync(path.join(MACHINES, "trs80-model1.json"), "utf8");
const c64 = readFileSync(path.join(MACHINES, "c64.json"), "utf8");
const MACHINE = "trs80-model1";
/** The base of the Model I's main RAM. */
const RAM = 0x4000;

let session: EmulatorSession;
let disconnect: () => void;

beforeAll(loadInProcessWorker);

beforeEach(async () => {
  persistence.closeRomDb();
  indexedDB.deleteDatabase("retro-asm-ide");
  await new Promise((r) => setTimeout(r, 0));
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  useToastStore.setState({ toasts: [] });
  // A worker that has just started: what the tests before saved is not in it.
  await restartInProcessWorker();
  ({ session, disconnect } = connectInProcessEmulator());
  session.loadMachine(trs80);
});

afterEach(() => {
  disconnect();
  jest.restoreAllMocks();
});

const poke = (value: number) => session.send({ type: "writeMemory", address: RAM, data: [value] });
async function peek(): Promise<number> {
  const answer = await session.request({ type: "readMemory", address: RAM, length: 1 });
  if (answer.type !== "memoryData") throw new Error(`asked for memory, was answered ${answer.type}`);
  return new Uint8Array(answer.data)[0]!;
}
const save = (slotName: string) => session.send({ type: "saveState", slotName });
const slots = () => useEmulatorStore.getState().stateSlots?.slice().sort() ?? null;
const kept = async (machineId = MACHINE) => (await storedStates(machineId)).map((state) => state.slotName).sort();
const toasts = (type: string) => useToastStore.getState().toasts.filter((toast) => toast.type === type).map((toast) => toast.message);

/** The page gone and come back: a new session, on a worker with nothing in memory, over the same browser storage. */
async function reload(machine = trs80) {
  disconnect();
  await restartInProcessWorker();
  ({ session, disconnect } = connectInProcessEmulator());
  session.loadMachine(machine);
}

describe("a saved state", () => {
  it("is kept in the browser as it is saved", async () => {
    poke(0xaa);

    save("one");

    await waitFor(async () => expect(await kept()).toEqual(["one"]));
    const [stored] = await storedStates(MACHINE);
    expect(stored!.state.memory.find(([id]) => id === "main-ram")![1][0]).toBe(0xaa);
  });

  it("is there after a reload: Load lists it, and loads the machine as it was saved", async () => {
    poke(0xaa);
    save("one");
    poke(0x55);
    save("two");
    await waitFor(async () => expect(await kept()).toEqual(["one", "two"]));

    await reload();

    await waitFor(() => expect(slots()).toEqual(["one", "two"]));
    expect(await peek()).not.toBe(0xaa);
    session.send({ type: "loadState", slotName: "one" });
    expect(await peek()).toBe(0xaa);
    session.send({ type: "loadState", slotName: "two" });
    expect(await peek()).toBe(0x55);
    expect(toasts("error")).toEqual([]);
  });

  it("is its machine's: another machine is handed none of it, and its own comes back with it", async () => {
    save("one");
    await waitFor(async () => expect(await kept()).toEqual(["one"]));

    await reload(c64);
    await waitFor(() => expect(slots()).toEqual([]));

    session.loadMachine(trs80);
    await waitFor(() => expect(slots()).toEqual(["one"]));
  });

  it("is not handed to a machine that was loaded while the browser was being read", async () => {
    await storeState(MACHINE, "kept-before", { cpuState: {}, memory: [], totalCycles: 0, timestamp: 1 });
    await reload();

    // Before the Model I's states have been read back, the C64 is the machine.
    session.loadMachine(c64);
    await new Promise((r) => setTimeout(r, 20));

    expect(slots()).toEqual([]);
  });

  it("saved over is kept as it is now", async () => {
    poke(0x11);
    save("one");
    poke(0x22);
    save("one");
    await waitFor(async () => expect((await storedStates(MACHINE))[0]?.state.memory.find(([id]) => id === "main-ram")![1][0]).toBe(0x22));

    await reload();
    await waitFor(() => expect(slots()).toEqual(["one"]));
    session.send({ type: "loadState", slotName: "one" });

    expect(await peek()).toBe(0x22);
  });
});

describe("a saved state that is deleted", () => {
  it("is gone from the list and from the browser, and said once the worker has done it", async () => {
    save("keep");
    save("drop");
    await waitFor(async () => expect(await kept()).toEqual(["drop", "keep"]));
    await waitFor(() => expect(slots()).toEqual(["drop", "keep"]));

    session.send({ type: "deleteState", slotName: "drop" });

    expect(slots()).toEqual(["keep"]);
    expect(toasts("success")).toEqual(['Deleted the state "drop".']);
    await waitFor(async () => expect(await kept()).toEqual(["keep"]));
  });

  it("stays gone after a reload", async () => {
    save("keep");
    save("drop");
    await waitFor(async () => expect(await kept()).toEqual(["drop", "keep"]));
    session.send({ type: "deleteState", slotName: "drop" });
    await waitFor(async () => expect(await kept()).toEqual(["keep"]));

    await reload();

    await waitFor(() => expect(slots()).toEqual(["keep"]));
  });

  it("says there is none where the slot holds no state, and deletes nothing", async () => {
    save("keep");
    await waitFor(() => expect(slots()).toEqual(["keep"]));

    session.send({ type: "deleteState", slotName: "never-saved" });

    expect(toasts("error")).toEqual(['There is no saved state "never-saved".']);
    expect(toasts("success")).toEqual([]);
    expect(slots()).toEqual(["keep"]);
  });
});

describe("a state the worker lets go to make room", () => {
  it("is let go of in the browser too, and said", async () => {
    for (let index = 0; index <= MAX_SAVED_STATES; index++) save(`slot-${String(index).padStart(2, "0")}`);

    // The first saved is the oldest, and the one that went.
    await waitFor(async () => expect(await kept()).toHaveLength(MAX_SAVED_STATES));
    expect(await kept()).not.toContain("slot-00");
    await waitFor(() => expect(slots()).toHaveLength(MAX_SAVED_STATES));
    expect(slots()).not.toContain("slot-00");
    expect(toasts("info")).toEqual([`The oldest saved state, "slot-00", was let go to make room: ${MAX_SAVED_STATES} are kept.`]);
  });
});

describe("a browser that will not keep a state", () => {
  it("is said, once, and the state is still there for this visit", async () => {
    jest.spyOn(persistence, "saveStored").mockRejectedValue(new Error("the disk is full"));
    poke(0xaa);

    save("one");
    save("two");

    await waitFor(() => expect(toasts("error")).toEqual(["The state is saved for this visit, but could not be kept for the next: the disk is full"]));
    await waitFor(() => expect(slots()).toEqual(["one", "two"]));
    poke(0x00);
    session.send({ type: "loadState", slotName: "one" });
    expect(await peek()).toBe(0xaa);
  });

  it("lists what was saved this visit where the kept states cannot be read", async () => {
    jest.spyOn(persistence, "listRomKeys").mockRejectedValue(new Error("no database here"));
    jest.spyOn(console, "warn").mockImplementation(() => undefined);

    await reload();
    save("one");

    await waitFor(() => expect(slots()).toEqual(["one"]));
    expect(toasts("error")).toEqual([]);
  });
});
