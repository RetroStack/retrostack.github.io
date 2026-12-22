/**
 * The render worker.
 *
 * Deliberately thin: everything it does lives in `RenderSession`, which is
 * testable without a `Worker`. This file exists only to bind that class to the
 * worker's message port.
 */

import type { WorkerCommand } from "@/tools/chiptune/worker/protocol";
import { transferablesOf } from "@/tools/chiptune/worker/protocol";
import { RenderSession } from "@/tools/chiptune/worker/renderSession";

const session = new RenderSession();

self.onmessage = (event: MessageEvent<WorkerCommand>) => {
  for (const outgoing of session.handle(event.data)) {
    self.postMessage(outgoing, { transfer: transferablesOf(outgoing) });
  }
};

self.postMessage({ type: "ready" });
