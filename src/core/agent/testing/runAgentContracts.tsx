/**
 * The contract every agent surface proves, as Jest tests.
 *
 * A tool's `__tests__/agentContract.test.tsx` calls this once per surface
 * with the component that registers the surface's tools and the cases for
 * each tool: arrange the page, call the tool as an agent would, assert the
 * business result and what the page now shows. The compiler wants at least
 * one case for every spec on the surface. On top of the cases it checks:
 *
 * - the page registers no tool outside its surface, and reports ready;
 * - every destructive tool, declined by the user, leaves the page's state
 *   exactly as it was.
 *
 * Every case renders a fresh page inside `ToastProvider`, as the app does,
 * and an agent context of its own whose confirmations answer as the case
 * says.
 *
 * @module core/agent/testing/runAgentContracts
 */

import { act, render, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { AgentContext } from "@/core/agent/hooks/agentContext";
import { AgentRegistry, type AgentConfirmRequest, type AgentResult } from "@/core/agent/lib/registry";
import type { AgentToolInput, AgentToolSpec } from "@/core/agent/lib/types";
import { ToastProvider } from "@/core/components/toast/ToastProvider";

export interface AgentContractContext {
  registry: AgentRegistry;
  /** Every question put to the user so far, in order: what each asked, and in which words. */
  asked: readonly AgentConfirmRequest[];
  /** Call a tool as an agent would and wait for its result. */
  call(name: string, input?: unknown): Promise<AgentResult>;
}

export interface AgentContractCase<I> {
  /** What the case shows; part of the test's name. */
  name: string;
  input: I;
  /** Put the page in the state the case needs, through the UI or earlier calls. */
  arrange?(ctx: AgentContractContext): void | Promise<void>;
  /** For destructive tools: how the user answers. Defaults to confirming. */
  confirm?: boolean;
  /** Check the business result and the page afterwards. */
  assert(result: AgentResult, ctx: AgentContractContext): void | Promise<void>;
}

type NonEmpty<T> = readonly [T, ...T[]];

/** At least one case for every spec on the surface. */
export type AgentContractCases<Specs extends readonly AgentToolSpec[]> = {
  [S in Specs[number] as S["name"]]: NonEmpty<AgentContractCase<AgentToolInput<S>>>;
};

export interface AgentContract<Specs extends readonly AgentToolSpec[]> {
  /** The route whose page registers these tools, as the app's routes name it. */
  surface: string;
  specs: Specs;
  /** The component that registers the surface's tools. Called once per test. */
  render(): ReactElement;
  /** The page's state that a declined destructive call must leave untouched. */
  snapshot(): unknown | Promise<unknown>;
  cases: NoInfer<AgentContractCases<Specs>>;
  /** How long a call may take before the test gives up. Defaults to 10 s. */
  callTimeoutMs?: number;
}

type AnyCase = AgentContractCase<unknown>;

async function mount<Specs extends readonly AgentToolSpec[]>(contract: AgentContract<Specs>, confirm: boolean) {
  const asked: AgentConfirmRequest[] = [];
  const registry = new AgentRegistry({
    confirm: async (request) => {
      asked.push(request);
      return confirm;
    },
  });
  const view = render(
    <ToastProvider>
      <AgentContext.Provider value={{ registry, pathname: contract.surface }}>{contract.render()}</AgentContext.Provider>
    </ToastProvider>,
  );
  await waitFor(() => expect(registry.isReady(contract.surface)).toBe(true), { timeout: contract.callTimeoutMs ?? 10_000 });
  const ctx: AgentContractContext = {
    registry,
    asked,
    async call(name, input = {}) {
      let pending!: Promise<AgentResult>;
      act(() => {
        pending = registry.call(name, input, { caller: "assistant" });
      });
      let result: AgentResult | undefined;
      void pending.then((value) => (result = value));
      await waitFor(() => expect(result).toBeDefined(), { timeout: contract.callTimeoutMs ?? 10_000 });
      return result as AgentResult;
    },
  };
  return { ctx, view };
}

export function runAgentContracts<const Specs extends readonly AgentToolSpec[]>(contract: AgentContract<Specs>): void {
  const cases = contract.cases as unknown as Record<string, NonEmpty<AnyCase>>;

  describe(`agent tools on ${contract.surface}`, () => {
    it("registers only the surface's tools, and reports ready", async () => {
      const { ctx } = await mount(contract, true);
      const declared = new Set(contract.specs.map((spec) => spec.name));
      expect(ctx.registry.list().filter((spec) => !declared.has(spec.name))).toEqual([]);
      expect(ctx.registry.list().length).toBeGreaterThan(0);
    });

    for (const spec of contract.specs) {
      for (const testCase of cases[spec.name] ?? []) {
        it(`${spec.name}: ${testCase.name}`, async () => {
          const { ctx } = await mount(contract, testCase.confirm ?? true);
          await testCase.arrange?.(ctx);
          const result = await ctx.call(spec.name, testCase.input);
          await testCase.assert(result, ctx);
        });
      }

      if (spec.effect === "destructive") {
        it(`${spec.name}: changes nothing when the user declines`, async () => {
          const [first] = cases[spec.name];
          const { ctx } = await mount(contract, false);
          await first.arrange?.(ctx);
          const before = await contract.snapshot();
          const result = await ctx.call(spec.name, first.input);
          if (!result.ok && result.error.code === "declined") {
            expect(await contract.snapshot()).toEqual(before);
          } else {
            // The binding said nothing would be lost in this state, so no
            // question was asked. A declined case needs an arrangement
            // where something would be.
            throw new Error(`${spec.name}'s first case never asks the user; give it an arrangement where something would be lost`);
          }
        });
      }
    }
  });
}
