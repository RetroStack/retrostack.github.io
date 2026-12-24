/**
 * Reads asked of the emulator worker under a request id: the answer goes to
 * the asker, and the panels never see it.
 */
import type { WorkerCommand, WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { WorkerRequests } from "@/tools/ide/lib/worker-requests";
import { expectAnswer } from "@/tools/ide/views/ideAgentState";

const memory = (requestId?: number): WorkerEvent => ({ type: "memoryData", address: 0x4000, data: new Uint8Array([1, 2]).buffer, space: "memory", requestId });

describe("WorkerRequests", () => {
  it("posts each read under a fresh id and resolves it with the event carrying that id", async () => {
    const requests = new WorkerRequests();
    const posted: WorkerCommand[] = [];
    const first = requests.ask((cmd) => posted.push(cmd), { type: "readMemory", address: 0x4000, length: 2 });
    const second = requests.ask((cmd) => posted.push(cmd), { type: "getStack", sp: 0x7f00, count: 4 });
    expect(posted).toEqual([
      { type: "readMemory", address: 0x4000, length: 2, requestId: 1 },
      { type: "getStack", sp: 0x7f00, count: 4, requestId: 2 },
    ]);
    expect(requests.answer({ type: "stackData", entries: [], requestId: 2 })).toBe(true);
    expect(requests.answer(memory(1))).toBe(true);
    await expect(second).resolves.toEqual({ type: "stackData", entries: [], requestId: 2 });
    await expect(first).resolves.toMatchObject({ type: "memoryData", requestId: 1 });
  });

  it("leaves an event without an id to the panels", () => {
    expect(new WorkerRequests().answer(memory())).toBe(false);
  });

  it("keeps an answer whose asker is gone from the panels too", () => {
    expect(new WorkerRequests().answer(memory(99))).toBe(true);
  });

  it("settles a read with the error the worker sent under its id", async () => {
    // An error went out without the id, so nothing matched it to the read: the
    // asker waited out its two minutes and reported a timeout.
    const requests = new WorkerRequests();
    const waiting = requests.ask(() => undefined, { type: "readMemory", address: 0, length: 1 });

    expect(requests.answer({ type: "error", message: "readMemory: no machine is loaded", requestId: 1 })).toBe(true);

    const answer = await waiting;
    expect(answer).toMatchObject({ type: "error", message: "readMemory: no machine is loaded" });
    expect(() => expectAnswer(answer, "memoryData")).toThrow("readMemory: no machine is loaded");
  });

  it("fails every waiting read when the worker goes away", async () => {
    const requests = new WorkerRequests();
    const waiting = requests.ask(() => undefined, { type: "listStates" });
    requests.rejectAll("The emulator stopped before it answered.");
    await expect(waiting).rejects.toThrow("The emulator stopped before it answered.");
  });
});
