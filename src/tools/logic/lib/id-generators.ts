/**
 * Sequential id allocation for schematic entities.
 *
 * Ids are a prefix plus a number - W0, J3, R12, G1, D7. The counter for each
 * kind has to be derived from the ids actually in use, never from how many
 * there are: after a deletion the numbers are sparse, so a count collides with
 * a live id and Map.set silently overwrites it. Create W0, W1, W2, delete W0,
 * and a size-based counter hands out W2 again - one wire quietly replaces
 * another.
 */

/** Extract the numeric suffix of an id, or null if it does not match. */
export function parseIdNumber(id: string, prefix: string): number | null {
  if (!id.startsWith(prefix)) return null;
  const rest = id.slice(prefix.length);
  if (!/^\d+$/.test(rest)) return null;
  return Number.parseInt(rest, 10);
}

/**
 * The next free number for a family of ids.
 *
 * Takes the highest suffix in use plus one, and never goes below a counter
 * carried in the file - a saved counter can legitimately be ahead of the ids
 * present if the highest-numbered entity was deleted before saving.
 */
export function nextIdFrom(
  ids: Iterable<string>,
  prefix: string,
  stored?: unknown
): number {
  let next = 0;
  for (const id of ids) {
    const n = parseIdNumber(id, prefix);
    if (n !== null && n + 1 > next) next = n + 1;
  }
  if (typeof stored === "number" && Number.isFinite(stored) && stored > next) {
    next = Math.floor(stored);
  }
  return next;
}
