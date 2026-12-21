"use client";

import { useEffect, useMemo, useState } from "react";
import { EmulatorSession } from "@/tools/ide/lib/emulator-session";

/**
 * The IDE's emulator: a worker running the machine, and the session that
 * routes what it says into the stores. Only wrappers that do more than post a
 * command are methods: a store update, a buffer transfer, argument shaping.
 * Everything else is `send({ type, ... })` at the call site, so the protocol
 * union is the API and there is no second list to keep in step with it.
 */
export function useEmulatorWorker() {
  const [session] = useState(() => new EmulatorSession());

  useEffect(() => {
    const worker = new Worker(
      new URL("./core/emulator/worker/emulator.worker.ts", import.meta.url),
      { type: "module" }
    );
    worker.onmessage = (e) => session.handle(e.data);
    worker.onerror = (err) => {
      console.error("Emulator worker error:", err);
      session.crashed(err.message);
    };
    worker.onmessageerror = (e) => {
      console.error("Emulator worker message error:", e);
      session.unreadable();
    };
    const disconnect = session.connect((cmd) => worker.postMessage(cmd));
    return () => {
      disconnect();
      worker.terminate();
    };
  }, [session]);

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
      loadCassette: session.loadCassette,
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
