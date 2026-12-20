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

import { useCallback, useMemo, useRef, useEffect } from "react";
import {
  type KeyboardShortcutBase,
  formatShortcutDisplay,
  matchesShortcut,
  isInputField,
} from "@/core/hooks/useKeyboardShortcuts";
import { useKeyboardShortcutsBase } from "@/core/hooks/useKeyboardShortcutsBase";

/**
 * Keyboard shortcut definition
 */
export interface KeyboardShortcut extends Omit<KeyboardShortcutBase, "description" | "context"> {
  /** Unique identifier */
  id: string;
  /** Display label */
  label: string;
  /** Key code (e.g., "KeyS", "KeyZ") - mapped to code for shared utilities */
  key: string;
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
const SHORTCUTS = [
  // File operations
  { id: "open", label: "Open", key: "KeyO", ctrl: true, category: "file", description: "Open a file" },
  { id: "save", label: "Save", key: "KeyS", ctrl: true, category: "file", description: "Save document" },
  {
    id: "saveAs",
    label: "Save As",
    key: "KeyS",
    ctrl: true,
    shift: true,
    category: "file",
    description: "Save as new document",
  },
  {
    id: "export",
    label: "Export",
    key: "KeyE",
    ctrl: true,
    shift: true,
    category: "file",
    description: "Export to file",
  },

  // Edit operations
  { id: "undo", label: "Undo", key: "KeyZ", ctrl: true, category: "edit", description: "Undo last action" },
  { id: "redo", label: "Redo", key: "KeyY", ctrl: true, category: "edit", description: "Redo last undone action" },
  {
    id: "redoAlt",
    label: "Redo",
    key: "KeyZ",
    ctrl: true,
    shift: true,
    category: "edit",
    description: "Redo (alternate)",
  },
  { id: "cut", label: "Cut", key: "KeyX", ctrl: true, category: "edit", description: "Cut selection" },
  { id: "copy", label: "Copy", key: "KeyC", ctrl: true, category: "edit", description: "Copy selection" },
  { id: "paste", label: "Paste", key: "KeyV", ctrl: true, category: "edit", description: "Paste" },
  {
    id: "pasteInsert",
    label: "Paste Insert",
    key: "KeyV",
    ctrl: true,
    shift: true,
    category: "edit",
    description: "Paste and insert",
  },
  { id: "selectAll", label: "Select All", key: "KeyA", ctrl: true, category: "edit", description: "Select all bytes" },
  { id: "delete", label: "Delete", key: "Delete", category: "edit", description: "Delete selection" },

  // Navigation
  {
    id: "goToOffset",
    label: "Go to Offset",
    key: "KeyG",
    ctrl: true,
    category: "navigation",
    description: "Jump to offset",
  },
  { id: "search", label: "Search", key: "KeyF", ctrl: true, category: "navigation", description: "Find pattern" },
  { id: "findNext", label: "Find Next", key: "F3", category: "navigation", description: "Next match" },
  {
    id: "findPrev",
    label: "Find Previous",
    key: "F3",
    shift: true,
    category: "navigation",
    description: "Previous match",
  },
  {
    id: "goToStart",
    label: "Go to Start",
    key: "Home",
    ctrl: true,
    category: "navigation",
    description: "Go to start",
  },
  { id: "goToEnd", label: "Go to End", key: "End", ctrl: true, category: "navigation", description: "Go to end" },

  // Bookmarks
  {
    id: "toggleBookmark",
    label: "Toggle Bookmark",
    key: "KeyB",
    ctrl: true,
    category: "bookmarks",
    description: "Add/remove bookmark",
  },
  {
    id: "nextBookmark",
    label: "Next Bookmark",
    key: "KeyB",
    ctrl: true,
    alt: true,
    category: "bookmarks",
    description: "Go to next bookmark",
  },
  {
    id: "prevBookmark",
    label: "Previous Bookmark",
    key: "KeyB",
    ctrl: true,
    shift: true,
    category: "bookmarks",
    description: "Go to previous bookmark",
  },

  // View
  {
    id: "toggleHex",
    label: "Hex Mode",
    key: "KeyH",
    ctrl: true,
    shift: true,
    category: "view",
    description: "Switch to hex view",
  },
  {
    id: "toggleAscii",
    label: "Toggle ASCII",
    key: "KeyU",
    ctrl: true,
    category: "view",
    description: "Toggle ASCII sidebar",
  },

  // Tools
  {
    id: "checksums",
    label: "Checksums",
    key: "KeyK",
    ctrl: true,
    category: "tools",
    description: "Calculate checksums",
  },
  { id: "compare", label: "Compare", key: "KeyD", ctrl: true, category: "tools", description: "Compare files" },
  {
    id: "help",
    label: "Keyboard Shortcuts",
    key: "Slash",
    shift: true,
    category: "view",
    description: "Show keyboard shortcuts",
  },
] as const satisfies readonly KeyboardShortcut[];

export const DEFAULT_SHORTCUTS: KeyboardShortcut[] = [...SHORTCUTS];

/** Every shortcut the editor lists, by id. */
export type BinaryShortcutId = (typeof SHORTCUTS)[number]["id"];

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
 * Shortcuts that are allowed to trigger even when focused in input fields.
 * Not undo or redo: in a field those are the field's own, for what was typed.
 */
const ALLOWED_IN_INPUT_IDS = ["save", "open"];

/**
 * Transform binary editor shortcut for matching
 * Binary editor uses 'key' as code (e.g., "KeyZ")
 */
function transformForMatching(shortcut: KeyboardShortcut): KeyboardShortcutBase {
  return { ...shortcut, code: shortcut.key, key: undefined };
}

/**
 * Check if a keyboard event matches a shortcut using shared utilities
 */
function eventMatchesShortcut(event: KeyboardEvent, shortcut: KeyboardShortcut): boolean {
  // Handle shift key for single character keys
  const requiresShift = shortcut.shift ?? false;
  if (!requiresShift && event.shiftKey && shortcut.key.length === 1) return false;

  return matchesShortcut(transformForMatching(shortcut), event);
}

/**
 * Check if shortcut is allowed in input fields
 */
function isAllowedInInput(shortcut: KeyboardShortcut, _event: KeyboardEvent): boolean {
  return ALLOWED_IN_INPUT_IDS.includes(shortcut.id);
}

/**
 * Hook for handling keyboard shortcuts
 *
 * This hook uses useKeyboardShortcutsBase for event handling while
 * providing binary-editor-specific API (handlers map, category grouping).
 */
export function useKeyboardShortcuts({
  enabled = true,
  handlers,
  shortcuts = DEFAULT_SHORTCUTS,
  target,
}: UseKeyboardShortcutsOptions): UseKeyboardShortcutsResult {
  // Use ref to avoid stale closure issues with handlers
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  /**
   * Only shortcuts that actually have a handler in this page. The full
   * catalogue lists every binding any surface might make; advertising the
   * unbound ones in the help modal taught keys that did nothing.
   */
  const boundShortcuts = useMemo(() => shortcuts.filter((shortcut) => handlers[shortcut.id] !== undefined), [shortcuts, handlers]);

  // Group shortcuts by category
  const shortcutsByCategory = useMemo(() => {
    const groups: Record<string, KeyboardShortcut[]> = {};
    for (const shortcut of boundShortcuts) {
      if (!groups[shortcut.category]) {
        groups[shortcut.category] = [];
      }
      groups[shortcut.category].push(shortcut);
    }
    return groups;
  }, [boundShortcuts]);

  // Use the base hook for keyboard event handling
  useKeyboardShortcutsBase({
    shortcuts,
    getAction: (shortcut) => handlersRef.current[shortcut.id],
    enabled,
    target,
    isAllowedInInput,
    transformForMatching,
  });

  // Format shortcut for display
  const formatShortcut = useCallback((shortcut: KeyboardShortcut) => {
    return formatShortcutDisplay(transformForMatching(shortcut), { useSymbols: false });
  }, []);

  // Check if event matches shortcut
  const matchesEvent = useCallback((shortcut: KeyboardShortcut, event: KeyboardEvent) => {
    return eventMatchesShortcut(event, shortcut);
  }, []);

  return {
    shortcuts: boundShortcuts,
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
