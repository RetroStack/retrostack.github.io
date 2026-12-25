/**
 * What the page says of an emulator that failed.
 *
 * A failed savestate read "Savestate: Save failed: Error: …": the context
 * named twice and an exception's class after it. A worker that crashed gave
 * the exception's own text, and one that sent something unexpected gave an
 * event name. Each says what happened and what to do; the detail is the
 * console's.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/testing/in-process-emulator";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import type { WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { useToastStore } from "@/tools/ide/store/toast-store";

let session: EmulatorSession;
let disconnect: () => void;
let logged: jest.SpyInstance;

beforeAll(loadInProcessWorker);

beforeEach(() => {
  logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
  ({ session, disconnect } = connectInProcessEmulator());
  useToastStore.setState({ toasts: [] });
});

afterEach(() => {
  disconnect();
  jest.restoreAllMocks();
});

const toasts = () => useToastStore.getState().toasts.map((toast) => `${toast.type}: ${toast.message}`);

describe("a savestate that failed", () => {
  it("is said in the worker's words, with nothing put before them", () => {
    session.handle({ type: "stateError", message: 'There is no saved state "a".' });

    expect(toasts()).toEqual(['error: There is no saved state "a".']);
  });

  it("names no exception class when the save itself threw", () => {
    session.loadMachine(readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines/trs80-model1.json"), "utf8"));
    useToastStore.setState({ toasts: [] });
    // The save reads the clock for its timestamp: a clock that throws is a save that fails.
    const clock = jest.spyOn(Date, "now").mockImplementation(() => {
      throw new Error("the clock stopped");
    });
    try {
      session.send({ type: "saveState", slotName: "a" });
    } finally {
      clock.mockRestore();
    }

    expect(toasts()).toEqual(["error: The state was not saved: the clock stopped"]);
  });
});

describe("a worker that crashed", () => {
  it("says the emulator stopped and what to do, and leaves the exception's text out", () => {
    session.crashed();

    expect(toasts()).toEqual(["error: The emulator hit an internal error and stopped. Reset the machine, or reload the page if that does not bring it back."]);
  });
});

describe("a message from the worker that cannot be used", () => {
  it("says what to do when it cannot be read", () => {
    session.unreadable();

    expect(toasts()).toEqual(["error: The emulator sent a message that could not be read. Reload the page if it stops responding."]);
  });

  it("keeps an event's name for the console when the page does not know the event", () => {
    session.handle({ type: "somethingNew" } as unknown as WorkerEvent);

    expect(toasts()).toEqual(["error: The emulator sent a message this page does not know. Reload the page to bring the two back in step."]);
    expect(logged).toHaveBeenCalledWith("[ide] the emulator sent an event this page does not know:", "somethingNew");
  });
});
