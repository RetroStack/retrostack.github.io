/**
 * The real emulator worker, run in the test's own thread, behind the real
 * main-thread session.
 *
 * The worker module installs `self.onmessage` and answers through
 * `self.postMessage`, so `self` is stood in for before it is imported: what
 * it posts goes to the session, and what the session sends goes to it. Both
 * directions are synchronous here, where a browser would deliver them on
 * later tasks.
 *
 * Import this before anything that imports the worker module, and call
 * `connectInProcessEmulator` once per test.
 */
import type { WorkerCommand, WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { EmulatorSession } from "@/tools/ide/lib/emulator-session";

type WorkerScope = { postMessage(event: WorkerEvent): void; onmessage: null | ((e: { data: WorkerCommand }) => void) };

let scope: WorkerScope | null = null;
let deliver: (event: WorkerEvent) => void = () => undefined;

/** Load the worker module into this thread, once per test file. */
export async function loadInProcessWorker(): Promise<void> {
  if (scope) return;
  scope = { postMessage: (event) => deliver(event), onmessage: null };
  (globalThis as unknown as { self: WorkerScope }).self = scope;
  await import("@/tools/ide/lib/core/emulator/worker/emulator.worker");
}

/** A session talking to the in-process worker. Disconnect it after the test. */
export function connectInProcessEmulator(): { session: EmulatorSession; disconnect(): void } {
  if (!scope?.onmessage) throw new Error("loadInProcessWorker() first.");
  const session = new EmulatorSession();
  deliver = (event) => session.handle(event);
  const worker = scope;
  const disconnect = session.connect((cmd) => worker.onmessage!({ data: cmd }));
  return {
    session,
    disconnect() {
      disconnect();
      deliver = () => undefined;
    },
  };
}
