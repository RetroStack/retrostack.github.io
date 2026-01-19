/**
 * Editor Footer Component
 *
 * Status bar at the bottom of the character editor showing keyboard shortcuts.
 * The page can provide additional content via the rightSlot prop.
 *
 * @module tools/character-editor/components/editor/EditorFooter
 */
"use client";

import type { ReactNode } from "react";
import { EditorStatusBar } from "@/core/editor/sections/EditorStatusBar";

export interface EditorFooterProps {
  /** Content for the right side of the status bar */
  rightSlot?: ReactNode;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Character editor keyboard shortcuts
 */
const CHARACTER_EDITOR_SHORTCUTS = [
  { keys: "Arrow keys", action: "Navigate" },
  { keys: "Click", action: "Select" },
  { keys: "Shift+Click", action: "Multi-select" },
  { keys: "Del", action: "Delete" },
  { keys: "Ctrl+S", action: "Save" },
  { keys: "Ctrl+Z/Y", action: "Undo/Redo" },
  { keys: "?", action: "Help" },
];

/**
 * Displays keyboard shortcuts in a horizontal layout
 */
function KeyboardShortcutsDisplay() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] text-gray-500">
      {CHARACTER_EDITOR_SHORTCUTS.map(({ keys, action }, index) => (
        <div key={index} className="flex items-center gap-1 whitespace-nowrap">
          <span className="text-gray-400">{keys}</span>
          <span className="hidden sm:inline">: {action}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Footer bar showing keyboard shortcuts for the character editor
 */
export function EditorFooter({ rightSlot, className = "" }: EditorFooterProps) {
  return (
    <EditorStatusBar
      centerSlot={<KeyboardShortcutsDisplay />}
      rightSlot={rightSlot}
      className={className}
    />
  );
}
