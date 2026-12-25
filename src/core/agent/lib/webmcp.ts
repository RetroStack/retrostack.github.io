/**
 * The bridge from the registry to the browser's own agent, through WebMCP.
 *
 * Where the browser offers WebMCP, every tool in the registry is registered
 * with it and kept in step as pages come and go. A call from the browser's
 * agent goes back through `registry.call`, so it is validated, queued and
 * confirmed exactly like the on-device assistant's.
 *
 * This is the only module that touches `modelContext` (the
 * `retrostack/no-model-context` lint rule keeps it so): a tool registered
 * anywhere else would skip the queue and the confirmation.
 *
 * It follows the WebMCP draft of 2 October 2026 and absorbs what shipped
 * before it:
 *
 * - Chrome 149 exposes `navigator.modelContext`; the draft and Chrome 150 on
 *   use `document.modelContext`.
 * - The draft unregisters a tool by aborting the signal it was registered
 *   with. Earlier previews returned an object with `unregister()`, or offered
 *   `unregisterTool(name)`.
 * - `execute` receives an object. An early build that hands over JSON text
 *   is parsed rather than refused; a call is never retried to find out.
 *
 * @module core/agent/lib/webmcp
 */

import { createLogger } from "@/core/lib/log";
import type { AgentRegistry } from "@/core/agent/lib/registry";
import { annotationsFor, type AgentToolAnnotations, type AgentToolSpec } from "@/core/agent/lib/types";

const log = createLogger("agent");

/** A tool as WebMCP's `registerTool` takes it. */
export interface WebMcpTool {
  name: string;
  title?: string;
  description: string;
  inputSchema?: object;
  execute(input: unknown, options?: { signal?: AbortSignal }): Promise<unknown>;
  annotations?: AgentToolAnnotations;
}

/** The part of WebMCP's `ModelContext` this site uses. */
export interface ModelContextLike {
  registerTool(tool: WebMcpTool, options?: { signal?: AbortSignal }): unknown;
  unregisterTool?(name: string): unknown;
}

/** The browser's WebMCP entry point, or null where it has none. */
export function findModelContext(scope: { document?: unknown; navigator?: unknown } = globalThis): ModelContextLike | null {
  for (const host of [scope.document, scope.navigator]) {
    const candidate = (host as { modelContext?: Partial<ModelContextLike> } | undefined)?.modelContext;
    if (candidate && typeof candidate.registerTool === "function") return candidate as ModelContextLike;
  }
  return null;
}

function parseInput(input: unknown): unknown {
  if (typeof input !== "string") return input;
  try {
    return JSON.parse(input);
  } catch {
    // Left as text, the schema check reports it as the wrong type.
    return input;
  }
}

/** Register one spec with WebMCP; returns its removal. */
function publish(
  registry: AgentRegistry,
  modelContext: ModelContextLike,
  spec: AgentToolSpec,
  onError: (error: unknown, name: string) => void,
): () => void {
  const controller = new AbortController();
  const tool: WebMcpTool = {
    name: spec.name,
    title: spec.title,
    description: spec.description,
    inputSchema: spec.inputSchema,
    annotations: annotationsFor(spec),
    execute: (input, options) => registry.call(spec.name, parseInput(input), { caller: "browser", signal: options?.signal }),
  };
  let legacy: { unregister(): unknown } | null = null;
  try {
    const returned = modelContext.registerTool(tool, { signal: controller.signal }) as { then?: unknown; unregister?: unknown } | undefined;
    if (typeof returned?.then === "function") {
      (returned as Promise<unknown>).then(undefined, (error: unknown) => onError(error, spec.name));
    } else if (typeof returned?.unregister === "function") {
      legacy = returned as { unregister(): unknown };
    }
  } catch (error) {
    onError(error, spec.name);
  }
  return () => {
    controller.abort();
    try {
      if (legacy) legacy.unregister();
      else modelContext.unregisterTool?.(spec.name);
    } catch {
      // Already gone: the signal removed it.
    }
  };
}

/**
 * Keep WebMCP's tools equal to the registry's until the returned function is
 * called. A registration the browser refuses is reported to `onError`, or
 * warned of in the console where none is given, and does not stop the others.
 */
export function mirrorToWebMcp(
  registry: AgentRegistry,
  modelContext: ModelContextLike,
  options: { onError?: (error: unknown, name: string) => void } = {},
): () => void {
  // Said, where nobody listens: a tool the browser refuses is otherwise simply missing for its agent, with nothing to say why.
  const onError = options.onError ?? ((error: unknown, name: string) => log.warn(`the browser refused the WebMCP tool "${name}":`, error));
  const published = new Map<string, { spec: AgentToolSpec; remove: () => void }>();

  const sync = () => {
    const current = new Map(registry.list().map((spec) => [spec.name, spec]));
    for (const [name, entry] of published) {
      if (current.get(name) === entry.spec) continue;
      entry.remove();
      published.delete(name);
    }
    for (const [name, spec] of current) {
      if (!published.has(name)) published.set(name, { spec, remove: publish(registry, modelContext, spec, onError) });
    }
  };

  sync();
  const unsubscribe = registry.subscribe(sync);
  return () => {
    unsubscribe();
    for (const entry of published.values()) entry.remove();
    published.clear();
  };
}
