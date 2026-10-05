/**
 * Reads asked of the emulator worker under an id of their own, so the answer
 * goes back to whoever asked and not to the panels.
 *
 * @module tools/ide/lib/worker-requests
 */

import type { Requested, WorkerCommand, WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";

/** Commands that can be asked with a request id, and so answered to the asker alone. */
export type WorkerRequest = Extract<WorkerCommand, Requested>;

export class WorkerRequests {
  private readonly pending = new Map<number, { resolve(event: WorkerEvent): void; reject(error: Error): void }>();
  private next = 1;

  /** Post `cmd` with a fresh id and resolve with the event that answers it. */
  ask(post: (cmd: WorkerCommand) => void, cmd: WorkerRequest): Promise<WorkerEvent> {
    const requestId = this.next++;
    return new Promise<WorkerEvent>((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
      post({ ...cmd, requestId });
    });
  }

  /**
   * Hand an event to the request it answers. True when the event carried a
   * request id, which means no one else should act on it, even when its asker
   * is gone.
   */
  answer(event: WorkerEvent): boolean {
    const { requestId } = event as Requested;
    if (requestId === undefined) return false;
    this.pending.get(requestId)?.resolve(event);
    this.pending.delete(requestId);
    return true;
  }

  /** Fail every request still waiting, as when the worker is terminated. */
  rejectAll(reason: string): void {
    for (const { reject } of this.pending.values()) reject(new Error(reason));
    this.pending.clear();
  }
}
