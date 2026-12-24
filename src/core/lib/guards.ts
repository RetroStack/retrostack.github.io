/**
 * Type guards
 *
 * Pure, with no reference to `window`: worker bundles and the scripts import it.
 *
 * @module core/lib/guards
 */

/** An object as JSON gives one: not null, and not an array. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
