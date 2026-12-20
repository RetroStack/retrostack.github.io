/**
 * A command asked of the worker under an id is owed an answer, also when
 * there is nothing to answer with. The first cases here run before any
 * machine has been loaded into this file's worker, and must stay first.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { connectInProcessEmulator, loadInProcessWorker } from "@/tools/ide/__tests__/helpers/in-process-emulator";
import type { EmulatorSession } from "@/tools/ide/lib/emulator-session";
import type { WorkerRequest } from "@/tools/ide/lib/worker-requests";

const machine = (id: string) => readFileSync(path.join(process.cwd(), `src/tools/ide/lib/machines/${id}.json`), "utf8");

let session: EmulatorSession;
let disconnect: () => void;

beforeAll(loadInProcessWorker);

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  ({ session, disconnect } = connectInProcessEmulator());
});

afterEach(() => {
  disconnect();
  jest.restoreAllMocks();
});

describe("a read asked of the worker under an id", () => {
  // Every one of these was met with silence, and whoever asked waited two minutes for nothing.
  it.each([
    ["memory", { type: "readMemory", address: 0, length: 4 }],
    ["the stack", { type: "getStack", sp: 0xff00, count: 2 }],
    ["a disassembly", { type: "getDisassembly", address: 0, count: 4 }],
    ["a search", { type: "searchMemory", pattern: [0x00], startAddress: 0 }],
    ["watch values", { type: "evalWatchExpressions", expressions: [{ id: "a", expr: "A" }] }],
    ["BASIC variables", { type: "readBasicVariables", varStartAddress: 0, varEndAddress: 0 }],
    ["a front panel", { type: "frontPanel", action: "read" }],
  ] as [string, WorkerRequest][])("is answered with an error when it asks for %s and no machine is loaded", async (_what, command) => {
    const answer = await session.request(command);

    expect(answer).toMatchObject({ type: "error", message: expect.stringMatching(new RegExp(`^${command.type}: no machine is loaded`)) });
  });

  it("is answered with an error when the machine has no such thing: a front panel on an Apple I", async () => {
    session.loadMachine(machine("apple1"));

    expect(await session.request({ type: "frontPanel", action: "read" })).toMatchObject({ type: "error", message: expect.stringMatching(/^frontPanel: /) });
  });

  it("is answered as before when there is something to answer with", async () => {
    session.loadMachine(machine("apple1"));

    expect(await session.request({ type: "readMemory", address: 0, length: 2 })).toMatchObject({ type: "memoryData" });
  });
});
