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
import { useEffect, useMemo, useState } from "react";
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

/**
 * A worker that has just started, as after a reload: what the one before held
 * in memory is gone with it. The worker's module, and everything it imports,
 * is loaded afresh; the page's side is what the test already holds.
 */
export async function restartInProcessWorker(): Promise<void> {
  if (!scope) throw new Error("loadInProcessWorker() first.");
  jest.resetModules();
  scope.onmessage = null;
  await import("@/tools/ide/lib/core/emulator/worker/emulator.worker");
}

/** A session talking to the in-process worker. Disconnect it after the test. */
export function connectInProcessEmulator(session = new EmulatorSession()): { session: EmulatorSession; disconnect(): void } {
  if (!scope?.onmessage) throw new Error("loadInProcessWorker() first.");
  deliver = (event) => session.handle(event);
  const worker = scope;
  const disconnect = session.connect((cmd) => worker.onmessage!({ data: cmd }));
  return {
    session,
    disconnect() {
      // The worker module outlives the test; stop its loop so it does not run on into the next.
      worker.onmessage!({ data: { type: "pause" } });
      disconnect();
      deliver = () => undefined;
    },
  };
}

/**
 * `useEmulatorWorker` against the in-process worker: what a page test mocks
 * the real hook with, so the page drives a machine that really runs.
 */
export function useInProcessEmulatorWorker() {
  const [session] = useState(() => new EmulatorSession());
  useEffect(() => connectInProcessEmulator(session).disconnect, [session]);
  return useMemo(
    () => ({
      loadMachine: session.loadMachine,
      loadProgram: session.loadProgram,
      loadSegments: session.loadSegments,
      loadRomBuffer: session.loadRomBuffer,
      start: session.start,
      step: session.step,
      stepOver: session.stepOver,
      stepOut: session.stepOut,
      loadDisk: session.loadDisk,
      sendSerialInput: session.sendSerialInput,
      send: session.send,
      request: session.request,
      refreshWatches: session.refreshWatches,
      screen: session.screen,
    }),
    [session],
  );
}
