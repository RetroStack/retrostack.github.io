import type { LlmCommand, LlmEvent } from "@/core/agent/assistant/lib/protocol";
import { describeError, LlmSession, reportError, type Engine, type EngineChunk, type EngineRequest } from "@/core/agent/assistant/worker/llmSession";

/** A whole answer, which the fake streams in one chunk as WebLLM streams a short one. */
interface Answer {
  choices: { message: { content: string | null }; finish_reason: string | null }[];
  usage?: { prompt_tokens: number; completion_tokens: number };
}

async function* streamOf({ choices: [choice], usage }: Answer): AsyncGenerator<EngineChunk> {
  yield { choices: [{ delta: { content: choice.message.content }, finish_reason: choice.finish_reason }] };
  if (usage) yield { choices: [], usage };
}

const OURS = "Qwen3-0.6B-q4f16_1-MLC";

/** A WebLLM engine that answers what the test tells it to. */
function fakeEngine() {
  let progress: ((report: { progress: number; text: string }) => void) | undefined;
  const requests: EngineRequest[] = [];
  const next: { reply: Answer | AsyncIterable<EngineChunk> } = {
    reply: { choices: [{ message: { content: '{"action":"reply"}' }, finish_reason: "stop" }], usage: { prompt_tokens: 120, completion_tokens: 6 } },
  };
  const engine = {
    reload: jest.fn(async () => {
      progress?.({ progress: 0.5, text: "Fetching param cache[1/2]" });
    }),
    unload: jest.fn(async () => undefined),
    interruptGenerate: jest.fn(),
    setInitProgressCallback: (callback: typeof progress) => {
      progress = callback;
    },
    chat: {
      completions: {
        create: jest.fn(async (request: EngineRequest): Promise<AsyncIterable<EngineChunk>> => {
          requests.push(request);
          return Symbol.asyncIterator in next.reply ? next.reply : streamOf(next.reply);
        }),
      },
    },
  };
  return { engine: engine satisfies Engine, requests, next };
}

function setup() {
  const { engine, requests, next } = fakeEngine();
  const cached = new Set([OURS]);
  const cache = { has: jest.fn(async (id: string) => cached.has(id)), remove: jest.fn(async (id: string) => void cached.delete(id)) };
  const events: LlmEvent[] = [];
  const session = new LlmSession({ engine, cache, allows: (id) => id.startsWith("Qwen3"), post: (event) => events.push(event) });
  const send = (command: LlmCommand) => session.handle(command);
  const answer = (id: number) => events.find((event) => event.id === id && (event.type === "done" || event.type === "error"));
  return { engine, requests, next, cache, cached, events, send, answer };
}

const complete = (id: number, extra: Partial<Extract<LlmCommand, { type: "complete" }>["request"]> = {}): LlmCommand => ({
  type: "complete",
  id,
  request: { messages: [{ role: "user", content: "Hello" }], maxTokens: 64, ...extra },
});

describe("LlmSession: loading", () => {
  it("reports progress under the load's id, then the model it loaded", async () => {
    const { send, events, engine } = setup();
    await send({ type: "load", id: 1, modelId: OURS });
    expect(engine.reload).toHaveBeenCalledWith(OURS);
    expect(events).toEqual([
      { type: "progress", id: 1, progress: 0.5, text: "Fetching param cache[1/2]" },
      { type: "done", id: 1, result: { modelId: OURS } },
    ]);
  });

  it("refuses a model that is not the assistant's before fetching anything", async () => {
    const { send, answer, engine } = setup();
    await send({ type: "load", id: 1, modelId: "Llama-3.1-8B-Instruct-q4f16_1-MLC" });
    expect(answer(1)).toMatchObject({ type: "error", error: { code: "unknown-model" } });
    expect(engine.reload).not.toHaveBeenCalled();
  });

  it("names a failed download, a bad hash and a missing GPU feature", async () => {
    const { send, answer, engine } = setup();
    const named = (name: string, message: string) => Object.assign(new Error(message), { name });
    engine.reload.mockRejectedValueOnce(new TypeError("Failed to execute 'add' on 'Cache': Request failed"));
    engine.reload.mockRejectedValueOnce(named("IntegrityError", "Integrity verification failed"));
    engine.reload.mockRejectedValueOnce(named("ShaderF16SupportError", "This model requires WebGPU extension shader-f16"));
    for (const id of [1, 2, 3]) await send({ type: "load", id, modelId: OURS });
    expect([1, 2, 3].map((id) => answer(id))).toMatchObject([
      { error: { code: "network" } },
      { error: { code: "integrity" } },
      { error: { code: "gpu-feature" } },
    ]);
  });

  it("will not complete after a failed load", async () => {
    const { send, answer, engine } = setup();
    engine.reload.mockRejectedValueOnce(new Error("Device was lost"));
    await send({ type: "load", id: 1, modelId: OURS });
    await send(complete(2));
    expect(answer(2)).toMatchObject({ type: "error", error: { code: "not-loaded" } });
  });
});

