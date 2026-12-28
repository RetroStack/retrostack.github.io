/**
 * What the Character ROM Editor says, where more than one place says it: the
 * pages, the hooks and the agent's tools take their words from here, so the
 * same thing is said the same way wherever it happens.
 *
 * A failure is "Could not <action>", with the reason after it where there is
 * one (`couldNot`). A save that worked names what it saved.
 *
 * @module tools/character-editor/lib/messages
 */

import type { AgentConfirmation } from "@/core/agent/lib/types";
import { couldNot } from "@/core/lib/storage/storageErrors";
import { formatCount, pluralOf } from "@/core/lib/utils/formatting";

/** A set was to be added, imported or saved with no name. */
export const NAME_REQUIRED = "A character set needs a name.";

/** A save that failed with nothing to say why: the reason, where there is one, is given in its place. */
export const SET_NOT_SAVED = couldNot("save the character set");

/** A delete that failed, from the library and from the editor. */
export const SET_NOT_DELETED = couldNot("delete the character set");

/**
 * A built-in set was to be saved over. One sentence for the toast, the badge
 * and the disabled Save: it names the action as the toolbar does.
 */
/** Save, on a set whose file was locked in Files after it was opened. Save As follows. */
export const SET_FILE_LOCKED = "This set is locked in Files, so it cannot be saved over. Save it under another name, or unlock it there.";
/** Save, on a set whose file was deleted after it was opened. Save As follows. */
export const SET_FILE_GONE = "This set's file is no longer in Files. Save it under a name to keep your changes.";

export const BUILT_IN_READ_ONLY = "Built-in sets are read-only. Use Save Set As to create a copy you can edit.";

/** A set's name, description and other details were saved. The dialog is Edit Metadata, so they are its metadata. */
export const METADATA_SAVED = "Metadata updated";

/** A list of sets to pick from with nothing in it: nothing matches the search, or there is nothing to list. */
export const noSetsLine = (searching: boolean) => (searching ? "No character sets match your search" : "No character sets available");

/**
 * Reset and Clear History, as they are asked. The page's dialog and the
 * agent's are given the same object, so the two cannot drift apart.
 */
export const RESET_QUESTION: AgentConfirmation = {
  title: "Reset to Last Saved?",
  message: "Every unsaved change and the history are discarded, and undo cannot bring them back.",
  confirmLabel: "Reset",
};
export const CLEAR_HISTORY_QUESTION: AgentConfirmation = {
  title: "Clear History?",
  message: "Undo and redo will have nothing to go back to.",
  confirmLabel: "Clear History",
};

/** The browser gave no 2D canvas, for an export to draw on or an image to be read from. */
export const NO_CANVAS = "Could not create a canvas to draw on.";

/** A size or a count typed outside what its field takes. The field keeps its value, and this says why. */
export const rangeHint = (what: string, least: number, most: number, unit: string) => `${what} takes ${least}–${most} ${unit}.`;

/** An image with more cells than an import takes: the cells past the limit are not read. */
export const cellsSkipped = (skipped: number, limit: number) =>
  `${formatCount(skipped, "cell")} past the first ${limit} ${pluralOf(skipped, "is", "are")} not imported: an image import takes ${limit} characters at most.`;

/** Characters were added to the set, from another set or from pasted text. */
export const imported = (count: number) => `Imported ${formatCount(count, "character")}`;

/** Copy From wrote one character over the selected ones. */
export const copiedInto = (targets: number) => `Copied into ${formatCount(targets, "character")}`;

/** Reorder was confirmed. */
export const REORDERED = "Characters reordered";

/** Resize was confirmed: the size every character of the set now has. */
export const resized = (width: number, height: number) => `Resized to ${width}×${height}`;

/** Scale was confirmed, on the selected characters. */
export const scaled = (count: number) => `Scaled ${formatCount(count, "character")}`;

/** A note's deletion was confirmed, and it is gone. */
export const NOTE_DELETED = "Note deleted";

/** A save that worked, by the name of what was saved. */
export const saved = (name: string) => `Saved "${name}"`;

/** What is said of a snapshot. */
export const SNAPSHOT = {
  saved: "Snapshot saved",
  deleted: "Snapshot deleted",
  notSaved: couldNot("save the snapshot"),
  notDeleted: couldNot("delete the snapshot"),
  notRenamed: couldNot("rename the snapshot"),
} as const;
