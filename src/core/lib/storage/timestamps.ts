/**
 * Stored timestamp normalisation
 *
 * Every write path stores `Date.now()` epoch milliseconds, but records written
 * by earlier builds of the binary editor carry ISO-8601 strings in the same
 * fields - so its `updatedAt` index held both key types. Reads normalise
 * through here so callers only ever see numbers.
 *
 * @module core/lib/storage/timestamps
 */

/** Epoch milliseconds from a stored timestamp, or `fallback` when it is absent or unreadable. */
export function toEpochMs(value: unknown, fallback: number = Date.now()): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallback;
}
