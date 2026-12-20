/**
 * Questions the binary editor asks in the same words from a click and from an
 * agent's call: the edit page and the agent specs both read these.
 */

/** Reset: back to the document as the store holds it. */
export const RESET_TO_LAST_SAVED = {
  title: "Reset to Last Saved?",
  message: "This will discard all unsaved changes and restore the document to its last saved state. This action cannot be undone.",
  confirmLabel: "Reset",
} as const;

/** Opening a file in place of a document that holds unsaved changes. */
export const OPEN_FILE_OVER_CHANGES = {
  title: "Open a file over your changes?",
  message: "The open document has unsaved changes, which are lost, and undo cannot bring them back.",
  confirmLabel: "Open",
} as const;
