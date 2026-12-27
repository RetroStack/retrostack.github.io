/**
 * Invalid, on its way into a snapshot and out of it.
 *
 * Invalid is `undefined`, and JSON has none: a key that holds it is dropped
 * and a list entry becomes null, which is High-Z. A snapshot that was
 * written so lost every Invalid pin, bus line and state value, and reopened
 * with whatever a new device starts with in their place. So Invalid is
 * written as a word and read back from it, wherever in a value it stands.
 */

import type { SavedInvalid, SavedSignalValue, SignalValue } from "@/tools/logic/lib/types";

/** Invalid as a snapshot writes it. No pin holds a text, so it can be nothing else. */
export const SAVED_INVALID: SavedInvalid = "<invalid>";

/**
 * How deep a value is looked into. A device's state is a few levels at most;
 * past this a value is left as it comes, so nesting from a file that goes on
 * and on costs a fixed number of calls and no more.
 */
const MAX_DEPTH = 16;

function isPlain(value: object): boolean {
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** A copy of the value with `swap` applied to everything in it that is neither a list nor a plain record. */
function mapped(value: unknown, swap: (leaf: unknown) => unknown, depth: number): unknown {
  if (value === null || typeof value !== "object") return swap(value);
  if (depth >= MAX_DEPTH) return value;
  if (Array.isArray(value)) return value.map((entry) => mapped(entry, swap, depth + 1));
  if (!isPlain(value)) return value;
  // fromEntries defines each key, "__proto__" among them: it sets no prototype.
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, mapped(entry, swap, depth + 1)]));
}

/** The value as a snapshot holds it: every Invalid in it is the word. */
export function savedValue(value: unknown): unknown {
  return mapped(value, (leaf) => (leaf === undefined ? SAVED_INVALID : leaf), 0);
}

/** The value a snapshot held: the word is Invalid again. One that has none of it comes back as it is. */
export function restoredValue(value: unknown): unknown {
  return mapped(value, (leaf) => (leaf === SAVED_INVALID ? undefined : leaf), 0);
}

/** A device's pins as a snapshot holds them. */
export function savedSignals(pins: ReadonlyMap<string, SignalValue>): Record<string, SavedSignalValue> {
  return savedValue(Object.fromEntries(pins)) as Record<string, SavedSignalValue>;
}

/** A device's state as a snapshot holds it. */
export function savedState(state: Record<string, unknown>): Record<string, unknown> {
  return savedValue(state) as Record<string, unknown>;
}

/** A pin's value from a snapshot. */
export function restoredSignal(value: SavedSignalValue): SignalValue {
  return restoredValue(value) as SignalValue;
}
