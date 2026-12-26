/**
 * The IDE's storage under the names it had as a standalone app, moved to the
 * site's own.
 *
 * A browser that used the IDE before the names changed holds its programs,
 * projects, settings and layouts under `retro-asm-ide:`. Each of those keys is
 * moved to the same name under `retrostack-ide-` the first time anything of
 * the IDE's is read or written in a page load, so that no reader has to know
 * the old names. Every read and write of the IDE's keys goes through
 * `ideStorage()` for that reason.
 *
 * Moved, not copied: programs and projects can be most of what a browser
 * allows a site, and there is not room for them twice. Where this build has
 * already written the new name, both are left as they are: an older build
 * still open in another tab goes on writing the old names, and nothing says
 * which of the two is the later.
 *
 * The ROM database keeps its name. An IndexedDB database cannot be renamed.
 *
 * @module tools/ide/lib/storage/adoption
 */

import { createLogger } from "@/core/lib/log";
import { IDE_LEGACY_STORAGE_PREFIX, IDE_STORAGE_PREFIX } from "@/tools/ide/lib/storage/keys";

const log = createLogger("ide");

let adopted = false;

/**
 * The browser's store, for the IDE's keys. Throws where the browser refuses
 * storage, as `localStorage` itself does: every caller already expects that.
 */
export function ideStorage(): Storage {
  const storage = localStorage;
  if (!adopted) {
    adopted = true;
    adoptLegacyKeys(storage);
  }
  return storage;
}

/** For tests: the next use of the store looks for the old names again, as the next page load does. */
export function resetIdeStorageAdoption(): void {
  adopted = false;
}

/**
 * Move every key under the old prefix to the same name under the new one.
 * Never throws: a key that cannot be moved stays where it is, and the next
 * page load tries again.
 */
export function adoptLegacyKeys(storage: Storage): void {
  const legacy: string[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(IDE_LEGACY_STORAGE_PREFIX)) legacy.push(key);
    }
  } catch {
    return;
  }
  for (const from of legacy) {
    const to = IDE_STORAGE_PREFIX + from.slice(IDE_LEGACY_STORAGE_PREFIX.length);
    try {
      const value = storage.getItem(from);
      if (value === null || storage.getItem(to) !== null) continue;
      move(storage, from, to, value);
    } catch (e) {
      log.error(`what is stored at ${from} could not be moved to ${to}, and stays where it is`, e);
    }
  }
}

function move(storage: Storage, from: string, to: string, value: string): void {
  try {
    storage.setItem(to, value);
  } catch {
    // No room for it twice. The old one makes way, and is put back if the new one still does not fit.
    storage.removeItem(from);
    try {
      storage.setItem(to, value);
    } catch (e) {
      storage.setItem(from, value);
      throw e;
    }
    return;
  }
  storage.removeItem(from);
}
