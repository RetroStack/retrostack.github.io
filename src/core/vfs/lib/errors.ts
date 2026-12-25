/**
 * Filesystem error vocabulary
 *
 * Every refusal the filesystem makes carries a code, so callers branch on
 * `error.code` rather than matching message text. `describeVfsError` turns a
 * refusal into the sentence a person is shown; the codes themselves are here
 * because both implementations and every adapter need them.
 *
 * @module core/vfs/lib/errors
 */

import { classifyStorageError, STORAGE_FULL_MESSAGE, STORAGE_UNAVAILABLE_MESSAGE } from "@/core/lib/storage/storageErrors";

/**
 * Why an operation was refused.
 *
 * - `NOT_FOUND` - no node at that path or id.
 * - `NOT_A_FOLDER` / `NOT_A_FILE` - the node exists but is the wrong kind.
 * - `EXISTS` - a sibling already holds that name and the caller did not ask to
 *   replace it.
 * - `READ_ONLY` - bundled content. No write will ever succeed; offer a copy.
 * - `LOCKED` - the user's own overwrite guard. Clearing it is one toggle.
 * - `INVALID_NAME` / `INVALID_PATH` - rejected before anything was written.
 * - `FOLDER_NOT_EMPTY` - delete without `recursive`.
 * - `CYCLE` - moving a folder inside itself.
 * - `QUOTA_EXCEEDED` - the browser refused the write. Nothing was stored.
 * - `UNAVAILABLE` - there is no usable IndexedDB at all.
 * - `BLOCKED` - another tab holds the database at an older version. Nothing is
 *   wrong with the data; closing the other tabs and reloading clears it.
 * - `IO` - anything else the database reported.
 */
export type VfsErrorCode =
  | "NOT_FOUND"
  | "NOT_A_FOLDER"
  | "NOT_A_FILE"
  | "EXISTS"
  | "READ_ONLY"
  | "LOCKED"
  | "INVALID_NAME"
  | "INVALID_PATH"
  | "FOLDER_NOT_EMPTY"
  | "CYCLE"
  | "QUOTA_EXCEEDED"
  | "UNAVAILABLE"
  | "BLOCKED"
  | "IO";

/** A refusal from the filesystem, carrying the code callers branch on. */
export class VfsError extends Error {
  override readonly name = "VfsError";

  constructor(
    readonly code: VfsErrorCode,
    message: string,
    /** The path or id the operation was aimed at, when there is one. */
    readonly target?: string,
    override readonly cause?: unknown,
  ) {
    super(message);
  }
}

/** Narrow an unknown error to a VfsError, optionally to one specific code. */
export function isVfsError(error: unknown, code?: VfsErrorCode): error is VfsError {
  if (!(error instanceof VfsError)) return false;
  return code === undefined || error.code === code;
}

/**
 * Translate a DOMException raised by IndexedDB into the filesystem vocabulary.
 *
 * Corruption is deliberately *not* handled here - it is reported to
 * `sharedDatabaseCorruption` by the caller that owns the connection, because
 * that manager drives a dialog and must fire once per failure, not once per
 * translated error.
 */
export function codeForDomException(error: unknown): VfsErrorCode {
  if (!(error instanceof Error)) return "IO";
  // One answer, shared with every other store, to what a full disk looks like.
  if (classifyStorageError(error) === "quota") return "QUOTA_EXCEEDED";
  switch (error.name) {
    case "ConstraintError":
      return "EXISTS";
    case "NotFoundError":
      return "NOT_FOUND";
    default:
      return "IO";
  }
}


/** What to do about a lock, said once wherever a lock refuses. */
const UNLOCK_STEP = "Unlock it in Files to change it.";

/**
 * A refusal as the sentence a person is shown, with what to do next where
 * there is something to do.
 *
 * The filesystem's own message is right for a refusal it worded itself: it
 * names the path. It is wrong in three cases, and this is where they are put
 * right: a file looked up by id (the message quotes an id nobody has seen),
 * a database error (the message is the browser's), and a lock (the message
 * stops at "is locked").
 *
 * `fallback` says what could not be done, for an error that is not a
 * filesystem refusal or that the database gave no usable reason for.
 */
export function describeVfsError(error: unknown, fallback: string): string {
  if (!isVfsError(error)) return fallback;
  switch (error.code) {
    case "NOT_FOUND":
      // A path is absolute; anything else in `target` is an id.
      return error.target?.startsWith("/") ? error.message : "That file no longer exists.";
    case "LOCKED":
      return error.message.includes(UNLOCK_STEP) ? error.message : `${error.message} ${UNLOCK_STEP}`;
    case "QUOTA_EXCEEDED":
      return `${STORAGE_FULL_MESSAGE} Free some space, then try again.`;
    case "UNAVAILABLE":
      return STORAGE_UNAVAILABLE_MESSAGE;
    case "BLOCKED":
      return "RetroStack is open in another tab on an older version. Close the other tabs, then reload this one.";
    case "IO":
      return fallback;
    default:
      return error.message;
  }
}

/**
 * Log the cause of a failure where it is turned into a fixed sentence, unless
 * it is a refusal of the file system's own. Those (no such file, a name in
 * use, a locked file) are for the user to act on and say so themselves; any
 * other cause is a fault, and the sentence shown does not carry it.
 */
export function logUnexpectedCause(log: { error(message: string, ...details: unknown[]): void }, what: string, cause: unknown): void {
  if (!isVfsError(cause)) log.error(`${what}:`, cause);
}
