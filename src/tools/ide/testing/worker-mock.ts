/**
 * Stub for `useEmulatorWorker`.
 *
 * The real hook constructs `new Worker(new URL(...), { type: "module" })`, which jsdom
 * cannot do — so any test that renders the emulator page must mock it. The stub records
 * every call in order, which is what lets tests assert on command *sequences* (e.g. that
 * a build-and-run resets before loading the program rather than after).
 *
 * Usage:
 *   jest.mock("@/tools/ide/lib/use-emulator-worker", () => workerMockModule());
 *   ...
 *   expect(workerCalls.map(c => c.name)).toEqual(["loadSegments", "start"]);
 *
 * Most commands reach the worker as `send({ type, ... })`; map those calls to
 * `args[0].type` when asserting on them (see emulator-orchestration's `commandsOf`).
 */

export interface WorkerCall {
  name: string;
  args: unknown[];
}

export const workerCalls: WorkerCall[] = [];

/** Mirrors what useEmulatorWorker returns; typecheck fails on a consumer the stub lacks. */
const METHODS = [
  "loadMachine", "loadProgram", "loadSegments", "loadRomBuffer",
  "start", "step", "stepOver", "stepOut",
  "loadCassette", "loadDisk", "sendSerialInput",
  "send",
] as const;

export function resetWorkerCalls(): void {
  workerCalls.length = 0;
}

/** A stable stub object — identity must not change between renders, since ~8 effects
 *  in page.tsx list `worker` in their dependency arrays. */
export const workerStub: Record<string, (...args: unknown[]) => void> =
  Object.fromEntries(
    METHODS.map((name) => [
      name,
      (...args: unknown[]) => {
        workerCalls.push({ name, args });
      },
    ]),
  );

// A read asked of the worker under an id. Recorded like the rest, and never
// answered: no test here reads the answer, and a page that asks must not fall
// over on a stub with no such method.
workerStub.request = (...args: unknown[]) => {
  workerCalls.push({ name: "request", args });
  return new Promise<never>(() => undefined);
};

export function workerMockModule() {
  return { useEmulatorWorker: () => workerStub };
}

/** Convenience for `jest.mock` factories that also need the layout shell stubbed out. */
export function noopComponentModule() {
  return { __esModule: true, default: () => null };
}
