/**
 * Keyboard Shortcuts Help Modal for Binary Editor
 *
 * Displays the bound keyboard shortcuts grouped by category.
 * Uses KeyboardShortcutsModalBase for consistent UI structure.
 *
 * @module components/binary-editor/help/KeyboardShortcutsHelp
 */
"use client";

import { KeyboardShortcutsModalBase } from "@/core/components/dialogs/KeyboardShortcutsModalBase";
import { type KeyboardShortcut, getCategoryLabel } from "@/tools/binary-editor/hooks/useKeyboardShortcuts";

export interface KeyboardShortcutsHelpProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback to close the modal */
  onClose: () => void;
  /** List of shortcuts to display */
  shortcuts: KeyboardShortcut[];
  /** Function to format shortcut for display */
  formatShortcut: (shortcut: KeyboardShortcut) => string;
}

/**
 * Category order for display
 */
const CATEGORY_ORDER = ["file", "edit", "navigation", "bookmarks", "view", "tools"];

/**
 * Modal displaying keyboard shortcuts help
 */
export function KeyboardShortcutsHelp({ isOpen, onClose, shortcuts, formatShortcut }: KeyboardShortcutsHelpProps) {
  const tipText = (
    <div className="text-center text-xs text-gray-400">
      Press <kbd className="px-1 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-gray-400">Esc</kbd> to
      close
    </div>
  );

  return (
    <KeyboardShortcutsModalBase
      isOpen={isOpen}
      onClose={onClose}
      shortcuts={shortcuts}
      getLabel={(s) => s.description || s.label}
      formatKey={formatShortcut}
      getGroup={(s) => s.category || "other"}
      getGroupLabel={(group) => getCategoryLabel(group as KeyboardShortcut["category"])}
      groupOrder={CATEGORY_ORDER}
      tipText={tipText}
      closeButtonLabel="Close"
      columns={1}
    />
  );
}
