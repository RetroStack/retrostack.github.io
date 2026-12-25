/**
 * What is said after acting on an item of a library, or of Files: the event
 * first, then the item by its name in quotes. The library pages, their agent
 * tools and Files each had their own words: "Character set deleted" here,
 * "Deleted song.json" there.
 *
 * @module core/library/lib/messages
 */

import { deleteQuestion } from "@/core/agent/lib/confirmText";
import { couldNot } from "@/core/lib/storage/storageErrors";
import { formatCount } from "@/core/lib/utils/formatting";
import { describeVfsError, isVfsError } from "@/core/vfs/lib/errors";

export const ITEM_MESSAGES = {
  deleted: (name: string) => `Deleted "${name}"`,
  /** Several at once, counted: "Deleted 3 songs". */
  deletedMany: (count: number, singular: string, plural?: string) => `Deleted ${formatCount(count, singular, plural)}`,
  renamedTo: (name: string) => `Renamed to "${name}"`,
  duplicated: (name: string) => `Duplicated "${name}"`,
  created: (name: string) => `Created "${name}"`,
  downloaded: (name: string) => `Downloaded "${name}"`,
} as const;

/**
 * What deleting from a library asks, in the page's dialog (which passes
 * `plainQuote`) and in an agent's question alike. Said of one item or of
 * several: the agent tools said of one that undo "cannot bring them back".
 */
export function deleteItemsQuestion(names: readonly string[], plural: string, quote?: (name: string) => string) {
  return deleteQuestion(names, plural, `removed from this browser, and undo cannot bring ${names.length === 1 ? "it" : "them"} back.`, quote);
}

/**
 * "Could not <action>: <reason>", for an action on an item. A refusal of the
 * file system's, thrown or carried as the cause of what was thrown, is said
 * as Files says it (a locked file with how to unlock it, a full store as
 * that); anything else as `couldNot` says it. With no reason worth showing,
 * the sentence ends after the action.
 */
export function couldNotItem(action: string, error: unknown): string {
  const cause = (error as { cause?: unknown } | null)?.cause;
  const refusal = isVfsError(error) ? error : isVfsError(cause) ? cause : null;
  if (!refusal) return couldNot(action, error);
  const reason = describeVfsError(refusal, "");
  return reason ? `Could not ${action}: ${reason}` : `Could not ${action}.`;
}
