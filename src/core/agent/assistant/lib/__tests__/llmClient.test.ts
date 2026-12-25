import { LlmClient } from "@/core/agent/assistant/lib/llmClient";
import { LlmError } from "@/core/agent/assistant/lib/llmError";
import type { LlmCommand, LlmEvent } from "@/core/agent/assistant/lib/protocol";

jest.mock("@/core/agent/assistant/worker/llmWorkerFactory", () => ({ createLlmWorker: jest.fn() }));

/** A worker the test answers for. */
class FakeWorker {
  readonly posted: LlmCommand[] = [];
  onmessage: ((event: MessageEvent<LlmEvent>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  terminated = false;

  postMessage(command: LlmCommand) {
    this.posted.push(command);
  }
  terminate() {
    this.terminated = true;
  }
  emit(event: LlmEvent) {
    this.onmessage?.({ data: event } as MessageEvent<LlmEvent>);
  }
  crash(message: string, where: { filename?: string; lineno?: number } = {}) {
    this.onerror?.({ message, ...where, preventDefault: () => undefined } as ErrorEvent);
  }
}

function setup() {
  const workers: FakeWorker[] = [];
  const client = new LlmClient(() => {
    const worker = new FakeWorker();
    workers.push(worker);
    return worker as unknown as Worker;
  });
  return { client, workers, worker: () => workers.at(-1)! };
}

const completion = { text: "Hi", raw: "Hi", finish: "stop" as const, promptTokens: 10, completionTokens: 1 };

describe("LlmClient", () => {
  it("starts no worker until the first command", async () => {
    const { client, workers } = setup();
    expect(workers).toHaveLength(0);
    void client.cached(["Qwen3-0.6B-q4f16_1-MLC"]);
    expect(workers).toHaveLength(1);
    expect(workers[0].posted).toEqual([{ type: "cached", id: 1, modelIds: ["Qwen3-0.6B-q4f16_1-MLC"] }]);
  });

  it("reports a load's progress, then resolves with the model", async () => {
    const { client, worker } = setup();
    const onProgress = jest.fn();
    const loading = client.load("Qwen3-0.6B-q4f16_1-MLC", { onProgress });
    worker().emit({ type: "progress", id: 1, progress: 0.25, text: "Fetching param cache[1/4]" });
    worker().emit({ type: "done", id: 1, result: { modelId: "Qwen3-0.6B-q4f16_1-MLC" } });

    await expect(loading).resolves.toEqual({ modelId: "Qwen3-0.6B-q4f16_1-MLC" });
    expect(onProgress).toHaveBeenCalledWith(0.25, "Fetching param cache[1/4]");
  });

  it("passes streamed text on as it arrives, and keeps each command's events to it", async () => {
    const { client, worker } = setup();
    const first = jest.fn();
    const second = jest.fn();
    const one = client.complete({ messages: [], maxTokens: 8, stream: true }, { onDelta: first });
    const two = client.complete({ messages: [], maxTokens: 8, stream: true }, { onDelta: second });
    worker().emit({ type: "delta", id: 2, text: "B" });
    worker().emit({ type: "delta", id: 1, text: "A" });
    worker().emit({ type: "done", id: 1, result: completion });
    worker().emit({ type: "done", id: 2, result: completion });

    await Promise.all([one, two]);
    expect(first.mock.calls).toEqual([["A"]]);
    expect(second.mock.calls).toEqual([["B"]]);
  });

  it("rejects with the worker's error code", async () => {
    const { client, worker } = setup();
    const loading = client.load("Qwen3-0.6B-q4f16_1-MLC");
    worker().emit({ type: "error", id: 1, error: { code: "network", message: "Failed to fetch" } });

    await expect(loading).rejects.toEqual(new LlmError("network", "Failed to fetch"));
    await expect(loading).rejects.toMatchObject({ code: "network" });
  });

  it("asks the worker to stop a command when its signal aborts", async () => {
    const { client, worker } = setup();
    const controller = new AbortController();
    const running = client.complete({ messages: [], maxTokens: 8 }, { signal: controller.signal });
    controller.abort();
    expect(worker().posted.at(-1)).toEqual({ type: "abort", id: 1 });

    worker().emit({ type: "done", id: 1, result: { ...completion, finish: "abort" } });
    await expect(running).resolves.toMatchObject({ finish: "abort" });
  });

  it("sends nothing for a signal that has already aborted", async () => {
    const { client, workers } = setup();
    const controller = new AbortController();
    controller.abort();
    await expect(client.load("Qwen3-0.6B-q4f16_1-MLC", { signal: controller.signal })).rejects.toMatchObject({ code: "aborted" });
    expect(workers).toHaveLength(0);
  });

  it("fails every waiting command when the worker dies, and starts a new one for the next", async () => {
    const { client, workers, worker } = setup();
    const loading = client.load("Qwen3-0.6B-q4f16_1-MLC");
    const listing = client.cached([]);
    worker().crash("Failed to load worker script");

    await expect(loading).rejects.toMatchObject({ code: "failed", message: expect.stringContaining("Failed to load worker script") });
    await expect(listing).rejects.toMatchObject({ code: "failed" });
    expect(workers[0].terminated).toBe(true);

    void client.unload();
    expect(workers).toHaveLength(2);
  });

  /*
   * The client stops the browser's own report of a worker that dies
   * (preventDefault) and wrote nothing in its place, so a crashed assistant
   * left nothing in the console to say where.
   */
  it("logs where the worker died, since it stops the browser from saying so", async () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => {});
    const { client, worker } = setup();
    const loading = client.load("Qwen3-0.6B-q4f16_1-MLC");

    worker().crash("Uncaught RangeError: out of memory", { filename: "https://example.test/_next/static/llm.worker.js", lineno: 812 });

    await expect(loading).rejects.toMatchObject({ code: "failed" });
    expect(logged).toHaveBeenCalledWith(
      "[assistant] the model worker stopped:",
      "Uncaught RangeError: out of memory",
      "at https://example.test/_next/static/llm.worker.js:812",
    );
    logged.mockRestore();
  });

  // A reply that cannot be read answered nothing: whatever was waiting on the worker waited for good.
  it("fails what is waiting when a reply from the worker cannot be read, and starts a new worker for the next", async () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => {});
    const { client, workers, worker } = setup();
    const loading = client.load("Qwen3-0.6B-q4f16_1-MLC");
    const listing = client.cached([]);

    worker().onmessageerror?.({} as MessageEvent);

    await expect(loading).rejects.toMatchObject({ code: "failed", message: "The assistant's worker sent a reply that could not be read." });
    await expect(listing).rejects.toBeInstanceOf(LlmError);
    expect(workers[0].terminated).toBe(true);
    expect(logged).toHaveBeenCalledWith("[assistant] a reply from the model worker could not be read");
    void client.unload();
    expect(workers).toHaveLength(2);
    logged.mockRestore();
  });

  it("closes the worker and fails what is waiting when disposed", async () => {
    const { client, worker } = setup();
    const loading = client.load("Qwen3-0.6B-q4f16_1-MLC");
    client.dispose();

    await expect(loading).rejects.toMatchObject({ code: "aborted" });
    expect(worker().terminated).toBe(true);
  });
});
