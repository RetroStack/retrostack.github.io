/**
 * What the Binary ROM Editor says in a toast, where more than one place says
 * it: the pages and the agent's tools take their words from here, so the same
 * thing is said the same way wherever it happens.
 *
 * @module tools/binary-editor/lib/messages
 */

import { storageFailure } from "@/core/lib/storage/storageErrors";

/** A document's name, description or other details were saved, from the library or from the editor. */
export const DETAILS_SAVED = "Document updated";

/** A document that ships with the site was asked to be deleted. */
export const BUILT_IN_NOT_DELETED = "Cannot delete built-in documents";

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
