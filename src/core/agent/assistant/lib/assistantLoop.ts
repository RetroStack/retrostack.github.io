/**
 * One turn of the assistant, from what the user said to its reply.
 *
 * Route, arguments, call; again; then the reply. Every call goes through the
 * registry like a browser agent's, so it is validated, queued and confirmed
 * the same way. The loop adds what only a loop needs:
 * - after a call that leaves the page, it waits for the next page's tools;
 * - a call the user declined ends the calls, so the model explains rather
 *   than tries again;
 * - so does a loop: a change the turn already made is not made again, and
 *   a read that returns what it returned before ends the calls too;
 * - so do the tenth call, and a turn whose results have filled the context;
 * - Stop aborts the generation or the call in flight, and the calls already
 *   made stay in the transcript, since they changed things.
 *
 * @module core/agent/assistant/lib/assistantLoop
 */

import { createLogger } from "@/core/lib/log";
import {
  argumentsQuestion,
  argumentsRequest,
  MIN_ARGUMENTS_TOKENS,
  parseArguments,
  parseRoute,
  REPLY,
  replyQuestion,
  replyRequest,
  roomLeft,
  routerRequest,
  showResult,
  withoutNarration,
  type PendingCall,
  type TranscriptEntry,
} from "@/core/agent/assistant/lib/prompt";
import type { Completion, CompletionRequest } from "@/core/agent/assistant/lib/protocol";
import type { AgentResult } from "@/core/agent/lib/registry";
import type { AgentToolSpec } from "@/core/agent/lib/types";
import { errorMessage } from "@/core/lib/errors";

const log = createLogger("assistant");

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
  /** The calls ran out, or the room for their results did; the reply comes next. */
  | { type: "capped"; reason: "calls" | "room" }
  | { type: "delta"; text: string }
  /** The reply as it stands, replacing what its deltas showed. */
  | { type: "reply"; text: string };

export interface TurnOutcome {
  transcript: TranscriptEntry[];
  /** Why the turn ended without a reply. */
  ended?: { reason: "stopped" } | { reason: "failed"; message: string };
}

export const MAX_CALLS = 10;

class Stopped extends Error {}

/** A step with no room left in the model's context to answer in. */
class ContextFull extends Error {}

export const CONTEXT_FULL_MESSAGE = "This conversation has filled the model's memory. Start a new conversation to go on.";

/** Where the calls left the turn: the page, its tools, and the answer that led to the reply. */
interface CallsDone {
  route: string;
  tools: readonly AgentToolSpec[];
  choice: string;
  capped?: "calls" | "room";
}

export async function runTurn(
  env: AssistantEnvironment,
  transcript: readonly TranscriptEntry[],
  text: string,
  { signal, onEvent = () => undefined }: { signal: AbortSignal; onEvent?(event: TurnEvent): void },
): Promise<TurnOutcome> {
  const entries: TranscriptEntry[] = [...transcript, { kind: "user", text }];
  const ask = async (step: TurnStep, request: CompletionRequest) => {
    // WebLLM refuses a request with no room to answer, and the model is lost with it.
    if (request.maxTokens < 1) throw new ContextFull();
    onEvent({ type: "thinking", step });
    const onDelta = step === "reply" ? (delta: string) => onEvent({ type: "delta", text: delta }) : undefined;
    const completion = await env.complete(request, { step, signal, onDelta });
    if (completion.finish === "abort" || signal.aborted) throw new Stopped();
    return completion;
  };

  try {
    const { route, tools, choice, capped } = await callTools(env, entries, signal, ask, onEvent);
    if (capped) onEvent({ type: "capped", reason: capped });
    const question = replyQuestion(text);
    const reply = await ask("reply", replyRequest(tools, route, entries, choice, question));
    // Kept out of the history too, so later replies do not learn to narrate.
    const said = withoutNarration(reply.text);
    onEvent({ type: "reply", text: said });
    entries.push({ kind: "reply", text: said, choice, question, raw: reply.raw });
    return { transcript: entries };
  } catch (error) {
    if (error instanceof Stopped || signal.aborted) return { transcript: entries, ended: { reason: "stopped" } };
    if (error instanceof ContextFull) return { transcript: entries, ended: { reason: "failed", message: CONTEXT_FULL_MESSAGE } };
    // Its message goes to the conversation; the error itself is kept here.
    log.error("the turn failed:", error);
    return { transcript: entries, ended: { reason: "failed", message: errorMessage(error) } };
  }
}

