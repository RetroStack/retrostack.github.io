/**
 * Common Keyboard Shortcuts
 *
 * Shortcut definitions that are commonly used across multiple tools.
 * These can be merged with tool-specific shortcuts using the registry.
 *
 * @module core/lib/keyboardShortcuts/commonShortcuts
 */

import type { ShortcutDefinition } from "./types";
import { createShortcutRegistry } from "./registry";

/**
 * Common file operation shortcuts
 */
export const FILE_SHORTCUTS: readonly ShortcutDefinition[] = [
  { id: "save", key: "s", ctrl: true, label: "Save", category: "file", description: "Save document" },
  { id: "saveAs", key: "s", ctrl: true, shift: true, label: "Save As", category: "file", description: "Save as new document" },
  { id: "export", key: "e", ctrl: true, shift: true, label: "Export", category: "file", description: "Export document" },
];

/**
 * Common edit operation shortcuts
 */
export const EDIT_SHORTCUTS: readonly ShortcutDefinition[] = [
  { id: "undo", key: "z", ctrl: true, label: "Undo", category: "edit", description: "Undo last action" },
  { id: "redo", key: "z", ctrl: true, shift: true, label: "Redo", category: "edit", description: "Redo last undone action" },
  { id: "redoAlt", key: "y", ctrl: true, label: "Redo", category: "edit", description: "Redo (alternate)" },
  { id: "selectAll", key: "a", ctrl: true, label: "Select All", category: "edit", description: "Select all items" },
];

/**
 * Common clipboard shortcuts
 */
export const CLIPBOARD_SHORTCUTS: readonly ShortcutDefinition[] = [
  { id: "cut", key: "x", ctrl: true, label: "Cut", category: "edit", description: "Cut selection" },
  { id: "copy", key: "c", ctrl: true, label: "Copy", category: "edit", description: "Copy selection" },
  { id: "paste", key: "v", ctrl: true, label: "Paste", category: "edit", description: "Paste from clipboard" },
];

/**
 * Common navigation shortcuts
 */
export const NAVIGATION_SHORTCUTS: readonly ShortcutDefinition[] = [
  { id: "goToStart", key: "Home", ctrl: true, label: "Go to Start", category: "navigation", description: "Go to beginning" },
  { id: "goToEnd", key: "End", ctrl: true, label: "Go to End", category: "navigation", description: "Go to end" },
];

/**
 * Common help shortcuts
 */
export const HELP_SHORTCUTS: readonly ShortcutDefinition[] = [
  { id: "showHelp", key: "?", label: "Help", category: "help", description: "Show keyboard shortcuts" },
];

/**
 * All common shortcuts combined
 */
export const COMMON_SHORTCUTS: readonly ShortcutDefinition[] = [
  ...FILE_SHORTCUTS,
  ...EDIT_SHORTCUTS,
  ...CLIPBOARD_SHORTCUTS,
  ...NAVIGATION_SHORTCUTS,
  ...HELP_SHORTCUTS,
];

/**
 * Registry for common shortcuts
 */
export const commonShortcutsRegistry = createShortcutRegistry(COMMON_SHORTCUTS);
