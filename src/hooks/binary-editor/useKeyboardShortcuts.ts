/**
 * Keyboard Shortcuts Hook for Binary Editor
 *
 * Provides keyboard shortcut handling for the binary editor.
 * Shortcuts are grouped by function:
 * - File: Open, Save, Export
 * - Edit: Undo, Redo, Cut, Copy, Paste, Select All
 * - Navigation: Go to offset, Search, Next/Prev match
 * - Bookmarks: Toggle, Next, Previous
 * - View: Display modes, Zoom
 *
 * @module hooks/binary-editor/useKeyboardShortcuts
 */
"use client";

import { useEffect, useCallback, useMemo } from "react";

/**
 * Keyboard shortcut definition
 */
export interface KeyboardShortcut {
  /** Unique identifier */
  id: string;
  /** Display label */
  label: string;
  /** Key code (e.g., "KeyS", "KeyZ") */
  key: string;
  /** Requires Ctrl/Cmd key */
  ctrl?: boolean;
  /** Requires Shift key */
  shift?: boolean;
  /** Requires Alt key */
  alt?: boolean;
  /** Description for help */
  description?: string;
  /** Category for grouping */
  category: "file" | "edit" | "navigation" | "bookmarks" | "view" | "tools";
}

/**
 * Shortcut handlers map
 */
export type ShortcutHandlers = Partial<Record<string, () => void>>;

/**
 * Default keyboard shortcuts
 */
export const DEFAULT_SHORTCUTS: KeyboardShortcut[] = [
  // File operations
  { id: "open", label: "Open", key: "KeyO", ctrl: true, category: "file", description: "Open a file" },
  { id: "save", label: "Save", key: "KeyS", ctrl: true, category: "file", description: "Save document" },
  { id: "saveAs", label: "Save As", key: "KeyS", ctrl: true, shift: true, category: "file", description: "Save as new document" },
  { id: "export", label: "Export", key: "KeyE", ctrl: true, shift: true, category: "file", description: "Export to file" },

  // Edit operations
  { id: "undo", label: "Undo", key: "KeyZ", ctrl: true, category: "edit", description: "Undo last action" },
  { id: "redo", label: "Redo", key: "KeyY", ctrl: true, category: "edit", description: "Redo last undone action" },
  { id: "redoAlt", label: "Redo", key: "KeyZ", ctrl: true, shift: true, category: "edit", description: "Redo (alternate)" },
  { id: "cut", label: "Cut", key: "KeyX", ctrl: true, category: "edit", description: "Cut selection" },
  { id: "copy", label: "Copy", key: "KeyC", ctrl: true, category: "edit", description: "Copy selection" },
  { id: "paste", label: "Paste", key: "KeyV", ctrl: true, category: "edit", description: "Paste" },
  { id: "pasteInsert", label: "Paste Insert", key: "KeyV", ctrl: true, shift: true, category: "edit", description: "Paste and insert" },
  { id: "selectAll", label: "Select All", key: "KeyA", ctrl: true, category: "edit", description: "Select all bytes" },
  { id: "delete", label: "Delete", key: "Delete", category: "edit", description: "Delete selection" },

  // Navigation
  { id: "goToOffset", label: "Go to Offset", key: "KeyG", ctrl: true, category: "navigation", description: "Jump to offset" },
  { id: "search", label: "Search", key: "KeyF", ctrl: true, category: "navigation", description: "Find pattern" },
  { id: "findNext", label: "Find Next", key: "F3", category: "navigation", description: "Next match" },
  { id: "findPrev", label: "Find Previous", key: "F3", shift: true, category: "navigation", description: "Previous match" },
  { id: "goToStart", label: "Go to Start", key: "Home", ctrl: true, category: "navigation", description: "Go to start" },
  { id: "goToEnd", label: "Go to End", key: "End", ctrl: true, category: "navigation", description: "Go to end" },

  // Bookmarks
  { id: "toggleBookmark", label: "Toggle Bookmark", key: "KeyB", ctrl: true, category: "bookmarks", description: "Add/remove bookmark" },
  { id: "nextBookmark", label: "Next Bookmark", key: "KeyB", ctrl: true, alt: true, category: "bookmarks", description: "Go to next bookmark" },
  { id: "prevBookmark", label: "Previous Bookmark", key: "KeyB", ctrl: true, shift: true, category: "bookmarks", description: "Go to previous bookmark" },

  // View
  { id: "toggleHex", label: "Hex Mode", key: "KeyH", ctrl: true, shift: true, category: "view", description: "Switch to hex view" },
  { id: "toggleAscii", label: "Toggle ASCII", key: "KeyU", ctrl: true, category: "view", description: "Toggle ASCII sidebar" },

  // Tools
  { id: "checksums", label: "Checksums", key: "KeyK", ctrl: true, category: "tools", description: "Calculate checksums" },
  { id: "compare", label: "Compare", key: "KeyD", ctrl: true, category: "tools", description: "Compare files" },
];

/**
 * Options for useKeyboardShortcuts hook
 */
export interface UseKeyboardShortcutsOptions {
  /** Whether shortcuts are enabled */
  enabled?: boolean;
  /** Handler functions keyed by shortcut ID */
  handlers: ShortcutHandlers;
  /** Custom shortcuts to use instead of defaults */
  shortcuts?: KeyboardShortcut[];
  /** Element to attach listeners to (defaults to window) */
  target?: HTMLElement | null;
}

