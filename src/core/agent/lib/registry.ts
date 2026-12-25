/**
 * The one place agent calls run.
 *
 * A tab has one registry. Pages register the tools they own; the WebMCP
 * bridge and the on-device assistant both call through it. Every call takes
 * the same path:
 *
 * 1. **Validate** the input against the tool's schema, before anything waits.
 * 2. **Queue** behind every earlier call, whoever made it. Two agents, or one
 *    agent firing calls back to back, never interleave, so each call sees the
 *    state the previous one left.
 * 3. **Confirm** a destructive call with the user, at its turn in the queue,
 *    when the state it would act on is known.
 * 4. **Execute** the binding, bounded by a timeout so a stuck call cannot
 *    hold the queue.
 * 5. **Normalise** whatever came back into a JSON result or a typed error.
 *
 * The registry is React-free; `useAgentTools` adapts page state to it.
 *
 * @module core/agent/lib/registry
 */

import { createLogger } from "@/core/lib/log";
import { cancelNavigation } from "@/core/agent/lib/navigation";
import { formatSchemaErrors, validate } from "@/core/agent/lib/schema";
import type { AgentConfirmation, AgentToolSpec } from "@/core/agent/lib/types";
import { describeVfsError, isVfsError, type VfsErrorCode } from "@/core/vfs/lib/errors";
import { errorMessage } from "@/core/lib/errors";

const log = createLogger("agent");

/** Who is calling. Shown to the user when a call needs confirming. */
export type AgentCaller = "browser" | "assistant";

export const CALLER_NAMES: Record<AgentCaller, string> = {
  browser: "An AI agent in your browser",
  assistant: "The RetroStack assistant",
};

/** Why a call failed, in terms an agent can act on. */
export type AgentErrorCode =
  /** No tool by that name on this page. */
  | "unknown-tool"
  /** The input failed the schema or the tool's own checks. */
  | "invalid-input"
  /** What the input names does not exist. */
  | "not-found"
  /** The page is not in a state that allows it, such as no document open. */
  | "conflict"
  /** The user did not confirm a destructive call. */
  | "declined"
  /** The caller cancelled, or the page went away. */
  | "aborted"
  | "timeout"
  /** The browser only allows it in answer to a click, such as starting audio. */
  | "needs-user-gesture"
  /** This browser cannot do it. */
  | "unavailable"
  /** The result is too big to return; ask for less or page through it. */
  | "too-large"
  /** Anything else the tool threw. */
  | "failed";

/** Thrown by a binding to fail a call with a specific code. */
export class AgentToolError extends Error {
  constructor(
    readonly code: AgentErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AgentToolError";
  }
}

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export type AgentResult = { ok: true; result: JsonValue } | { ok: false; error: { code: AgentErrorCode; message: string } };

export interface WaitOptions {
  /** Defaults to 5 seconds. */
  timeoutMs?: number;
  /** Named in the timeout message: "the song to load". */
  what?: string;
}

/** What a binding receives besides its input. */
export interface AgentCallContext {
  caller: AgentCaller;
  /** Aborted when the caller cancels, the call times out or the tool is unregistered. */
  signal: AbortSignal;
  /** Resolve once `predicate` holds: a worker replied, a document loaded. Rejects on timeout or abort. */
  waitFor(predicate: () => boolean, options?: WaitOptions): Promise<void>;
}

/** A spec with the code that runs it. */
export interface AgentToolHandler<I = never> {
  spec: AgentToolSpec;
  execute(input: I, ctx: AgentCallContext): unknown;
  /** Destructive tools only: whether this call would lose anything now. Defaults to always. */
  needsConfirm?(input: I): boolean;
  /**
   * Destructive tools only: the question to ask, from what the page holds, such
   * as the names of the sets an id list stands for. Defaults to the spec's
   * `confirm`, which sees only the input.
   */
  confirmation?(input: I): AgentConfirmation | undefined;
  /**
   * Whether the page has loaded what the tool acts on. A call that arrives
   * before then waits, so it is confirmed and run against the loaded page
   * rather than an empty one. Defaults to always ready.
   */
  ready?(): boolean;
}

export interface AgentConfirmRequest {
  caller: AgentCaller;
  tool: { name: string; title: string };
  /**
   * What is being asked: whether to leave a page with unsaved work, or
   * whether to do something undo cannot take back. Leaving is navigation,
   * which is answered without a toast.
   */
  kind: "leave" | "destructive";
  confirmation: AgentConfirmation;
  /** Aborted when the request expires or the call is cancelled; the dialog must close then. */
  signal: AbortSignal;
}

/** Asks the user; resolves true only on an explicit confirmation. */
export type ConfirmHandler = (request: AgentConfirmRequest) => Promise<boolean>;

