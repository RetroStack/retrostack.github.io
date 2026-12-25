"use client";

import { createLogger } from "@/core/lib/log";
import { useEffect, useMemo, useState } from "react";
import { EmulatorSession } from "@/tools/ide/lib/emulator-session";

const log = createLogger("ide");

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
      log.error("the emulator worker failed:", err);
      session.crashed();
    };
    worker.onmessageerror = (e) => {
      log.error("a message from the emulator worker could not be read:", e);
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
