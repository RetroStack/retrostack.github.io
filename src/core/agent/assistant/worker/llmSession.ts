/**
 * What the model worker does, without the worker.
 *
 * `llm.worker.ts` binds this to the worker's port and to WebLLM's engine;
 * tests drive it with a fake. It keeps the engine to one command at a time,
 * so a completion that arrives while a model loads waits for it. It refuses
 * any model that is not one of ours before anything is fetched.
 *
 * @module core/agent/assistant/worker/llmSession
 */

import { createLogger } from "@/core/lib/log";
import type {
  ChatMessage,
  Completion,
  CompletionRequest,
  LlmCommand,
  LlmErrorCode,
  LlmErrorInfo,
  LlmEvent,
  LlmResults,
} from "@/core/agent/assistant/lib/protocol";

const log = createLogger("assistant");

/** The OpenAI-style request WebLLM takes, as far as the session uses it. Always streamed: see `complete`. */
export interface EngineRequest {
  messages: ChatMessage[];
  max_tokens: number;
  temperature: number;
  stream: true;
  stream_options: { include_usage: boolean };
  response_format?: { type: "json_object"; schema: string } | { type: "grammar"; grammar: string };
  extra_body: { enable_thinking: boolean };
}

interface Usage {
  prompt_tokens: number;
  completion_tokens: number;
}

export interface EngineChunk {
  choices: { delta: { content?: string | null }; finish_reason: string | null }[];
  usage?: Usage;
}

/** WebLLM's `MLCEngine`, as far as the session uses it. */
export interface Engine {
  setInitProgressCallback(callback: (report: { progress: number; text: string }) => void): void;
  reload(modelId: string): Promise<void>;
  unload(): Promise<void>;
  interruptGenerate(): void | Promise<void>;
  chat: { completions: { create(request: EngineRequest): Promise<AsyncIterable<EngineChunk>> } };
}

/** The downloaded files, by model. */
export interface ModelCache {
  has(modelId: string): Promise<boolean>;
  remove(modelId: string): Promise<void>;
}

export interface LlmSessionOptions {
  engine: Engine;
  cache: ModelCache;
  /** Whether a model id is one of the assistant's. */
  allows(modelId: string): boolean;
  post(event: LlmEvent): void;
}

type QueuedCommand = Exclude<LlmCommand, { type: "abort" }>;

class SessionError extends Error {
  constructor(
    readonly code: LlmErrorCode,
    message: string,
  ) {
    super(message);
  }
}

const unknownModel = (modelId: string) => new SessionError("unknown-model", `${modelId} is not one of the assistant's models.`);

export class LlmSession {
  private queue: Promise<void> = Promise.resolve();
  private readonly queued = new Set<number>();
  private readonly cancelled = new Set<number>();
  private running: QueuedCommand | null = null;
  private loaded: string | null = null;

  constructor(private readonly options: LlmSessionOptions) {}

  /** Take a command. The promise settles once it has been answered, for tests. */
  handle(command: LlmCommand): Promise<void> {
    if (command.type === "abort") {
      this.abort(command.id);
      return Promise.resolve();
    }
    this.queued.add(command.id);
    this.queue = this.queue.then(() => this.run(command));
    return this.queue;
  }

  private abort(id: number): void {
    if (this.queued.has(id)) {
      this.cancelled.add(id);
    } else if (this.running?.id === id) {
      this.cancelled.add(id);
      // A completion stops at the next token and answers with what it has;
      // a load is torn down, which makes it fail. Neither is waited for, and
      // an engine that refuses - there is nothing left to stop - is heard
      // out: the command's own answer is what says how it ended.
      if (this.running.type === "complete") Promise.resolve(this.options.engine.interruptGenerate()).catch(() => undefined);
      if (this.running.type === "load") this.options.engine.unload().catch(() => undefined);
    }
  }

  private async run(command: QueuedCommand): Promise<void> {
    const { post } = this.options;
    this.queued.delete(command.id);
    if (this.cancelled.delete(command.id)) {
      post({ type: "error", id: command.id, error: { code: "aborted", message: "Stopped before it started." } });
      return;
    }
    this.running = command;
    try {
      post({ type: "done", id: command.id, result: await this.execute(command) });
    } catch (error) {
      const aborted = this.cancelled.has(command.id);
      post({ type: "error", id: command.id, error: aborted ? { code: "aborted", message: "Stopped." } : reportError(error, command.type) });
    } finally {
      this.cancelled.delete(command.id);
      this.running = null;
    }
  }

