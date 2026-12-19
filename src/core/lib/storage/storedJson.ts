/**
 * Reading a tool's JSON out of key-value storage
 *
 * A value that will not parse used to be treated as absent. The caller carried
 * on with an empty list and wrote that list back at its next save, so one bad
 * byte replaced a whole library with whatever was saved next, and nothing was
 * logged. The raw value is now kept under `<key>-corrupt` before anything can
 * overwrite it, where it can still be recovered by hand.
 *
 * @module core/lib/storage/storedJson
 */

import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";

/** Where the unreadable value of `key` is kept. */
export function corruptKeyFor(key: string): string {
  return `${key}-corrupt`;
}

/**
 * Copy `raw` to the key beside `key`, once, and say so. Returns the key it is
 * kept under, or null when this value is not the one kept there.
 *
 * The copy is made once. A second unreadable value does not replace the first:
 * the first is the library the user had, and the second is at most what they
 * saved since.
 */
function keepAside(storage: IKeyValueStorage, key: string, raw: string, reason: unknown): string | null {
  const aside = corruptKeyFor(key);
  const held = storage.getItem(aside);
  if (held !== null) return held === raw ? aside : null;

  console.error(`[storage] "${key}" could not be read (${raw.length} characters); keeping it as "${aside}"`, reason);
  try {
    storage.setItem(aside, raw);
    return aside;
  } catch (error) {
    console.error(`[storage] "${key}" could not be kept; the next save will replace it`, error);
    return null;
  }
}

/**
 * The value stored under `key`, or null when there is none or it cannot be
 * used. `accept` says whether what parsed is what the caller stores.
 */
export function readStoredJson<T>(
  storage: IKeyValueStorage,
  key: string,
  accept: (value: unknown) => value is T,
): T | null {
  const raw = storage.getItem(key);
  if (!raw) return null;

  let reason: unknown = "it is not what this version stores there";
  try {
    const parsed: unknown = JSON.parse(raw);
    if (accept(parsed)) return parsed;
  } catch (error) {
    reason = error;
  }

  keepAside(storage, key, raw, reason);
  return null;
}

export interface StoredList<T> {
  /** The entries that can be used. */
  items: T[];
  /** How many could not; "all" when the value itself is not a list. */
  discarded: number | "all";
  /** Where the whole value is kept as it was, when anything was discarded and it could be kept. */
  keptAs: string | null;
}

/**
 * A stored list, read entry by entry.
 *
 * Checked as a whole, one entry that cannot be used costs every other one:
 * the caller starts from an empty list and its next save writes that over the
 * lot. Here the sound entries are returned, and the value is kept aside as it
 * was whenever anything in it was dropped.
 *
 * @param listIn Where the list is, when the stored value is a record around it.
 */
export function readStoredList<T>(
  storage: IKeyValueStorage,
  key: string,
  acceptItem: (value: unknown) => value is T,
  listIn: (parsed: unknown) => unknown = (parsed) => parsed,
): StoredList<T> {
  const raw = storage.getItem(key);
  if (!raw) return { items: [], discarded: 0, keptAs: null };

  let list: unknown;
  let reason: unknown = "it does not hold a list";
  try {
    list = listIn(JSON.parse(raw));
  } catch (error) {
    reason = error;
  }
  if (!Array.isArray(list)) return { items: [], discarded: "all", keptAs: keepAside(storage, key, raw, reason) };

  const items = list.filter(acceptItem);
  const discarded = list.length - items.length;
  if (discarded === 0) return { items, discarded, keptAs: null };
  return {
    items,
    discarded,
    keptAs: keepAside(storage, key, raw, `${discarded} of ${list.length} entries cannot be used`),
  };
}
