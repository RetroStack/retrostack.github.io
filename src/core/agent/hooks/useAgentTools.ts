/**
 * Register a page's agent tools, bound to the page's own state.
 *
 * A page passes its specs and one binding per spec: the code a call runs,
 * usually the same handler the page's buttons call. The compiler refuses a
 * spec without a binding or a binding without a spec.
 *
 * Three rules make a call see the page as it really is:
 *
 * 1. **The latest binding runs.** Bindings are recreated every render and
 *    looked up when a call's turn comes, so a binding that closes over render
 *    state reads the state left by the call before it.
 * 2. **A call's changes are committed before it returns.** A binding runs
 *    inside `flushSync`, so its state updates are rendered, and its effects
 *    run, before the next call starts. An async binding changes state after
 *    an `await` through `ctx.commit(fn)` for the same reason, and waits for
 *    real completion (a worker's reply, a document loaded) with
 *    `ctx.waitFor(predicate)`.
 * 3. **A call never navigates.** A tool that leads elsewhere returns
 *    `{ navigatingTo }` and navigates on the next task, so the page does not
 *    unmount, and abort the call, under it.
 *
 * Registration follows the specs' names and `enabled`, not every render, so
 * the browser's tool list does not churn. `ready: false` reports the page as
 * still loading: an agent that navigated here waits for the full set of
 * tools, and a call that arrives meanwhile waits to be confirmed and run
 * until the page has loaded what it acts on.
 *
 * @module core/agent/hooks/useAgentTools
 */

import { useContext, useEffect, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { AgentContext } from "@/core/agent/hooks/agentContext";
import type { AgentCallContext } from "@/core/agent/lib/registry";
import type { AgentConfirmation, AgentToolInput, AgentToolSpec } from "@/core/agent/lib/types";

/** What a binding receives besides its input. */
export interface AgentBindingContext extends AgentCallContext {
  /** Apply state changes now: rendered, with effects run, before it returns. */
  commit<T>(fn: () => T): T;
}

export type AgentBinding<S extends AgentToolSpec> = (input: AgentToolInput<S>, ctx: AgentBindingContext) => unknown;

/** A binding that can also say whether a destructive call would lose anything now. */
export interface AgentBindingWithConfirm<S extends AgentToolSpec> {
  run: AgentBinding<S>;
  /** Asked at the call's turn; false skips the confirmation. Defaults to always asking. */
  needsConfirm?(input: AgentToolInput<S>): boolean;
  /** The question, from what the page holds, such as the names behind an id list. Defaults to the spec's `confirm`. */
  confirmation?(input: AgentToolInput<S>): AgentConfirmation | undefined;
}

/** One binding per spec, keyed by the spec's name. */
export type AgentBindings<Specs extends readonly AgentToolSpec[]> = {
  [S in Specs[number] as S["name"]]: AgentBinding<S> | AgentBindingWithConfirm<S>;
};

export interface UseAgentToolsOptions {
  /** Register the tools at all, such as only while a document is open. Defaults to true. */
  enabled?: boolean;
  /** Whatever the page loads on arrival has loaded. Defaults to true. */
  ready?: boolean;
}

type Binding = (input: unknown, ctx: AgentBindingContext) => unknown;
type Entry = Binding | { run: Binding; needsConfirm?(input: unknown): boolean; confirmation?(input: unknown): AgentConfirmation | undefined };

function commitNow<T>(fn: () => T): T {
  let result!: T;
  flushSync(() => {
    result = fn();
  });
  return result;
}

export function useAgentTools<const Specs extends readonly AgentToolSpec[]>(
  specs: Specs,
  // NoInfer: the specs decide the bindings' types, never the other way round.
  bindings: NoInfer<AgentBindings<Specs>>,
  options: UseAgentToolsOptions = {},
): void {
  const agent = useContext(AgentContext);
  const registry = agent?.registry;
  const pathname = agent?.pathname;
  const enabled = options.enabled ?? true;
  const ready = options.ready ?? true;

  const latest = useRef(bindings as unknown as Record<string, Entry>);
  const specsRef = useRef<readonly AgentToolSpec[]>(specs);
  const readyRef = useRef(ready);
  useLayoutEffect(() => {
    latest.current = bindings as unknown as Record<string, Entry>;
    specsRef.current = specs;
    readyRef.current = ready;
  });

  const names = specs.map((spec) => spec.name).join(",");
  useEffect(() => {
    if (!registry || !enabled) return;
    const removals = specsRef.current.map((spec) =>
      registry.register<unknown>({
        spec,
        execute: (input, ctx) => {
          const entry = latest.current[spec.name];
          const run = typeof entry === "function" ? entry : entry.run;
          return commitNow(() => run(input, { ...ctx, commit: commitNow }));
        },
        needsConfirm: (input) => {
          const entry = latest.current[spec.name];
          return typeof entry === "function" ? true : (entry.needsConfirm?.(input) ?? true);
        },
        confirmation: (input) => {
          const entry = latest.current[spec.name];
          return typeof entry === "function" ? undefined : entry.confirmation?.(input);
        },
        ready: () => readyRef.current,
      }),
    );
    return () => {
      for (const remove of removals) remove();
    };
  }, [registry, names, enabled]);

  useEffect(() => {
    if (!registry || pathname === undefined) return;
    return registry.markSurface(pathname, ready);
  }, [registry, pathname, ready]);
}
