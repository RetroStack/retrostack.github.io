/**
 * The message contract between the assistant and its model worker.
 *
 * Our own rather than WebLLM's worker protocol, so the page never imports
 * WebLLM: only the worker does. Both sides import these types, so a message
 * that changes shape breaks the typecheck rather than the assistant.
 *
 * Every command carries an id. Every command but `abort` is answered by
 * exactly one `done` or `error` with that id, after any `progress` or
 * `delta` events. Commands run one at a time, in the order they arrive.
 *
 * @module core/agent/assistant/lib/protocol
 */

export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface CompletionRequest {
  messages: ChatMessage[];
  /** A JSON Schema the answer must match, enforced while it is generated. Free text without one. */
  schema?: object;
  /** An EBNF grammar, with root rule `root`, the answer must match; for an answer that is not JSON. */
  grammar?: string;
  maxTokens: number;
  /** Default 0: the same prompt gets the same answer. */
  temperature?: number;
  /** Send the text as `delta` events while it is generated. */
  stream?: boolean;
}

export interface Completion {
  /** The answer, without the empty thinking block WebLLM writes into it. */
  text: string;
  /**
   * The answer exactly as generated. A conversation that repeats it to the
   * letter lets WebLLM keep its cache, rather than read the whole
   * conversation again.
   */
  raw: string;
  /** `length`: cut off at `maxTokens`. `abort`: stopped by an abort. */
  finish: "stop" | "length" | "abort";
  promptTokens: number;
  completionTokens: number;
}

export type LlmCommand =
  /** Download if needed, then load onto the GPU. Replaces the loaded model. */
  | { type: "load"; id: number; modelId: string }
  | { type: "complete"; id: number; request: CompletionRequest }
  /** Stop command `id`, running or queued. It answers with `aborted`, or a completion with `finish: "abort"`. */
  | { type: "abort"; id: number }
  /** Free the GPU. The files stay cached. */
  | { type: "unload"; id: number }
  /** Which of these models are downloaded. */
  | { type: "cached"; id: number; modelIds: string[] }
  /** Delete a model's files, unloading it first if it is loaded. */
  | { type: "delete"; id: number; modelId: string };

export interface LlmResults {
  load: { modelId: string };
  complete: Completion;
  unload: null;
  cached: { modelIds: string[] };
  delete: null;
  abort: never;
}

export type LlmErrorCode =
  /** Not one of the assistant's models. */
  | "unknown-model"
  /** A completion before any model is loaded. */
  | "not-loaded"
  | "no-webgpu"
  /** The GPU lacks a feature this build needs, such as 16-bit shaders. */
  | "gpu-feature"
  /** A file did not match its pinned hash. */
  | "integrity"
  /** A download failed: offline, blocked, or not found. */
  | "network"
  /** The browser would not store the files. */
  | "quota"
  /** The GPU went away, usually for want of memory. */
  | "device-lost"
  | "aborted"
  | "failed";

export interface LlmErrorInfo {
  code: LlmErrorCode;
  message: string;
}

export type LlmEvent =
  | { type: "progress"; id: number; progress: number; text: string }
  | { type: "delta"; id: number; text: string }
  | { type: "done"; id: number; result: LlmResults[keyof LlmResults] }
  | { type: "error"; id: number; error: LlmErrorInfo };
