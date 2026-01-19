/**
 * Unified Keyboard Shortcut Types
 *
 * Standardized type definitions for keyboard shortcuts across all tools.
 * Provides a consistent interface that can be used with the shortcut registry.
 *
 * @module core/lib/keyboardShortcuts/types
 */

/**
 * Standard shortcut categories used across tools
 */
export type ShortcutCategory =
  | "file"       // File operations: new, open, save, export
  | "edit"       // Edit operations: undo, redo, cut, copy, paste
  | "navigation" // Navigation: go to, search, prev/next
  | "view"       // View modes and display options
  | "tools"      // Tool selection and modes
  | "selection"  // Selection operations
  | "transform"  // Transform operations (rotate, flip, etc.)
  | "help";      // Help and documentation

/**
 * Unified shortcut definition
 */
export interface ShortcutDefinition {
  /** Unique identifier for the shortcut */
  id: string;
  /** Human-readable label for display */
  label: string;
  /** Key character (e.g., "z", "ArrowUp") - use for character-based matching */
  key?: string;
  /** Key code (e.g., "KeyZ", "ArrowUp") - use for physical key matching */
  code?: string;
  /** Requires Ctrl/Cmd key */
  ctrl?: boolean;
  /** Requires Shift key */
  shift?: boolean;
  /** Requires Alt/Option key */
  alt?: boolean;
  /** Category for grouping in help display */
  category: ShortcutCategory;
  /** Optional detailed description */
  description?: string;
}

/**
 * Shortcut with bound action handler
 */
export interface BoundShortcut extends ShortcutDefinition {
  /** Action to execute when shortcut is triggered */
  action: () => void;
}

/**
 * Handler map type - maps shortcut IDs to handler functions
 */
export type ShortcutHandlers = Partial<Record<string, (() => void) | undefined>>;
