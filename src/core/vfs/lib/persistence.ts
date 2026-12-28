/**
 * Asking the browser to keep the site's storage
 *
 * A browser may clear a site's storage when the device runs short of room,
 * unless it has promised not to. `navigator.storage.persist()` asks for the
 * promise. Chromium answers by itself, from how the site is used; Firefox
 * asks its user in a prompt.
 *
 * The site asked on every load of every page, before anything was saved, and
 * the answer went to the console. It asks once there is something of the
 * user's to keep: the filesystem after its first save has landed, and the
 * storage meter's button, which shows the answer.
 *
 * @module core/vfs/lib/persistence
 */
import { createLogger } from "@/core/lib/log";

const log = createLogger("storage");

/** What came of asking. `unsupported` is a browser that has no such promise to give, or will not be asked. */
export type PersistenceAnswer = "granted" | "refused" | "unsupported";

/**
 * Ask the browser to keep this site's storage. Asks nothing where it is kept
 * already.
 *
 * @param storage the browser's storage manager; injected by tests
 */
export async function requestPersistence(
  storage: Partial<Pick<StorageManager, "persist" | "persisted">> | undefined = typeof navigator === "undefined" ? undefined : navigator.storage,
): Promise<PersistenceAnswer> {
  if (!storage?.persist) return "unsupported";
  try {
    if (storage.persisted && (await storage.persisted())) return "granted";
    if (await storage.persist()) return "granted";
    // The browser's ordinary decision, and nothing the site did wrong: said to whoever asks with ?debug=storage.
    log.debug("persistent storage was not granted: the browser may evict this site's data under storage pressure");
    return "refused";
  } catch (error) {
    // A browser that will not be asked (a private window, site data blocked): dealt with, so a warning.
    log.warn("persistent storage could not be asked for:", error);
    return "unsupported";
  }
}
