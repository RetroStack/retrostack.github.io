/**
 * Why a storage write failed
 *
 * Every write used to be a bare `try { ... } catch {}`, so a full quota was
 * indistinguishable from success and the user's work vanished silently on the
 * next reload. Writes report what happened instead, and this is the one place
 * that decides what a full store looks like: the tools each had their own
 * answer, and the answers disagreed.
 *
 * Pure, with no reference to `window`: worker bundles import it.
 *
 * @module core/lib/storage/storageErrors
 */

import { errorMessage } from "@/core/lib/errors";
export type StorageErrorKind = "quota" | "unavailable" | "unknown";

export type StorageResult =
  | { ok: true }
  | {
      ok: false;
      kind: StorageErrorKind;
      message: string;
      /** What was caught, for whoever logs the failure: `message` is for the person at the page. */
      cause?: unknown;
    };

export const STORAGE_OK: StorageResult = { ok: true };

/**
 * Browsers disagree on how a full quota surfaces:
 *  - Chrome/Edge throw DOMException "QuotaExceededError" (code 22)
 *  - Firefox throws "NS_ERROR_DOM_QUOTA_REACHED" (code 1014)
 *  - Safari in private mode throws QuotaExceededError on *any* write, even the first
 * and a disabled-site-data setting throws SecurityError instead.
 */
export function classifyStorageError(e: unknown): StorageErrorKind {
  const name = (e as { name?: string } | null)?.name;
  const code = (e as { code?: number } | null)?.code;
  if (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    code === 22 ||
    code === 1014
  ) {
    return "quota";
  }
  if (name === "SecurityError" || name === "InvalidStateError") return "unavailable";
  return "unknown";
}

/** What a full store is called, wherever it is said. */
export const STORAGE_FULL_MESSAGE = "Browser storage is full.";
/** What a store the browser will not open is called. */
export const STORAGE_UNAVAILABLE_MESSAGE = "Browser storage is unavailable (private mode, or site data is blocked).";

export function storageFailure(e: unknown): StorageResult {
  const kind = classifyStorageError(e);
  const message =
    kind === "quota"
      ? STORAGE_FULL_MESSAGE
      : kind === "unavailable"
        ? STORAGE_UNAVAILABLE_MESSAGE
        : errorMessage(e);
  return { ok: false, kind, message, cause: e };
}

/**
 * "Could not <action>: <reason>". The reason is what was thrown says, with a
 * full store or a closed one named as what it is. With nothing to go by, the
 * sentence ends after the action.
 */
export function couldNot(action: string, error?: unknown): string {
  const failure = error === undefined ? null : storageFailure(error);
  const reason = failure && !failure.ok ? failure.message : "";
  return reason ? `Could not ${action}: ${reason}` : `Could not ${action}.`;
}