describe("LlmSession: completing", () => {
  it("asks WebLLM for an answer that matches the schema, without thinking aloud, and reports its length", async () => {
    const { send, answer, requests } = setup();
    await send({ type: "load", id: 1, modelId: OURS });
    const schema = { type: "object", properties: { action: { type: "string", enum: ["reply"] } }, required: ["action"] };
    await send(complete(2, { schema }));

    expect(requests[0]).toEqual({
      messages: [{ role: "user", content: "Hello" }],
      max_tokens: 64,
      temperature: 0,
      stream: true,
      stream_options: { include_usage: true },
      response_format: { type: "json_object", schema: JSON.stringify(schema) },
      extra_body: { enable_thinking: false },
    });
    expect(answer(2)).toEqual({
      type: "done",
      id: 2,
      result: { text: '{"action":"reply"}', raw: '{"action":"reply"}', finish: "stop", promptTokens: 120, completionTokens: 6 },
    });
  });

  it("constrains an answer to a grammar when the request gives one", async () => {
    const { send, requests } = setup();
    await send({ type: "load", id: 1, modelId: OURS });
    await send(complete(2, { grammar: "root ::= [A-Z] [^\\x00]*" }));
    expect(requests[0].response_format).toEqual({ type: "grammar", grammar: "root ::= [A-Z] [^\\x00]*" });
  });

  it("streams every answer from the engine, which clears a Stop left over from the last, and passes on only a reply's text", async () => {
    const { send, events, requests } = setup();
    await send({ type: "load", id: 1, modelId: OURS });
    await send(complete(2));
    // WebLLM's non-streaming path finds the interrupt flag a Stop left set and answers nothing, for good.
    expect(requests[0].stream).toBe(true);
    expect(events.filter((event) => event.id === 2).map((event) => event.type)).toEqual(["done"]);
  });

  it("streams a reply as it is written, and answers with the whole of it", async () => {
    const { send, events, next, requests } = setup();
    next.reply = (async function* () {
      yield { choices: [{ delta: { content: "Opened " }, finish_reason: null }] };
      yield { choices: [{ delta: { content: "the editor." }, finish_reason: "stop" }] };
      yield { choices: [], usage: { prompt_tokens: 300, completion_tokens: 4 } };
    })();
    await send({ type: "load", id: 1, modelId: OURS });
    await send(complete(2, { stream: true, temperature: 0.6 }));

    expect(requests[0]).toMatchObject({ stream: true, stream_options: { include_usage: true }, temperature: 0.6 });
    expect(events.filter((event) => event.id === 2)).toEqual([
      { type: "delta", id: 2, text: "Opened " },
      { type: "delta", id: 2, text: "the editor." },
      { type: "done", id: 2, result: { text: "Opened the editor.", raw: "Opened the editor.", finish: "stop", promptTokens: 300, completionTokens: 4 } },
    ]);
  });

  it("leaves out the empty thinking block WebLLM writes into the answer when thinking is off", async () => {
    const { send, answer, next, events } = setup();
    next.reply = { choices: [{ message: { content: '<think>\n\n</think>\n\n{"action":"reply"}' }, finish_reason: "stop" }] };
    await send({ type: "load", id: 1, modelId: OURS });
    await send(complete(2));
    // The answer read and shown loses the block; the one sent back to WebLLM keeps it, as WebLLM stored it.
    expect(answer(2)).toMatchObject({ result: { text: '{"action":"reply"}', raw: '<think>\n\n</think>\n\n{"action":"reply"}' } });

    next.reply = (async function* () {
      for (const text of ["<think>", "\n\n</", "think>\n", "\nOpened", " the editor."]) yield { choices: [{ delta: { content: text }, finish_reason: null }] };
    })();
    await send(complete(3, { stream: true }));
    expect(events.filter((event) => event.id === 3 && event.type === "delta").map((event) => (event as { text: string }).text)).toEqual(["Opened", " the editor."]);
    expect(answer(3)).toMatchObject({ result: { text: "Opened the editor." } });
  });

  it("says when an answer was cut off", async () => {
    const { send, answer, next } = setup();
    next.reply = { choices: [{ message: { content: '{"act' }, finish_reason: "length" }] };
    await send({ type: "load", id: 1, modelId: OURS });
    await send(complete(2));
    expect(answer(2)).toMatchObject({ type: "done", result: { text: '{"act', finish: "length" } });
  });
});

