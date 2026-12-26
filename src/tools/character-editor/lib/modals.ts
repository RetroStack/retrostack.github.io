/**
 * Character Editor Modal Types
 *
 * Defines all modal keys used in the character editor.
 * Used with useModalManager for type-safe modal state management.
 *
 * @module tools/character-editor/lib/modals
 */

/**
 * All modal keys used in the character editor.
 * These correspond to the various modals that can be opened in the edit view.
 */
export type CharacterEditorModal =
  // Help & Info modals
  | "shortcuts-help"
  | "metadata"
  | "notes"
  // Confirmation dialogs
  | "delete-confirm"
  | "reset-confirm"
  | "clear-history-confirm"
  | "delete-character-confirm"
  | "leave-confirm"
  // Document operations
  | "open-file"
  | "save-as"
  | "duplicate"
  // Character operations
  | "resize"
  | "import"
  | "copy"
  | "reorder"
  | "scale"
  | "hex-paste"
  // Navigation & View modals
  | "goto"
  | "ascii-map"
  | "text-preview"
  | "snapshots"
  | "share"
  // Overlay modals
  | "overlay-search"
  | "similar-characters";
