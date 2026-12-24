/**
 * Keyboard Shortcuts Display Component
 *
 * Displays keyboard shortcuts for the character editor in a horizontal layout.
 * Used by EditorPageLayout's statusBarProps.
 *
 * @module tools/character-editor/views/edit/components/KeyboardShortcutsDisplay
 */
"use client";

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
export function KeyboardShortcutsDisplay() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] text-gray-400">
      {CHARACTER_EDITOR_SHORTCUTS.map(({ keys, action }, index) => (
        <div key={index} className="flex items-center gap-1 whitespace-nowrap">
          <span className="text-gray-400">{keys}</span>
          <span className="hidden sm:inline">: {action}</span>
        </div>
      ))}
    </div>
  );
}
