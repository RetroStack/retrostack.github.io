/**
 * Keyboard Shortcuts Modal
 *
 * Help dialog showing all keyboard shortcuts for the binary editor.
 *
 * @module app/tools/binary-rom-editor/modals/KeyboardShortcutsModal
 */
"use client";

import { memo, useMemo } from "react";
import { Modal, ModalHeader } from "@/components/ui/Modal";
import {
  DEFAULT_SHORTCUTS,
  getCategoryLabel,
  type KeyboardShortcut,
} from "@/hooks/binary-editor/useKeyboardShortcuts";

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
 * Format a shortcut key for display
 */
function formatShortcutKey(shortcut: KeyboardShortcut): string {
  const isMac =
    typeof navigator !== "undefined" && navigator.platform.includes("Mac");
  const parts: string[] = [];

  if (shortcut.ctrl) {
    parts.push(isMac ? "\u2318" : "Ctrl");
  }
  if (shortcut.alt) {
    parts.push(isMac ? "\u2325" : "Alt");
  }
  if (shortcut.shift) {
    parts.push(isMac ? "\u21E7" : "Shift");
  }

  // Format the key
  let keyLabel = shortcut.key;
  if (keyLabel.startsWith("Key")) {
    keyLabel = keyLabel.slice(3);
  } else if (keyLabel.startsWith("Digit")) {
    keyLabel = keyLabel.slice(5);
  } else {
    const keyMap: Record<string, string> = {
      ArrowUp: "\u2191",
      ArrowDown: "\u2193",
      ArrowLeft: "\u2190",
      ArrowRight: "\u2192",
      Delete: "Del",
      Backspace: "\u232B",
      Enter: "\u21B5",
      Escape: "Esc",
      Home: "Home",
      End: "End",
      PageUp: "PgUp",
      PageDown: "PgDn",
    };
    keyLabel = keyMap[keyLabel] || keyLabel;
  }

  parts.push(keyLabel);
  return parts.join("+");
}

/**
 * Shortcut row component
 */
const ShortcutRow = memo(function ShortcutRow({
  shortcut,
}: {
  shortcut: KeyboardShortcut;
}) {
  const keyString = formatShortcutKey(shortcut);

  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-sm text-gray-300">{shortcut.label}</span>
      <kbd className="px-2 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-xs font-mono text-retro-cyan">
        {keyString}
      </kbd>
    </div>
  );
});

/**
 * Shortcut category section
 */
const CategorySection = memo(function CategorySection({
  category,
  shortcuts,
}: {
  category: string;
  shortcuts: KeyboardShortcut[];
}) {
  return (
    <div>
      <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-2 pb-1 border-b border-retro-grid/30">
        {getCategoryLabel(category as KeyboardShortcut["category"])}
      </h3>
      <div className="space-y-1">
        {shortcuts.map((shortcut) => (
          <ShortcutRow key={shortcut.id} shortcut={shortcut} />
        ))}
      </div>
    </div>
  );
});

/**
 * KeyboardShortcutsModal Component
 */
export function KeyboardShortcutsModal({
  isOpen,
  onClose,
}: KeyboardShortcutsModalProps) {
  // Group shortcuts by category
  const shortcutsByCategory = useMemo(() => {
    const groups: Record<string, KeyboardShortcut[]> = {};

    // Filter out duplicate shortcuts (like redoAlt)
    const uniqueShortcuts = DEFAULT_SHORTCUTS.filter(
      (s) => !s.id.includes("Alt")
    );

    for (const shortcut of uniqueShortcuts) {
      if (!groups[shortcut.category]) {
        groups[shortcut.category] = [];
      }
      groups[shortcut.category].push(shortcut);
    }
    return groups;
  }, []);

  // Category order
  const categoryOrder = ["file", "edit", "navigation", "bookmarks", "view", "tools"];

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">Keyboard Shortcuts</h2>
      </ModalHeader>
      <div className="p-4 space-y-6 max-h-[60vh] overflow-y-auto">
        {/* Tip */}
        <div className="flex items-start gap-2 p-3 bg-retro-cyan/10 border border-retro-cyan/30 rounded-lg">
          <svg
            className="w-5 h-5 text-retro-cyan flex-shrink-0 mt-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <div className="text-sm text-gray-300">
            <span className="font-medium text-retro-cyan">Tip:</span> Press{" "}
            <kbd className="px-1.5 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-xs font-mono">
              ?
            </kbd>{" "}
            anytime to show this help.
          </div>
        </div>

        {/* Categories */}
        <div className="grid gap-6 sm:grid-cols-2">
          {categoryOrder.map(
            (category) =>
              shortcutsByCategory[category] && (
                <CategorySection
                  key={category}
                  category={category}
                  shortcuts={shortcutsByCategory[category]}
                />
              )
          )}
        </div>

        {/* Navigation tips */}
        <div className="pt-4 border-t border-retro-grid/30">
          <h3 className="text-xs text-gray-400 uppercase tracking-wider mb-2">
            Editor Navigation
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 text-sm text-gray-400">
            <div className="flex items-center gap-2">
              <kbd className="px-1.5 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-xs font-mono text-retro-cyan">
                \u2191\u2193\u2190\u2192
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
      </div>

      {/* Footer */}
      <div className="flex justify-end px-4 py-3 border-t border-retro-grid/30">
        <button
          onClick={onClose}
          className="px-4 py-2 text-sm text-white bg-retro-pink hover:bg-retro-pink/80 rounded transition-colors"
        >
          Got it
        </button>
      </div>
    </Modal>
  );
}

export default KeyboardShortcutsModal;