export interface AgentRegistryOptions {
  confirm: ConfirmHandler;
  /** How long a call may run once confirmed. Defaults to two minutes. */
  callTimeoutMs?: number;
  /** How long a confirmation may wait for the user. Defaults to 55 seconds, inside WebMCP's own patience. */
  confirmTimeoutMs?: number;
  /**
   * How long the queue waits for a binding whose call was given up (cancelled
   * or timed out) to finish before the next call runs. Defaults to 2 seconds.
   */
  abandonedSettleMs?: number;
}

/** A result, as JSON, is capped here; paged and file outputs stay far below it. */
export const MAX_RESULT_CHARS = 256 * 1024;

const DEFAULT_CALL_TIMEOUT_MS = 120_000;
const DEFAULT_CONFIRM_TIMEOUT_MS = 55_000;
const DEFAULT_ABANDONED_SETTLE_MS = 2_000;

/** Resolves when `promise` settles, or after `ms`, whichever is first. */
function settledWithin(promise: Promise<unknown>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    promise.then(done, done);
  });
}
const DEFAULT_WAIT_TIMEOUT_MS = 5_000;
/** How long a call waits for its page to load, as long as `site_navigate` waits for a page to open. */
const READY_TIMEOUT_MS = 30_000;
const WAIT_INTERVAL_MS = 16;

const failure = (code: AgentErrorCode, message: string): AgentResult => ({ ok: false, error: { code, message } });

/** Paths compare without the trailing slash the static export adds. */
export function normalisePath(path: string): string {
  const bare = path.split(/[?#]/)[0];
  return bare.length > 1 ? bare.replace(/\/+$/, "") : bare;
}

/** Poll `predicate` until it holds. Rejects with a timeout or abort `AgentToolError`. */
export function waitFor(predicate: () => boolean, signal: AbortSignal, options: WaitOptions = {}): Promise<void> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_WAIT_TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError(signal));
    if (predicate()) return resolve();
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError(signal));
    };
    const tick = () => {
      if (predicate()) {
        signal.removeEventListener("abort", onAbort);
        resolve();
      } else if (Date.now() - started >= timeoutMs) {
        signal.removeEventListener("abort", onAbort);
        reject(new AgentToolError("timeout", `Timed out after ${timeoutMs} ms waiting for ${options.what ?? "the page"}.`));
      } else {
        timer = setTimeout(tick, WAIT_INTERVAL_MS);
      }
    };
    signal.addEventListener("abort", onAbort, { once: true });
    timer = setTimeout(tick, WAIT_INTERVAL_MS);
  });
}

function abortError(signal: AbortSignal): AgentToolError {
  return signal.reason instanceof AgentToolError ? signal.reason : new AgentToolError("aborted", "The call was cancelled.");
}

/** Settle with `promise`, or reject as soon as `signal` aborts. */
function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(abortError(signal));
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(abortError(signal));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

function toResult(value: unknown, name: string): AgentResult {
  let json: string | undefined;
  try {
    json = JSON.stringify(value);
  } catch (error) {
    // The tool's bug, and the agent's answer says little of it.
    log.error(`the tool "${name}" returned a value that is not JSON:`, error);
    return failure("failed", `The tool returned a value that is not JSON: ${errorMessage(error)}`);
  }
  if (json === undefined) return { ok: true, result: null };
  if (json.length > MAX_RESULT_CHARS) {
    return failure("too-large", `The result is ${json.length} characters, over ${MAX_RESULT_CHARS}. Ask for less, or page through it.`);
  }
  return { ok: true, result: JSON.parse(json) as JsonValue };
}

/** Files refusals, which many tools pass through, in the agent's vocabulary. */
const VFS_CODES: Partial<Record<VfsErrorCode, AgentErrorCode>> = {
  NOT_FOUND: "not-found",
  NOT_A_FOLDER: "conflict",
  NOT_A_FILE: "conflict",
  EXISTS: "conflict",
  READ_ONLY: "conflict",
  LOCKED: "conflict",
  FOLDER_NOT_EMPTY: "conflict",
  CYCLE: "conflict",
  INVALID_NAME: "invalid-input",
  INVALID_PATH: "invalid-input",
  UNAVAILABLE: "unavailable",
  BLOCKED: "unavailable",
};

function toFailure(error: unknown): AgentResult {
  if (error instanceof AgentToolError) return failure(error.code, error.message);
  if (isVfsError(error)) {
    // The caller named the file it asked for, by id included: that message stays as it is.
    const message = error.code === "NOT_FOUND" ? error.message : describeVfsError(error, error.message);
    return failure(VFS_CODES[error.code] ?? "failed", message);
  }
  return failure("failed", errorMessage(error));
}

type Listener = () => void;

