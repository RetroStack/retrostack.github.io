/**
 * A stand-in for the assistant's model: it answers each step from a script.
 *
 * Each entry names the step it answers, so a test whose loop asks something
 * else fails on that step rather than on a confusing answer. Replies stream
 * a word at a time, as the real model's do.
 *
 * @module core/agent/assistant/testing/scriptedModel
 */

import type { AssistantEnvironment, TurnStep } from "@/core/agent/assistant/lib/assistantLoop";
import type { Completion, CompletionRequest } from "@/core/agent/assistant/lib/protocol";

export type ScriptEntry = { route: string } | { arguments: unknown } | { reply: string };

const stepOf = (entry: ScriptEntry): TurnStep => ("route" in entry ? "route" : "arguments" in entry ? "arguments" : "reply");

export function scriptedModel(script: readonly ScriptEntry[]) {
  const remaining = [...script];
  const requests: { step: TurnStep; request: CompletionRequest }[] = [];

  const complete: AssistantEnvironment["complete"] = async (request, { step, signal, onDelta }): Promise<Completion> => {
    requests.push({ step, request });
    if (signal.aborted) return { text: "", raw: "", finish: "abort", promptTokens: 0, completionTokens: 0 };
    const entry = remaining.shift();
    if (!entry || stepOf(entry) !== step) {
      throw new Error(`The script expected ${entry ? stepOf(entry) : "nothing more"}, and the loop asked for ${step}`);
    }
    const text = "route" in entry ? JSON.stringify({ action: entry.route }) : "arguments" in entry ? JSON.stringify(entry.arguments) : entry.reply;
    if ("reply" in entry) for (const word of text.split(/(?<= )/)) onDelta?.(word);
    return { text, raw: text, finish: "stop", promptTokens: 0, completionTokens: 0 };
  };

  return { complete, requests, remaining };
}