/** Run the calls the model chooses, until it chooses to reply, or the loop ends the calls. */
async function callTools(
  env: AssistantEnvironment,
  entries: TranscriptEntry[],
  signal: AbortSignal,
  ask: (step: TurnStep, request: CompletionRequest) => Promise<Completion>,
  onEvent: (event: TurnEvent) => void,
): Promise<CallsDone> {
  const turn = entries.length - 1;
  const made = () => entries.slice(turn).filter((entry): entry is Extract<TranscriptEntry, { kind: "call" }> => entry.kind === "call");
  for (let calls = 1; ; calls++) {
    // Each step of one call sees the same page and tools, so the conversation only grows.
    const route = env.route();
    const tools = env.tools();
    const choice = await ask("route", routerRequest(tools, route, entries));
    const action = parseRoute(choice.text, tools);
    const tool = tools.find((spec) => spec.name === action);
    if (action === REPLY || !tool) return { route, tools, choice: choice.raw };

    const asking = argumentsRequest(tools, route, entries, choice.raw, tool);
    // No room left to write the arguments in: the reply comes next, after the model's own choice.
    if (asking.maxTokens < MIN_ARGUMENTS_TOKENS) return { route, tools, choice: choice.raw, capped: "room" };
    const answer = await ask("arguments", asking);
    const input = parseArguments(answer.text);
    // A change already made this turn is a loop, and making it again would do it twice.
    const repeated = tool.effect !== "read" && made().some((earlier) => earlier.tool === tool.name && same(earlier.input, input));
    onEvent({ type: "call", tool: tool.name, title: tool.title, input });
    const result: AgentResult =
      input === null
        ? { ok: false, error: { code: "invalid-input", message: answer.finish === "length" ? "The arguments ran too long to finish." : "The arguments were not a JSON object." } }
        : repeated
          ? { ok: false, error: { code: "conflict", message: "This turn already made this call, so it was not made again." } }
          : await env.call(tool.name, input, signal);
    onEvent({ type: "result", tool: tool.name, result });

    const reread = tool.effect === "read" && made().some((earlier) => earlier.tool === tool.name && same(earlier.input, input) && same(earlier.result, result));
    const call: PendingCall = { tool: tool.name, input, result, choice: choice.raw, question: argumentsQuestion(tool), answer: answer.raw };
    entries.push({ kind: "call", ...call, shown: showResult(tools, route, entries, call) });
    if (signal.aborted) throw new Stopped();
    // The loop ends the calls by asking the route step anyway, limited to a reply: an answer the model
    // never gave would break the conversation WebLLM holds, and it would read the whole of it again.
    const end = async (capped?: "calls" | "room"): Promise<CallsDone> => ({
      route,
      tools,
      capped,
      choice: (await ask("route", routerRequest(tools, route, entries, [REPLY]))).raw,
    });
    if (!result.ok && result.error.code === "declined") return end();
    if (repeated || reread) return end();
    if (calls === MAX_CALLS) return end("calls");
    if (roomLeft(tools, route, entries) < 0) return end("room");

    const target = navigatingTo(result);
    if (target) await env.whenReady(target, signal);
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Where a page tool said it is taking the user, once the call has returned. */
function navigatingTo(result: AgentResult): string | null {
  if (!result.ok || typeof result.result !== "object" || result.result === null || Array.isArray(result.result)) return null;
  const target = result.result.navigatingTo;
  return typeof target === "string" ? target : null;
}
