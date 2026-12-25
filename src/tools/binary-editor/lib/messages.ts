/**
 * What the Binary ROM Editor says in a toast, where more than one place says
 * it: the pages and the agent's tools take their words from here, so the same
 * thing is said the same way wherever it happens. A failure is said with
 * `couldNot`, which the editors share (`@/core/lib/storage/storageErrors`).
 *
 * @module tools/binary-editor/lib/messages
 */

/** The way back to the document library, from every page that has one. */
export const BACK_TO_LIBRARY = "Back to Library";

/** A document's name, description or other details were saved, from the library or from the editor. */
export const DETAILS_SAVED = "Document updated";

/** A document that ships with the site was asked to be deleted. */
export const BUILT_IN_NOT_DELETED = "Cannot delete built-in documents";
