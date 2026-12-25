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
