/**
 * Questions the binary editor asks in the same words from a click and from an
 * agent's call: the edit page and the agent specs both read these.
 */

/** Opening a file in place of a document that holds unsaved changes. */
export const OPEN_FILE_OVER_CHANGES = {
  title: "Open a file over your changes?",
  message: "The open document has unsaved changes, which are lost, and undo cannot bring them back.",
  confirmLabel: "Open",
} as const;