export class AgentRegistry {
  private readonly tools = new Map<string, AgentToolHandler<unknown>>();
  private readonly running = new Map<AbortController, AgentToolHandler<unknown>>();
  /** What to ask before leaving a page with unsaved work; the latest guard speaks. */
  private readonly leaveGuards = new Set<{ confirmation: AgentConfirmation }>();
  private readonly surfaces = new Map<string, { ready: number; loading: number }>();
  private readonly listeners = new Set<Listener>();
  private readonly options: Required<AgentRegistryOptions>;
  private tail: Promise<unknown> = Promise.resolve();
  private queued = 0;
  private version = 0;

  constructor(options: AgentRegistryOptions) {
    this.options = {
      confirm: options.confirm,
      callTimeoutMs: options.callTimeoutMs ?? DEFAULT_CALL_TIMEOUT_MS,
      confirmTimeoutMs: options.confirmTimeoutMs ?? DEFAULT_CONFIRM_TIMEOUT_MS,
      abandonedSettleMs: options.abandonedSettleMs ?? DEFAULT_ABANDONED_SETTLE_MS,
    };
  }

  /** Changes to the tools, the queue or the ready surfaces. */
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Bumped on every change, for `useSyncExternalStore`. */
  getVersion(): number {
    return this.version;
  }

  private emit(): void {
    this.version++;
    for (const listener of [...this.listeners]) listener();
  }

  /** Add a tool. Returns its removal, which also aborts any of its calls still running. */
  register<I>(handler: AgentToolHandler<I>): () => void {
    const entry = handler as unknown as AgentToolHandler<unknown>;
    const { name } = handler.spec;
    if (this.tools.has(name)) throw new Error(`Agent tool "${name}" is already registered`);
    this.tools.set(name, entry);
    this.emit();
    return () => {
      if (this.tools.get(name) !== entry) return;
      this.tools.delete(name);
      for (const [controller, running] of this.running) {
        if (running === entry) controller.abort(new AgentToolError("aborted", "The page closed during the call."));
      }
      this.emit();
    };
  }

  /**
   * Hold a page's unsaved work: until the returned release, a call that would
   * navigate away asks the user first, with this confirmation.
   */
  guardLeave(confirmation: AgentConfirmation): () => void {
    const guard = { confirmation };
    this.leaveGuards.add(guard);
    return () => {
      this.leaveGuards.delete(guard);
    };
  }

  /** The registered specs, in registration order. */
  list(): AgentToolSpec[] {
    return [...this.tools.values()].map((handler) => handler.spec);
  }

  has(name: string): boolean {
    return this.tools.has(name);
  }

  /** Whether a call is running or waiting its turn. */
  isBusy(): boolean {
    return this.queued > 0;
  }

  /** Run a call through validation, the queue, confirmation and the binding. Never rejects. */
  async call(name: string, input: unknown, options: { caller: AgentCaller; signal?: AbortSignal }): Promise<AgentResult> {
    const handler = this.tools.get(name);
    if (!handler) return failure("unknown-tool", `No tool named "${name}" on this page.`);
    const args = input ?? {};
    const errors = validate(handler.spec.inputSchema, args);
    if (errors.length > 0) return failure("invalid-input", formatSchemaErrors(errors));

    this.queued++;
    this.emit();
    // Giving a call up answers its caller at once but cannot stop its
    // binding, which runs on. The queue waits for that binding to finish, for
    // a moment at most, so the next call never runs beside it on one page.
    let abandoned: Promise<unknown> | undefined;
    const turn = this.tail.then(() => this.run(handler, args, options, (binding) => (abandoned = binding)));
    this.tail = turn.catch(() => undefined).then(() => (abandoned ? settledWithin(abandoned, this.options.abandonedSettleMs) : undefined));
    const started = performance.now();
    try {
      const result = await turn;
      // `?debug=agent`: each call as it ends, for following what an agent did on the page.
      log.debug(`${name} (${handler.spec.effect}, ${options.caller}): ${result.ok ? "ok" : result.error.code} in ${Math.round(performance.now() - started)} ms`);
      return result;
    } finally {
      this.queued--;
      this.emit();
    }
  }