describe("LlmSession: one command at a time, and stopping", () => {
  it("makes a completion wait for the load before it", async () => {
    const { send, answer, engine } = setup();
    let finishLoad!: () => void;
    engine.reload.mockImplementationOnce(() => new Promise<void>((resolve) => (finishLoad = resolve)));
    const load = send({ type: "load", id: 1, modelId: OURS });
    const done = send(complete(2));
    await Promise.resolve();
    expect(engine.chat.completions.create).not.toHaveBeenCalled();
    finishLoad();
    await Promise.all([load, done]);
    expect(answer(2)).toMatchObject({ type: "done" });
  });

  it("stops a running completion at the next token", async () => {
    const { send, answer, engine } = setup();
    await send({ type: "load", id: 1, modelId: OURS });
    let finishReply!: (reply: AsyncIterable<EngineChunk>) => void;
    engine.chat.completions.create.mockImplementationOnce(() => new Promise((resolve) => (finishReply = resolve)));
    const running = send(complete(2));
    await new Promise((resolve) => setTimeout(resolve, 0));
    await send({ type: "abort", id: 2 });
    expect(engine.interruptGenerate).toHaveBeenCalled();
    finishReply(streamOf({ choices: [{ message: { content: "Partly" }, finish_reason: "abort" }] }));
    await running;
    expect(answer(2)).toMatchObject({ type: "done", result: { text: "Partly", finish: "abort" } });
  });

  it("tears down a running load, which answers that it was stopped", async () => {
    const { send, answer, engine } = setup();
    let failLoad!: (error: Error) => void;
    engine.reload.mockImplementationOnce(() => new Promise<void>((_, reject) => (failLoad = reject)));
    const running = send({ type: "load", id: 1, modelId: OURS });
    await new Promise((resolve) => setTimeout(resolve, 0));
    await send({ type: "abort", id: 1 });
    expect(engine.unload).toHaveBeenCalled();
    failLoad(new Error("Engine.unload() is called."));
    await running;
    expect(answer(1)).toMatchObject({ type: "error", error: { code: "aborted" } });
  });

  /*
   * Stopping is asked of the engine without waiting for its answer, and the
   * engine can refuse: a completion already over, a load already torn down.
   * The refusal had nowhere to go, and surfaced as an unhandled rejection in
   * the worker.
   */
  it("hears out an engine that refuses to stop, for a completion and for a load", async () => {
    const heard: string[] = [];
    const refusal = (what: string) => {
      const promise = Promise.reject(new Error(`${what} refused`));
      const then = promise.then.bind(promise);
      promise.then = ((onFulfilled?: unknown, onRejected?: unknown) => {
        if (onRejected) heard.push(what);
        return then(onFulfilled as never, onRejected as never);
      }) as typeof promise.then;
      then(undefined, () => undefined);
      return promise;
    };

    const first = setup();
    await first.send({ type: "load", id: 1, modelId: OURS });
    first.engine.interruptGenerate.mockImplementationOnce(() => refusal("interrupt"));
    let finishReply!: (reply: AsyncIterable<EngineChunk>) => void;
    first.engine.chat.completions.create.mockImplementationOnce(() => new Promise((resolve) => (finishReply = resolve)));
    const completing = first.send(complete(2));
    await new Promise((resolve) => setTimeout(resolve, 0));
    await first.send({ type: "abort", id: 2 });
    finishReply(streamOf({ choices: [{ message: { content: "Partly" }, finish_reason: "abort" }] }));
    await completing;

    const second = setup();
    second.engine.unload.mockImplementationOnce(() => refusal("unload"));
    let failLoad!: (error: Error) => void;
    second.engine.reload.mockImplementationOnce(() => new Promise<void>((_, reject) => (failLoad = reject)));
    const loading = second.send({ type: "load", id: 1, modelId: OURS });
    await new Promise((resolve) => setTimeout(resolve, 0));
    await second.send({ type: "abort", id: 1 });
    failLoad(new Error("Engine.unload() is called."));
    await loading;

    expect(heard).toEqual(["interrupt", "unload"]);
  });

  it("drops a queued command without running it", async () => {
    const { send, answer, engine } = setup();
    let finishLoad!: () => void;
    engine.reload.mockImplementationOnce(() => new Promise<void>((resolve) => (finishLoad = resolve)));
    const load = send({ type: "load", id: 1, modelId: OURS });
    const queued = send(complete(2));
    await send({ type: "abort", id: 2 });
    finishLoad();
    await Promise.all([load, queued]);
    expect(answer(2)).toMatchObject({ type: "error", error: { code: "aborted" } });
    expect(engine.chat.completions.create).not.toHaveBeenCalled();
  });
});

