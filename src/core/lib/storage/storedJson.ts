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
 * The value stored under `key`, or null when there is none or it cannot be
 * used. `accept` says whether what parsed is what the caller stores.
 *
 * The copy is made once. A second unreadable value does not replace the first:
 * the first is the library the user had, and the second is at most what they
 * saved since.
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

  const aside = corruptKeyFor(key);
  if (storage.getItem(aside) !== null) return null;

  console.error(`[storage] "${key}" could not be read (${raw.length} characters); keeping it as "${aside}"`, reason);
  try {
    storage.setItem(aside, raw);
  } catch (error) {
    console.error(`[storage] "${key}" could not be kept; the next save will replace it`, error);
  }
  return null;
}