  private async execute(command: QueuedCommand): Promise<LlmResults[keyof LlmResults]> {
    const { engine, cache, allows, post } = this.options;
    switch (command.type) {
      case "load": {
        if (!allows(command.modelId)) throw unknownModel(command.modelId);
        engine.setInitProgressCallback(({ progress, text }) => post({ type: "progress", id: command.id, progress, text }));
        this.loaded = null;
        await engine.reload(command.modelId);
        this.loaded = command.modelId;
        return { modelId: command.modelId };
      }
      case "complete":
        if (!this.loaded) throw new SessionError("not-loaded", "No model is loaded.");
        return this.complete(command.id, command.request);
      case "unload":
        await engine.unload();
        this.loaded = null;
        return null;
      case "cached": {
        const ours = command.modelIds.filter((modelId) => allows(modelId));
        const present = await Promise.all(ours.map((modelId) => cache.has(modelId)));
        return { modelIds: ours.filter((_, index) => present[index]) };
      }
      case "delete":
        if (!allows(command.modelId)) throw unknownModel(command.modelId);
        if (this.loaded === command.modelId) {
          await engine.unload();
          this.loaded = null;
        }
        await cache.remove(command.modelId);
        return null;
    }
  }

  /**
   * One answer, always streamed from the engine. WebLLM's Stop sets a flag
   * that only a streamed answer clears when it starts. A non-streamed answer
   * finds the flag still set, answers nothing, and leaves it set, so after
   * one Stop every later answer would be empty. Only a request that asked
   * for streaming has its text passed on as it comes.
   */
  private async complete(id: number, request: CompletionRequest): Promise<Completion> {
    const reply = await this.options.engine.chat.completions.create({
      messages: request.messages,
      max_tokens: request.maxTokens,
      temperature: request.temperature ?? 0,
      stream: true,
      stream_options: { include_usage: true },
      ...(request.schema ? { response_format: { type: "json_object", schema: JSON.stringify(request.schema) } } : {}),
      ...(request.grammar ? { response_format: { type: "grammar", grammar: request.grammar } } : {}),
      // Qwen3 reasons aloud before it answers unless told not to, and the
      // prompts leave room for answers only.
      extra_body: { enable_thinking: false },
    });

    let text = "";
    let sent = 0;
    let finish: string | null = null;
    let usage: Usage | undefined;
    for await (const chunk of reply) {
      const [choice] = chunk.choices;
      text += choice?.delta.content ?? "";
      // Hold the start back until it is clear whether it is the thinking block.
      const shown = withoutThinking(text);
      if (request.stream && !opensThinking(text) && shown.length > sent) {
        this.options.post({ type: "delta", id, text: shown.slice(sent) });
        sent = shown.length;
      }
      finish = choice?.finish_reason ?? finish;
      usage = chunk.usage ?? usage;
    }
    return completion(text, finish, usage);
  }
}

/**
 * The thinking block at the start of an answer. With thinking off, WebLLM
 * still writes an empty one into the answer: it puts the block's tokens in
 * the output to stop the model thinking.
 */
const THINKING = /^\s*<think>[\s\S]*?<\/think>\s*/;

const withoutThinking = (text: string) => text.replace(THINKING, "");

/** Whether the text so far may still be an unfinished thinking block. */
function opensThinking(text: string): boolean {
  const start = text.trimStart();
  return start.length < "<think>".length ? "<think>".startsWith(start) : start.startsWith("<think>") && !start.includes("</think>");
}

function completion(raw: string, reason: string | null | undefined, usage: Usage | undefined): Completion {
  return {
    text: withoutThinking(raw),
    raw,
    finish: reason === "length" ? "length" : reason === "abort" ? "abort" : "stop",
    promptTokens: usage?.prompt_tokens ?? 0,
    completionTokens: usage?.completion_tokens ?? 0,
  };
}

const CODES_BY_NAME: Record<string, LlmErrorCode> = {
  WebGPUNotAvailableError: "no-webgpu",
  WebGPUNotFoundError: "no-webgpu",
  ShaderF16SupportError: "gpu-feature",
  FeatureSupportError: "gpu-feature",
  IntegrityError: "integrity",
  DeviceLostError: "device-lost",
  QuotaExceededError: "quota",
  AbortError: "aborted",
};

/**
 * `describeError`, with a failure the protocol has no name for logged here in
 * the worker, where its stack is: the page is sent its message and no more.
 */
export function reportError(error: unknown, command: string): LlmErrorInfo {
  const described = describeError(error);
  if (described.code === "failed" && !(error instanceof SessionError)) log.error(`the model worker failed a ${command} command:`, error);
  return described;
}

/** What went wrong, in the protocol's terms. WebLLM names its errors; a failed download is a TypeError from the cache. */
export function describeError(error: unknown): LlmErrorInfo {
  if (error instanceof SessionError) return { code: error.code, message: error.message };
  const { name = "", message = String(error) } = typeof error === "object" && error !== null ? (error as { name?: string; message?: string }) : {};
  const download = (name === "TypeError" && /fetch|network|request failed|load failed/i.test(message)) || message.startsWith("Cannot fetch");
  return { code: CODES_BY_NAME[name] ?? (download ? "network" : "failed"), message };
}