/**
 * Result from useKeyboardShortcuts hook
 */
export interface UseKeyboardShortcutsResult {
  /** All available shortcuts */
  shortcuts: KeyboardShortcut[];
  /** Shortcuts grouped by category */
  shortcutsByCategory: Record<string, KeyboardShortcut[]>;
  /** Get formatted shortcut string (e.g., "Ctrl+S") */
  formatShortcut: (shortcut: KeyboardShortcut) => string;
  /** Check if a shortcut matches a keyboard event */
  matchesEvent: (shortcut: KeyboardShortcut, event: KeyboardEvent) => boolean;
}

/**
 * Format a shortcut for display
 */
function formatShortcutKey(shortcut: KeyboardShortcut): string {
  const parts: string[] = [];

  if (shortcut.ctrl) {
    parts.push(navigator.platform.includes("Mac") ? "Cmd" : "Ctrl");
  }
  if (shortcut.alt) {
    parts.push(navigator.platform.includes("Mac") ? "Option" : "Alt");
  }
  if (shortcut.shift) {
    parts.push("Shift");
  }

  // Format the key
  let keyLabel = shortcut.key;
  if (keyLabel.startsWith("Key")) {
    keyLabel = keyLabel.slice(3);
  } else if (keyLabel.startsWith("Digit")) {
    keyLabel = keyLabel.slice(5);
  } else {
    // Map special keys
    const keyMap: Record<string, string> = {
      ArrowUp: "\u2191",
      ArrowDown: "\u2193",
      ArrowLeft: "\u2190",
      ArrowRight: "\u2192",
      Delete: "Del",
      Backspace: "Backspace",
      Enter: "Enter",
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
 * Check if a keyboard event matches a shortcut
 */
function eventMatchesShortcut(
  event: KeyboardEvent,
  shortcut: KeyboardShortcut
): boolean {
  // Check modifier keys
  const ctrlOrMeta = event.ctrlKey || event.metaKey;
  if (shortcut.ctrl && !ctrlOrMeta) return false;
  if (!shortcut.ctrl && ctrlOrMeta) return false;

  if (shortcut.shift && !event.shiftKey) return false;
  if (!shortcut.shift && event.shiftKey && shortcut.key.length === 1) return false;

  if (shortcut.alt && !event.altKey) return false;
  if (!shortcut.alt && event.altKey) return false;

  // Check key
  return event.code === shortcut.key || event.key === shortcut.key;
}

/**
 * Hook for handling keyboard shortcuts
 */
export function useKeyboardShortcuts({
  enabled = true,
  handlers,
  shortcuts = DEFAULT_SHORTCUTS,
  target,
}: UseKeyboardShortcutsOptions): UseKeyboardShortcutsResult {
  // Group shortcuts by category
  const shortcutsByCategory = useMemo(() => {
    const groups: Record<string, KeyboardShortcut[]> = {};
    for (const shortcut of shortcuts) {
      if (!groups[shortcut.category]) {
        groups[shortcut.category] = [];
      }
      groups[shortcut.category].push(shortcut);
    }
    return groups;
  }, [shortcuts]);

  // Handle keyboard events
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!enabled) return;

      // Skip if typing in an input field
      const target = event.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        // Allow some shortcuts even in inputs
        const allowedInInput = ["save", "open", "undo", "redo"];
        const matchingShortcut = shortcuts.find((s) => eventMatchesShortcut(event, s));
        if (!matchingShortcut || !allowedInInput.includes(matchingShortcut.id)) {
          return;
        }
      }

      // Find matching shortcut
      for (const shortcut of shortcuts) {
        if (eventMatchesShortcut(event, shortcut)) {
          const handler = handlers[shortcut.id];
          if (handler) {
            event.preventDefault();
            handler();
            return;
          }
        }
      }
    },
    [enabled, shortcuts, handlers]
  );

  // Attach event listener
  useEffect(() => {
    if (!enabled) return;

    const targetElement = target || window;
    targetElement.addEventListener("keydown", handleKeyDown as EventListener);

    return () => {
      targetElement.removeEventListener("keydown", handleKeyDown as EventListener);
    };
  }, [enabled, target, handleKeyDown]);

  // Format shortcut for display
  const formatShortcut = useCallback((shortcut: KeyboardShortcut) => {
    return formatShortcutKey(shortcut);
  }, []);

  // Check if event matches shortcut
  const matchesEvent = useCallback(
    (shortcut: KeyboardShortcut, event: KeyboardEvent) => {
      return eventMatchesShortcut(event, shortcut);
    },
    []
  );

  return {
    shortcuts,
    shortcutsByCategory,
    formatShortcut,
    matchesEvent,
  };
}

/**
 * Get a human-readable category label
 */
export function getCategoryLabel(category: KeyboardShortcut["category"]): string {
  switch (category) {
    case "file":
      return "File";
    case "edit":
      return "Edit";
    case "navigation":
      return "Navigation";
    case "bookmarks":
      return "Bookmarks";
    case "view":
      return "View";
    case "tools":
      return "Tools";
    default:
      return "Other";
  }
}
