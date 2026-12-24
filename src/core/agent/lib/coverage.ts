/**
 * How a tool proves it serves every feature to agents.
 *
 * Most tools already declare their features somewhere the compiler can see:
 * a union of modals, a shortcut table, a reducer catalogue, a worker
 * protocol. A tool's `lib/agent/coverage.ts` maps every entry of each such
 * catalogue to the agent tool that serves it, or to the reason it is not an
 * agent feature. The maps are `Record`s over the catalogue's own key type,
 * so a feature added to a catalogue without a mapping fails typecheck, and
 * `agentSurfaces.test.ts` checks that every mapping names a tool the tool
 * actually publishes.
 *
 * @module core/agent/lib/coverage
 */

import type { AgentToolSpec } from "@/core/agent/lib/types";

/** How one catalogued feature reaches agents. */
export type AgentCoverage<Name extends string> =
  /** Served by this tool; `op` names the operation when the tool takes several. */
  | { tool: Name; op?: string }
  /** Not an agent feature. The reason is for the next reader, so it must say why. */
  | { excluded: string };

/** One catalogue's features, each mapped to how agents reach it. */
export type AgentCoverageMap<Key extends string, Name extends string> = Readonly<Record<Key, AgentCoverage<Name>>>;

/** A tool's specs, by the route whose page registers them. */
export type AgentSurfaces = Readonly<Record<string, readonly AgentToolSpec[]>>;

/** The names of every tool a tool's surfaces publish, as a union. */
export type SurfaceToolName<S extends AgentSurfaces> = S[keyof S][number]["name"];

/**
 * The names of everything a hook's result or a store can do: its function
 * members. A coverage map keyed by these fails typecheck when one is added
 * and not mapped.
 */
export type ActionsOf<T> = { [K in keyof T]: T[K] extends (...args: never[]) => unknown ? K : never }[keyof T];

export interface CoverageProblem {
  catalogue: string;
  key: string;
  problem: string;
}

/** The shortest exclusion reason accepted: enough for a few words, not "n/a". */
export const MIN_EXCLUSION_REASON = 12;

/**
 * What is wrong with a tool's coverage maps: a mapping to a tool its
 * surfaces do not publish, or an exclusion without a real reason.
 */
export function checkCoverage(
  maps: Readonly<Record<string, Readonly<Record<string, AgentCoverage<string>>>>>,
  published: ReadonlySet<string>,
): CoverageProblem[] {
  const problems: CoverageProblem[] = [];
  for (const [catalogue, map] of Object.entries(maps)) {
    for (const [key, coverage] of Object.entries(map)) {
      if ("tool" in coverage) {
        if (!published.has(coverage.tool)) problems.push({ catalogue, key, problem: `maps to "${coverage.tool}", which no surface publishes` });
      } else if (coverage.excluded.trim().length < MIN_EXCLUSION_REASON) {
        problems.push({ catalogue, key, problem: `excluded without a reason ("${coverage.excluded}")` });
      }
    }
  }
  return problems;
}
