/**
 * Keyboard Shortcuts Modal
 *
 * Help dialog showing all keyboard shortcuts for the binary editor.
 * Uses KeyboardShortcutsModalBase for consistent UI structure.
 *
 * @module components/binary-editor/modals/KeyboardShortcutsModal
 */
"use client";

import { useCallback } from "react";
import { KeyboardShortcutsModalBase } from "@/components/ui/modals/KeyboardShortcutsModalBase";
import {
  DEFAULT_SHORTCUTS,
  getCategoryLabel,
  type KeyboardShortcut,
} from "@/hooks/binary-editor/useKeyboardShortcuts";
import { formatShortcutDisplay } from "@/hooks/useKeyboardShortcuts";

/**
 * Props for KeyboardShortcutsModal
 */
export interface KeyboardShortcutsModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
}

/**
 * Category order for display
 */
const CATEGORY_ORDER = ["file", "edit", "navigation", "bookmarks", "view", "tools"];

/**
 * Format a shortcut key for display
 */
function formatShortcutKey(shortcut: KeyboardShortcut): string {
  // Map to shared format - binary editor uses 'key' as code (e.g., "KeyZ")
  return formatShortcutDisplay(
    { ...shortcut, code: shortcut.key, key: undefined },
    { useSymbols: false }
  );
}

/**
 * Navigation tips section - specific to binary editor
 */
function NavigationTips() {
  return (
    <div className="pt-4 border-t border-retro-grid/30">
      <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-2">
        Editor Navigation
      </h3>
      <div className="grid gap-2 sm:grid-cols-2 text-sm text-gray-400">
        <div className="flex items-center gap-2">
          <kbd className="px-1.5 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-xs font-mono text-retro-cyan">
            ↑↓←→
          </kbd>
          <span>Move cursor</span>
        </div>
        <div className="flex items-center gap-2">
          <kbd className="px-1.5 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-xs font-mono text-retro-cyan">
            Shift+Arrow
          </kbd>
          <span>Extend selection</span>
        </div>
        <div className="flex items-center gap-2">
          <kbd className="px-1.5 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-xs font-mono text-retro-cyan">
            PgUp/PgDn
          </kbd>
          <span>Page up/down</span>
        </div>
        <div className="flex items-center gap-2">
          <kbd className="px-1.5 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-xs font-mono text-retro-cyan">
            F2 / Enter
          </kbd>
          <span>Edit byte</span>
        </div>
      </div>
    </div>
  );
}

/**
 * KeyboardShortcutsModal Component
 */
export function KeyboardShortcutsModal({
  isOpen,
  onClose,
}: KeyboardShortcutsModalProps) {
  // Filter out duplicate shortcuts (like redoAlt)
  const filterShortcut = useCallback(
    (shortcut: KeyboardShortcut) => !shortcut.id.includes("Alt"),
    []
  );

  return (
    <KeyboardShortcutsModalBase
      isOpen={isOpen}
      onClose={onClose}
      shortcuts={DEFAULT_SHORTCUTS}
      getLabel={(s) => s.label}
      formatKey={formatShortcutKey}
      getGroup={(s) => s.category}
      getGroupLabel={(group) => getCategoryLabel(group as KeyboardShortcut["category"])}
      groupOrder={CATEGORY_ORDER}
      filterShortcut={filterShortcut}
      additionalContent={<NavigationTips />}
    />
  );
}

export default KeyboardShortcutsModal;
