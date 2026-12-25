/**
 * Keyboard Shortcuts Help
 *
 * Help dialog showing all keyboard shortcuts for the character editor.
 * Uses KeyboardShortcutsModalBase for consistent UI structure.
 *
 * @module components/character-editor/help/KeyboardShortcutsHelp
 */
"use client";

import { useEffect } from "react";
import { KeyboardShortcutsModalBase } from "@/core/components/dialogs/KeyboardShortcutsModalBase";
import { isInputField } from "@/core/hooks/useKeyboardShortcuts";
import { KeyboardShortcut, formatShortcut } from "@/tools/character-editor/hooks/useKeyboardShortcuts";

export interface KeyboardShortcutsHelpProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback to close the modal */
  onClose: () => void;
  /** List of shortcuts to display */
  shortcuts: KeyboardShortcut[];
}

/**
 * Context/group order for display
 */
const CONTEXT_ORDER = ["Editor", "Drawing", "Selection", "Navigation", "View", "Sidebar", "File", "Global"];

/**
 * Get human-readable context label
 */
function getContextLabel(context: string): string {
  // Most contexts are already human-readable
  return context;
}

/**
 * Modal displaying keyboard shortcuts help
 *
 * Uses KeyboardShortcutsModalBase for consistent UI with binary editor.
 */
export function KeyboardShortcutsHelp({ isOpen, onClose, shortcuts }: KeyboardShortcutsHelpProps) {
  // "?" closes the sheet, as its footer says. The page's own "?" cannot: its shortcuts are off while a dialog is open.
  useEffect(() => {
    if (!isOpen) return;
    const closeOnHelpKey = (event: KeyboardEvent) => {
      if (event.key !== "?" || isInputField(event.target)) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", closeOnHelpKey);
    return () => window.removeEventListener("keydown", closeOnHelpKey);
  }, [isOpen, onClose]);

  // Custom tip with Esc hint
  const tipText = (
    <div className="text-center text-xs text-gray-400">
      Press <kbd className="px-1 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-gray-400">Esc</kbd> or{" "}
      <kbd className="px-1 py-0.5 bg-retro-dark border border-retro-grid/50 rounded text-gray-400">?</kbd> to close
    </div>
  );

  return (
    <KeyboardShortcutsModalBase
      isOpen={isOpen}
      onClose={onClose}
      shortcuts={shortcuts}
      getLabel={(s) => s.description}
      formatKey={formatShortcut}
      getGroup={(s) => s.context || "General"}
      getGroupLabel={getContextLabel}
      groupOrder={CONTEXT_ORDER}
      tipText={tipText}
      closeButtonLabel="Close"
      columns={1}
    />
  );
}
