/**
 * One turn of the assistant, from what the user said to its reply.
 *
 * Route, arguments, call; again; then the reply. Every call goes through the
 * registry like a browser agent's, so it is validated, queued and confirmed
 * the same way. The loop adds what only a loop needs:
 * - after a call that leaves the page, it waits for the next page's tools;
 * - a call the user declined ends the calls, so the model explains rather
 *   than tries again; so does the same call twice running, and the tenth;
 * - Stop aborts the generation or the call in flight, and the calls already
 *   made stay in the transcript, since they changed things.
 *
 * @module core/agent/assistant/lib/assistantLoop
 */

import {
  argumentsRequest,
  parseArguments,
  parseRoute,
  REPLY,
  replyRequest,
  routerRequest,
  type TranscriptEntry,
} from "@/core/agent/assistant/lib/prompt";
import type { Completion, CompletionRequest } from "@/core/agent/assistant/lib/protocol";
import type { AgentResult } from "@/core/agent/lib/registry";
import type { AgentToolSpec } from "@/core/agent/lib/types";

export type TurnStep = "route" | "arguments" | "reply";

/** What a turn needs from the page around it. */
export interface AssistantEnvironment {
  complete(request: CompletionRequest, options: { step: TurnStep; signal: AbortSignal; onDelta?(text: string): void }): Promise<Completion>;
  /** The tools registered now, the site's included. */
  tools(): readonly AgentToolSpec[];
  /** Run a tool through the registry, as the assistant. */
  call(name: string, input: unknown, signal: AbortSignal): Promise<AgentResult>;
  /** The route the user is on. */
  route(): string;
  /** Resolves once `route` is open and serving its tools; false if it is not within its timeout. */
  whenReady(route: string, signal: AbortSignal): Promise<boolean>;
}

export type TurnEvent =
  | { type: "thinking"; step: TurnStep }
  | { type: "call"; tool: string; title: string; input: unknown }
  | { type: "result"; tool: string; result: AgentResult }
  /** The calls ran out; the reply comes next. */
  | { type: "capped" }
  | { type: "delta"; text: string };

export interface TurnOutcome {
  transcript: TranscriptEntry[];
  /** Why the turn ended without a reply. */
  ended?: { reason: "stopped" } | { reason: "failed"; message: string };
}

export const MAX_CALLS = 10;

class Stopped extends Error {}

export async function runTurn(
  env: AssistantEnvironment,
  transcript: readonly TranscriptEntry[],
  text: string,
  { signal, onEvent = () => undefined }: { signal: AbortSignal; onEvent?(event: TurnEvent): void },
): Promise<TurnOutcome> {
  const entries: TranscriptEntry[] = [...transcript, { kind: "user", text }];
  const ask = async (step: TurnStep, request: CompletionRequest) => {
    onEvent({ type: "thinking", step });
    const onDelta = step === "reply" ? (delta: string) => onEvent({ type: "delta", text: delta }) : undefined;
    const completion = await env.complete(request, { step, signal, onDelta });
    if (completion.finish === "abort" || signal.aborted) throw new Stopped();
    return completion;
  };

  try {
    if (!(await callTools(env, entries, signal, ask, onEvent))) onEvent({ type: "capped" });
    const reply = await ask("reply", replyRequest(env.route(), entries));
    entries.push({ kind: "reply", text: reply.text.trim() });
    return { transcript: entries };
  } catch (error) {
    if (error instanceof Stopped || signal.aborted) return { transcript: entries, ended: { reason: "stopped" } };
    return { transcript: entries, ended: { reason: "failed", message: error instanceof Error ? error.message : String(error) } };
  }
}

/** Run the calls the model chooses. False when they ran out rather than ended. */
async function callTools(
  env: AssistantEnvironment,
  entries: TranscriptEntry[],
  signal: AbortSignal,
  ask: (step: TurnStep, request: CompletionRequest) => Promise<Completion>,
  onEvent: (event: TurnEvent) => void,
): Promise<boolean> {
  for (let calls = 0; calls < MAX_CALLS; calls++) {
    const tools = env.tools();
    const action = parseRoute((await ask("route", routerRequest(tools, env.route(), entries))).text, tools);
    const tool = tools.find((spec) => spec.name === action);
    if (action === REPLY || !tool) return true;

    const answer = await ask("arguments", argumentsRequest(tool, env.route(), entries));
    const input = parseArguments(answer.text);
    onEvent({ type: "call", tool: tool.name, title: tool.title, input });
    const result: AgentResult =
      input === null
        ? { ok: false, error: { code: "invalid-input", message: answer.finish === "length" ? "The arguments ran too long to finish." : "The arguments were not a JSON object." } }
        : await env.call(tool.name, input, signal);
    onEvent({ type: "result", tool: tool.name, result });

    const previous = entries.at(-1);
    entries.push({ kind: "call", tool: tool.name, input, result });
    if (signal.aborted) throw new Stopped();
    if (!result.ok && result.error.code === "declined") return true;
    if (previous?.kind === "call" && previous.tool === tool.name && same(previous.input, input) && same(previous.result, result)) return true;

    const target = navigatingTo(result);
    if (target) await env.whenReady(target, signal);
  }
  return false;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Where a page tool said it is taking the user, once the call has returned. */
function navigatingTo(result: AgentResult): string | null {
  if (!result.ok || typeof result.result !== "object" || result.result === null || Array.isArray(result.result)) return null;
  const target = result.result.navigatingTo;
  return typeof target === "string" ? target : null;
}
