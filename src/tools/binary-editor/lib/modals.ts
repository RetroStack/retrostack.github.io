/**
 * The dialogs the Binary ROM Editor's editor page opens, as one catalogue so
 * the agent coverage map sees a new one.
 *
 * @module tools/binary-editor/lib/modals
 */

export type BinaryEditorModal =
  | "snapshots"
  | "share"
  | "clearHistory"
  | "metadata"
  | "keyboardShortcuts"
  | "deleteConfirm"
  | "resetConfirm"
  | "saveAs"
  | "search"
  | "goToOffset"
  | "checksum";