describe("LlmSession: the cache", () => {
  it("lists which of the assistant's models are downloaded, and asks about no other", async () => {
    const { send, answer, cache } = setup();
    await send({ type: "cached", id: 1, modelIds: [OURS, "Qwen3-4B-q4f16_1-MLC", "Llama-3-8B"] });
    expect(answer(1)).toEqual({ type: "done", id: 1, result: { modelIds: [OURS] } });
    expect(cache.has).not.toHaveBeenCalledWith("Llama-3-8B");
  });

  it("unloads a model before deleting its files", async () => {
    const { send, answer, engine, cached } = setup();
    await send({ type: "load", id: 1, modelId: OURS });
    await send({ type: "delete", id: 2, modelId: OURS });
    expect(engine.unload).toHaveBeenCalled();
    expect(cached.has(OURS)).toBe(false);
    expect(answer(2)).toEqual({ type: "done", id: 2, result: null });
    await send(complete(3));
    expect(answer(3)).toMatchObject({ error: { code: "not-loaded" } });
  });

  it("deletes nothing that is not the assistant's", async () => {
    const { send, answer, cache } = setup();
    await send({ type: "delete", id: 1, modelId: "Llama-3-8B" });
    expect(answer(1)).toMatchObject({ error: { code: "unknown-model" } });
    expect(cache.remove).not.toHaveBeenCalled();
  });
});

/*
 * A failure the session has no name for (a bug in it, or in the engine) was
 * sent to the page as a message and nothing more. The worker is where its
 * stack is.
 */
describe("a failure the session cannot name", () => {
  it("is logged in the worker with the error itself, and not when it is one the protocol names", () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => {});
    const bug = new TypeError("x is not a function");

    expect(reportError(bug, "complete")).toEqual({ code: "failed", message: "x is not a function" });
    expect(logged).toHaveBeenCalledWith("[assistant] the model worker failed a complete command:", bug);

    logged.mockClear();
    expect(reportError(Object.assign(new Error("quota"), { name: "QuotaExceededError" }), "load").code).toBe("quota");
    expect(reportError(new TypeError("Load failed"), "load").code).toBe("network");
    expect(logged).not.toHaveBeenCalled();
    logged.mockRestore();
  });
});

describe("describeError", () => {
  it("tells a full disk and an offline download from other failures", () => {
    expect(describeError(Object.assign(new Error("quota"), { name: "QuotaExceededError" })).code).toBe("quota");
    expect(describeError(new TypeError("Load failed")).code).toBe("network");
    expect(describeError(new Error("Cannot fetch https://huggingface.co/x")).code).toBe("network");
    expect(describeError(new TypeError("x is not a function"))).toEqual({ code: "failed", message: "x is not a function" });
    expect(describeError("boom")).toEqual({ code: "failed", message: "boom" });
  });
});
