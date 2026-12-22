/**
 * Why a library item that is locked in Files is not renamed or deleted.
 *
 * Files lets a file be locked, and the file system then refuses to rename
 * or delete it. The libraries asked "Delete?" all the same and failed after
 * the answer. They say this instead, before anything is asked or changed.
 */
export function lockedItemReason(name: string): string {
  return `"${name}" is locked. Unlock it in Files first.`;
}

/** The short form, for a control that is disabled because of the lock. */
export const LOCKED_ITEM_HINT = "Locked in Files: unlock it there first";