  private async run(
    handler: AgentToolHandler<unknown>,
    input: unknown,
    { caller, signal: external }: { caller: AgentCaller; signal?: AbortSignal },
    /** Told the binding's own promise when the call ends while it is still running. */
    onAbandoned: (binding: Promise<unknown>) => void,
  ): Promise<AgentResult> {
    const { spec } = handler;
    if (external?.aborted) return failure("aborted", "The call was cancelled before it ran.");
    if (this.tools.get(spec.name) !== handler) return failure("aborted", "The page changed before the call ran.");

    const controller = new AbortController();
    const forward = () => controller.abort(new AgentToolError("aborted", "The call was cancelled."));
    external?.addEventListener("abort", forward, { once: true });
    this.running.set(controller, handler);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const ready = handler.ready?.bind(handler);
      if (ready && !ready()) await waitFor(ready, controller.signal, { timeoutMs: READY_TIMEOUT_MS, what: "the page to finish loading" });
      const guard = spec.effect === "navigate" ? [...this.leaveGuards].at(-1) : undefined;
      if (guard && !(await this.ask(caller, spec, "leave", guard.confirmation, controller.signal))) {
        return failure("declined", "The user chose to stay on the page, so nothing changed.");
      }
      if (spec.effect === "destructive" && (handler.needsConfirm?.(input) ?? true)) {
        const confirmed = await this.ask(caller, spec, "destructive", handler.confirmation?.(input) ?? spec.confirm(input), controller.signal);
        if (!confirmed) return failure("declined", "The user did not confirm, so nothing changed.");
      }
      timer = setTimeout(
        () => controller.abort(new AgentToolError("timeout", `The call ran over ${this.options.callTimeoutMs / 1000} s and was abandoned.`)),
        this.options.callTimeoutMs,
      );
      const ctx: AgentCallContext = {
        caller,
        signal: controller.signal,
        waitFor: (predicate, options) => waitFor(predicate, controller.signal, options),
      };
      const binding = Promise.resolve(handler.execute(input, ctx));
      let settled = false;
      const settling = binding.then(
        (returned) => {
          settled = true;
          // Given up while it ran: the caller was told it did not happen, so
          // a page change it ends with must not happen either.
          if (controller.signal.aborted) cancelNavigation(returned);
        },
        () => {
          settled = true;
        },
      );
      try {
        return toResult(await raceAbort(binding, controller.signal), spec.name);
      } finally {
        if (!settled) onAbandoned(settling);
      }
    } catch (error) {
      // A refusal a tool makes, and one the filesystem makes, are answers. Anything
      // else is an exception nobody meant: the agent is given its message, and its
      // stack went nowhere.
      if (!(error instanceof AgentToolError) && !isVfsError(error)) log.error(`the tool "${spec.name}" threw:`, error);
      return toFailure(error);
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", forward);
      this.running.delete(controller);
    }
  }

  /** Ask the user, giving up (as a refusal) when the request expires or the call is cancelled. */
  private async ask(
    caller: AgentCaller,
    spec: AgentToolSpec,
    kind: AgentConfirmRequest["kind"],
    confirmation: AgentConfirmation,
    callSignal: AbortSignal,
  ): Promise<boolean> {
    const expiry = new AbortController();
    const timer = setTimeout(() => expiry.abort(), this.options.confirmTimeoutMs);
    const cancel = () => expiry.abort();
    callSignal.addEventListener("abort", cancel, { once: true });
    try {
      const answer = this.options.confirm({ caller, tool: { name: spec.name, title: spec.title }, kind, confirmation, signal: expiry.signal });
      const expired = new Promise<false>((resolve) => expiry.signal.addEventListener("abort", () => resolve(false), { once: true }));
      const confirmed = await Promise.race([answer, expired]);
      if (callSignal.aborted) throw abortError(callSignal);
      return confirmed === true && !expiry.signal.aborted;
    } finally {
      clearTimeout(timer);
      callSignal.removeEventListener("abort", cancel);
      expiry.abort();
    }
  }

  /**
   * Report one group of `path`'s tools as settled (`ready`) or still loading.
   * A page reports ready once whatever it loads on arrival has loaded, so an
   * agent that just navigated there sees the full set of tools rather than
   * the first few. The path is ready while at least one group is and none is
   * still loading. Returns the report's withdrawal.
   */
  markSurface(path: string, ready: boolean): () => void {
    const key = normalisePath(path);
    const field = ready ? "ready" : "loading";
    const surface = this.surfaces.get(key) ?? { ready: 0, loading: 0 };
    surface[field]++;
    this.surfaces.set(key, surface);
    this.emit();
    let marked = true;
    return () => {
      if (!marked) return;
      marked = false;
      surface[field]--;
      if (surface.ready === 0 && surface.loading === 0) this.surfaces.delete(key);
      this.emit();
    };
  }

  isReady(path: string): boolean {
    const surface = this.surfaces.get(normalisePath(path));
    return surface !== undefined && surface.ready > 0 && surface.loading === 0;
  }

  /** Resolves true once `path` is ready, false if it is not within the timeout. */
  async whenReady(path: string, options: { timeoutMs: number; signal?: AbortSignal }): Promise<boolean> {
    const signal = options.signal ?? new AbortController().signal;
    try {
      await waitFor(() => this.isReady(path), signal, { timeoutMs: options.timeoutMs });
      return true;
    } catch (error) {
      if (error instanceof AgentToolError && error.code === "timeout") return false;
      throw error;
    }
  }
}
