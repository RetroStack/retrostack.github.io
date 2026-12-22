/**
 * Generic Keyboard Shortcuts Hook
 *
 * Base hook for handling keyboard shortcuts across editors.
 * Provides common functionality for:
 * - Event listener setup/cleanup
 * - Input field detection
 * - Shortcut matching
 *
 * Tool-specific hooks wrap this with their own shortcut definitions
 * and action handling patterns.
 *
 * @module hooks/useKeyboardShortcutsBase
 */
"use client";

import { useEffect, useCallback, useRef } from "react";
import {
  type KeyboardShortcutBase,
  isInputField,
  isInsideModal,
  hasAllowingModifier,
  matchesShortcut,
} from "@/core/hooks/useKeyboardShortcuts";

/**
 * Shortcut with action callback
 */
export interface ShortcutWithAction extends KeyboardShortcutBase {
  /** Action to execute when shortcut is triggered */
  action: () => void;
}

/**
 * Options for the base keyboard shortcuts hook
 */
export interface UseKeyboardShortcutsBaseOptions<T extends KeyboardShortcutBase> {
  /** Whether shortcuts are enabled */
  enabled?: boolean;
  /** Element to attach listeners to (default: window) */
  target?: HTMLElement | null;
  /** The shortcuts to handle */
  shortcuts: T[];
  /**
   * Function to get the action for a shortcut.
   * Return undefined to skip the shortcut.
   */
  getAction: (shortcut: T) => (() => void) | undefined;
  /**
   * Optional function to determine if a shortcut should be allowed in input fields.
   * Default: allows shortcuts with Ctrl/Cmd modifier.
   */
  isAllowedInInput?: (shortcut: T, event: KeyboardEvent) => boolean;
  /**
   * Optional function to transform shortcut for matching.
   * Useful when shortcut properties need mapping (e.g., key to code).
   */
  transformForMatching?: (shortcut: T) => KeyboardShortcutBase;
}

/**
 * Default input field behavior: allow shortcuts with Ctrl/Cmd
 */
function defaultIsAllowedInInput<T extends KeyboardShortcutBase>(_shortcut: T, event: KeyboardEvent): boolean {
  return hasAllowingModifier(event);
}

/**
 * Generic hook for keyboard shortcut handling
 *
 * This hook handles the common patterns:
 * - Setting up keydown event listeners
 * - Detecting and handling input field focus
 * - Matching keyboard events to shortcuts
 * - Calling action handlers
 *
 * @example
 * ```typescript
 * // With inline actions (character editor style)
 * useKeyboardShortcutsBase({
 *   shortcuts: [{ key: "z", ctrl: true, action: undo }],
 *   getAction: (s) => s.action,
 * });
 *
 * // With handlers map (binary editor style)
 * useKeyboardShortcutsBase({
 *   shortcuts: DEFAULT_SHORTCUTS,
 *   getAction: (s) => handlers[s.id],
 *   transformForMatching: (s) => ({ ...s, code: s.key, key: undefined }),
 * });
 * ```
 */
export function useKeyboardShortcutsBase<T extends KeyboardShortcutBase>(
  options: UseKeyboardShortcutsBaseOptions<T>,
): void {
  const {
    enabled = true,
    target = null,
    shortcuts,
    getAction,
    isAllowedInInput = defaultIsAllowedInInput,
    transformForMatching,
  } = options;

  // Use ref to avoid stale closure issues
  const shortcutsRef = useRef(shortcuts);
  const getActionRef = useRef(getAction);
  const isAllowedInInputRef = useRef(isAllowedInInput);
  const transformForMatchingRef = useRef(transformForMatching);

  // Update refs when values change
  useEffect(() => {
    shortcutsRef.current = shortcuts;
    getActionRef.current = getAction;
    isAllowedInInputRef.current = isAllowedInInput;
    transformForMatchingRef.current = transformForMatching;
  }, [shortcuts, getAction, isAllowedInInput, transformForMatching]);

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    // A key that whatever has focus already took (a grid that moved by a row, a button
    // that took Space) is not a shortcut as well: one press does one thing.
    if (event.defaultPrevented) return;

    // Check if in input field
    const inInput = isInputField(event.target);

    for (const shortcut of shortcutsRef.current) {
      // Transform shortcut if needed
      const shortcutForMatching = transformForMatchingRef.current
        ? transformForMatchingRef.current(shortcut)
        : shortcut;

      if (matchesShortcut(shortcutForMatching, event)) {
        // Check if allowed in input field
        if (inInput && !isAllowedInInputRef.current(shortcut, event)) {
          continue;
        }

        // Get action handler
        const action = getActionRef.current(shortcut);
        if (action) {
          event.preventDefault();
          action();
          return;
        }
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const eventTarget = target || window;
    // Listening on the window, these are the page's shortcuts, and a key
    // pressed inside a modal dialog over the page is not for them: it would
    // edit the document behind the dialog. A caller that gives its own target
    // has said where its keys come from.
    const listener = (event: Event) => {
      if (!target && isInsideModal(event.target)) return;
      handleKeyDown(event as KeyboardEvent);
    };
    eventTarget.addEventListener("keydown", listener);

    return () => {
      eventTarget.removeEventListener("keydown", listener);
    };
  }, [enabled, target, handleKeyDown]);
}

/**
 * Simple hook for shortcuts with inline actions
 *
 * This is a convenience wrapper for the common case where
 * shortcuts have an `action` property.
 */
export function useKeyboardShortcutsWithActions(
  shortcuts: ShortcutWithAction[],
  options: {
    enabled?: boolean;
    target?: HTMLElement | null;
  } = {},
): void {
  useKeyboardShortcutsBase({
    shortcuts,
    getAction: (s) => s.action,
    enabled: options.enabled,
    target: options.target,
  });
}
