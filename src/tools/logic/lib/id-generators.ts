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

/**
 * The largest number an id may have, or a counter start from.
 *
 * Past 2^53 a number has no next: 1e20 + 1 is 1e20, so the id made from the
 * "next" number is the one it was counted from, and every new wire took the
 * place of the last. The limit stops short of that by 2^32, which is the
 * room a session has to count on in.
 */
export const MAX_ID_NUMBER = Number.MAX_SAFE_INTEGER - 2 ** 32;

/** Whether `value` is a number an id can have and a counter can count on from: whole, not negative, and within MAX_ID_NUMBER. */
export function isIdNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_ID_NUMBER;
}

/** The id of a kind's `number`th entity: its prefix and the number, as `W3`. */
export function formatId<Prefix extends string>(prefix: Prefix, number: number): `${Prefix}${number}` {
  return `${prefix}${number}`;
}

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
  // A number that cannot be counted on from is passed over, in an id and in
  // the stored counter alike; the file readers refuse both.
  for (const id of ids) {
    const n = parseIdNumber(id, prefix);
    if (n !== null && isIdNumber(n) && n + 1 > next) next = n + 1;
  }
  if (isIdNumber(stored) && stored > next) {
    next = stored;
  }
  return next;
}
