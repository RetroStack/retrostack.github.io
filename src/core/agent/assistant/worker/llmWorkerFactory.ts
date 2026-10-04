/**
 * The only place the model worker is constructed.
 *
 * A separate module because ts-jest's CommonJS output cannot compile
 * `import.meta.url`. Tests mock this factory and talk to a fake worker, as
 * Chiptune's render worker does.
 *
 * @module core/agent/assistant/worker/llmWorkerFactory
 */

export function createLlmWorker(): Worker {
  return new Worker(new URL("./llm.worker.ts", import.meta.url), { type: "module" });
}
