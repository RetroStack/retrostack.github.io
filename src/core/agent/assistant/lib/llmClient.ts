/**
 * The page's side of the model worker.
 *
 * It starts the worker on the first command, not before, so nothing of the
 * assistant runs or downloads until someone uses it. Each command is a
 * promise. Progress and streamed text arrive through callbacks, and an abort
 * signal stops the command in the worker.
 *
 * @module core/agent/assistant/lib/llmClient
 */

import { createLogger } from "@/core/lib/log";
import { LlmError } from "@/core/agent/assistant/lib/llmError";
import type { Completion, CompletionRequest, LlmCommand, LlmEvent, LlmResults } from "@/core/agent/assistant/lib/protocol";
import { createLlmWorker } from "@/core/agent/assistant/worker/llmWorkerFactory";

const log = createLogger("assistant");

export interface SendOptions {
  signal?: AbortSignal;
  /** Download and load progress, 0 to 1, with WebLLM's description of the step. */
  onProgress?(progress: number, text: string): void;
  /** Streamed text, as it is generated. */
  onDelta?(text: string): void;
}

type CommandType = Exclude<LlmCommand["type"], "abort">;
type Payload<T extends CommandType> = Omit<Extract<LlmCommand, { type: T }>, "id">;

interface Pending extends Pick<SendOptions, "onProgress" | "onDelta"> {
  settle(outcome: { result: unknown } | { error: LlmError }): void;
}

export class LlmClient {
  private worker: Worker | null = null;
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();

  constructor(private readonly createWorker: () => Worker = createLlmWorker) {}

  load(modelId: string, options: SendOptions = {}): Promise<LlmResults["load"]> {
    return this.send({ type: "load", modelId }, options);
  }

  complete(request: CompletionRequest, options: SendOptions = {}): Promise<Completion> {
    return this.send({ type: "complete", request }, options);
  }

  unload(): Promise<null> {
    return this.send({ type: "unload" });
  }

  /** Which of these models are downloaded. */
  async cached(modelIds: string[]): Promise<string[]> {
    return (await this.send({ type: "cached", modelIds })).modelIds;
  }

  delete(modelId: string): Promise<null> {
    return this.send({ type: "delete", modelId });
  }

  /** Stop the worker and fail whatever it was doing. The next command starts a new one. */
  dispose(): void {
    this.stop(new LlmError("aborted", "The assistant was closed."));
  }

  private send<T extends CommandType>(payload: { type: T } & Payload<T>, { signal, onProgress, onDelta }: SendOptions = {}): Promise<LlmResults[T]> {
    if (signal?.aborted) return Promise.reject(new LlmError("aborted", "Stopped."));
    const worker = this.ensureWorker();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const abort = () => worker.postMessage({ type: "abort", id } satisfies LlmCommand);
      signal?.addEventListener("abort", abort, { once: true });
      this.pending.set(id, {
        onProgress,
        onDelta,
        settle: (outcome) => {
          signal?.removeEventListener("abort", abort);
          if ("error" in outcome) reject(outcome.error);
          else resolve(outcome.result as LlmResults[T]);
        },
      });
      worker.postMessage({ ...payload, id });
    });
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = this.createWorker();
    worker.onmessage = (event: MessageEvent<LlmEvent>) => this.receive(event.data);
    // The worker failed to start, or threw outside a command.
    worker.onerror = (event) => {
      // The browser's own report is stopped here, so where it happened is said here.
      event.preventDefault();
      log.error("the model worker stopped:", event.message || "it could not start", ...(event.filename ? [`at ${event.filename}:${event.lineno}`] : []));
      this.stop(new LlmError("failed", `The assistant's worker stopped: ${event.message || "it could not start"}.`));
    };
    // A reply that cannot be read answers nothing, and what waits on it would wait for good.
    // Stopping the worker unloads the model with it; the next command starts another.
    worker.onmessageerror = () => {
      log.error("a reply from the model worker could not be read");
      this.stop(new LlmError("failed", "The assistant's worker sent a reply that could not be read."));
    };
    this.worker = worker;
    return worker;
  }

  private receive(event: LlmEvent): void {
    const pending = this.pending.get(event.id);
    if (!pending) return;
    if (event.type === "progress") pending.onProgress?.(event.progress, event.text);
    else if (event.type === "delta") pending.onDelta?.(event.text);
    else {
      this.pending.delete(event.id);
      pending.settle(event.type === "done" ? { result: event.result } : { error: new LlmError(event.error.code, event.error.message) });
    }
  }

  private stop(error: LlmError): void {
    this.worker?.terminate();
    this.worker = null;
    const pending = [...this.pending.values()];
    this.pending.clear();
    for (const entry of pending) entry.settle({ error });
  }
}
