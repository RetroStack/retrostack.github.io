/**
 * Agent lookups
 *
 * What a binding does with the id or name an agent gives it, and with the
 * entry an action has just made. Each tool's bindings wrote these out for
 * themselves, with the same messages.
 *
 * @module core/agent/lib/lookup
 */
import { AgentToolError, type AgentCallContext } from "@/core/agent/lib/registry";

export interface LookupWords<T> {
  id: (item: T) => string;
  name: (item: T) => string;
  /** The noun for one of them, as "No <one> has the id or name …" uses it: "character set" */
  one: string;
  /** The noun for several, as "2 <many> are named …" uses it: "sets" */
  many: string;
  /** The tool that lists them, named in the not-found message */
  listTool: string;
  /** The whole not-found message, where a tool words it its own way */
  missing?: (ref: string) => string;
}

/**
 * An item by its id, or by its exact name when one item has it. A name is
 * matched whatever its case and the spaces around it. Several items of that
 * name are an invalid input, answered with their ids; none is not-found.
 */
export function resolveByIdOrName<T>(items: readonly T[], ref: string, words: LookupWords<T>): T {
  const byId = items.find((item) => words.id(item) === ref);
  if (byId) return byId;
  const wanted = ref.trim().toLowerCase();
  const named = items.filter((item) => words.name(item).trim().toLowerCase() === wanted);
  if (named.length === 1) return named[0]!;
  if (named.length > 1) {
    throw new AgentToolError("invalid-input", `${named.length} ${words.many} are named "${ref}"; give one of their ids: ${named.map(words.id).join(", ")}.`);
  }
  throw new AgentToolError("not-found", words.missing?.(ref) ?? `No ${words.one} has the id or name "${ref}" (see ${words.listTool}).`);
}

/** What the lookup gives, or null where it refuses: for a caller that only asks whether there is one. */
export function orNull<T>(lookup: () => T): T | null {
  try {
    return lookup();
  } catch {
    return null;
  }
}

/**
 * Watch a list for the entry an action is about to add. Call it before the
 * action; what it returns then waits for the entry that was not there, and
 * gives it. By id, since an older entry may have the new one's name.
 */
export function watchForNewEntry<T extends { id: string }>(read: () => readonly T[]) {
  const before = new Set(read().map((entry) => entry.id));
  const added = () => read().find((entry) => !before.has(entry.id));
  return async (ctx: Pick<AgentCallContext, "waitFor">, what: string): Promise<T> => {
    await ctx.waitFor(() => added() !== undefined, { what });
    return added()!;
  };
}
