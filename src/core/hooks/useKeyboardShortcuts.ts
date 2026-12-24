/**
 * Shared Keyboard Shortcuts Utilities
 *
 * Common utilities for keyboard shortcut handling across editors.
 * This module provides:
 * - Platform detection (Mac vs Windows/Linux)
 * - Shortcut formatting with platform-specific symbols
 * - Event matching with support for both key and code properties
 * - Input field detection for conditional shortcut handling
 *
 * @module hooks/useKeyboardShortcuts
 */

import { useSyncExternalStore } from "react";

/**
 * Base interface for keyboard shortcuts supporting both key and code patterns
 */
export interface KeyboardShortcutBase {
  /** Key character (e.g., "z", "ArrowUp") - used by character editor */
  key?: string;
  /** Key code (e.g., "KeyZ", "ArrowUp") - used by binary editor */
  code?: string;
  /** Requires Ctrl/Cmd key */
  ctrl?: boolean;
  /** Requires Shift key */
  shift?: boolean;
  /** Requires Alt/Option key */
  alt?: boolean;
  /** Requires Meta key (rarely used directly, typically merged with ctrl) */
  meta?: boolean;
  /** Human-readable description (optional for compatibility) */
  description?: string;
  /** Optional grouping/context */
  context?: string;
}

/** Chromium exposes the platform through User-Agent Client Hints; other browsers do not. */
type NavigatorWithClientHints = Navigator & { userAgentData?: { platform: string } };

/**
 * Detect if running on Mac platform.
 *
 * `navigator.platform` is deprecated but is still the only signal in Firefox
 * and Safari, so it stays as the fallback. Client Hints report "macOS" where
 * `platform` reports "MacIntel", hence the case-insensitive match.
 */
export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  const platform = (navigator as NavigatorWithClientHints).userAgentData?.platform ?? navigator.platform;
  // An iPhone or iPad with a keyboard has the same Command key. (An iPad may also say it is a Mac.)
  return /mac|iphone|ipad|ipod/i.test(platform);
}

/** Nothing to listen for: a browser does not change platform while a page is open. */
const subscribeToNothing = () => () => {};
const notOnTheServer = () => false;

/**
 * Whether this is a Mac, for text in a page that is rendered at build time.
 *
 * The built page cannot know, so it and the first render in the browser both
 * say no, and the two agree; the answer for this machine arrives straight
 * after. Asking `isMacPlatform()` while rendering instead leaves the built
 * page's "Ctrl" in an attribute for good, and is a hydration error in text.
 */
export function useIsMac(): boolean {
  return useSyncExternalStore(subscribeToNothing, isMacPlatform, notOnTheServer);
}

/**
 * Format a "Ctrl+Alt+X"-style hint string for the current platform.
 *
 * The document-action catalogue and tool configs write hints in Windows/Linux
 * vocabulary; on a Mac the same actions are bound through the Command key, so
 * the words are swapped rather than shown wrong ("Ctrl+S" on a keyboard that
 * has no such binding).
 *
 * `onMac` is for a caller that already knows, which a component in a page
 * rendered at build time must: see `useIsMac`.
 */
export function formatShortcutHint(hint: string, onMac: boolean = isMacPlatform()): string {
  if (!onMac) return hint;
  return hint.replace(/\bCtrl\b/g, "Cmd").replace(/\bAlt\b/g, "Option");
}

/**
 * Check if the event target is an input field
 * @param target - The event target element
 * @returns True if the target is an input, textarea, select, or contenteditable
 */
export function isInputField(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tagName = target.tagName?.toLowerCase();
  return (
    tagName === "input" ||
    tagName === "textarea" ||
    tagName === "select" ||
    target.isContentEditable
  );
}

/**
 * Check if the event target is inside a modal dialog.
 *
 * A page's shortcuts listen on the window, so a key pressed in a dialog that
 * is open over the page reaches them too. That key is the dialog's.
 * @param target - The event target element
 * @returns True if the target is in an element marked `aria-modal="true"`
 */
export function isInsideModal(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[aria-modal="true"]') !== null;
}

/**
 * Check if modifier keys allow shortcut execution in input fields
 * (Shortcuts with Ctrl/Cmd are typically allowed even in inputs)
 */
export function hasAllowingModifier(event: KeyboardEvent): boolean {
  return event.ctrlKey || event.metaKey;
}

/**
 * Check if a keyboard event matches a shortcut definition
 * Supports both key (character-based) and code (physical key) matching
 */
export function matchesShortcut(
  shortcut: KeyboardShortcutBase,
  event: KeyboardEvent
): boolean {
  // Check modifier keys - treat ctrl and meta as equivalent for cross-platform support
  const ctrlOrMeta = event.ctrlKey || event.metaKey;
  const requiresCtrl = shortcut.ctrl ?? false;
  const requiresAlt = shortcut.alt ?? false;
  const requiresShift = shortcut.shift ?? false;

  if (requiresCtrl !== ctrlOrMeta) return false;
  if (requiresAlt !== event.altKey) return false;
  // A character such as "?" sits behind Shift on most layouts and not on all,
  // and a digit does on a French one. A shortcut that names such a character
  // and says nothing about Shift is found however the layout produces it; a
  // real keyboard holds Shift to type "?", and the shortcut never fired.
  // Letters, named keys, Space and keys given by their place go by Shift as
  // they always did, and so does a shortcut that says which it wants.
  const shiftIsTheLayouts = shortcut.shift === undefined && shortcut.key !== undefined && /^[^\p{L}\s]$/u.test(shortcut.key);
  if (!shiftIsTheLayouts && requiresShift !== event.shiftKey) return false;

  // Check key match - support both key and code properties
  if (shortcut.key) {
    // Key-based matching (case-insensitive for letters)
    if (event.key.toLowerCase() === shortcut.key.toLowerCase()) {
      return true;
    }
    // With Alt held, a layout reports another character for the key: Option+S is "ß" on
    // a Mac, AltGr+S "ś" on a Polish layout. The key's place on the keyboard is the same.
    if (requiresAlt && /^[a-z0-9]$/i.test(shortcut.key)) {
      const place = /\d/.test(shortcut.key) ? `Digit${shortcut.key}` : `Key${shortcut.key.toUpperCase()}`;
      if (event.code === place) return true;
    }
  }

  if (shortcut.code) {
    // Code-based matching
    if (event.code === shortcut.code) {
      return true;
    }
    // Fallback: also check event.key for special keys like F3, Delete, etc.
    if (event.key === shortcut.code) {
      return true;
    }
  }

  return false;
}

/**
 * Key display mappings for special keys
 */
const KEY_DISPLAY_MAP: Record<string, string> = {
  " ": "Space",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Escape: "Esc",
  Delete: "Del",
  Backspace: "⌫",
  Enter: "Enter",
  Home: "Home",
  End: "End",
  PageUp: "PgUp",
  PageDown: "PgDn",
};

/**
 * Code display mappings (strip prefix from KeyX, DigitX)
 */
function formatKeyCode(code: string): string {
  if (code.startsWith("Key")) {
    return code.slice(3);
  }
  if (code.startsWith("Digit")) {
    return code.slice(5);
  }
  return KEY_DISPLAY_MAP[code] || code;
}

/**
 * Format a shortcut for display with platform-specific symbols
 *
 * Mac uses symbols: ⌘ (Cmd), ⌥ (Option), ⇧ (Shift), ⌃ (Control)
 * Windows/Linux uses text: Ctrl+, Alt+, Shift+
 *
 * @param shortcut - The shortcut to format
 * @param options - Formatting options
 */
export function formatShortcutDisplay(
  shortcut: KeyboardShortcutBase,
  options: {
    /** Use Mac symbols (⌘, ⌥, ⇧) vs text (Cmd, Option, Shift) */
    useSymbols?: boolean;
    /** Separator between parts (default: "" for Mac symbols, "+" for text) */
    separator?: string;
  } = {}
): string {
  const isMac = isMacPlatform();
  const useSymbols = options.useSymbols ?? isMac;
  const separator = options.separator ?? (useSymbols ? "" : "+");

  const parts: string[] = [];

  // Add modifiers in standard order: Ctrl/Cmd, Alt/Option, Shift
  if (shortcut.ctrl) {
    parts.push(useSymbols ? "⌘" : isMac ? "Cmd" : "Ctrl");
  }
  if (shortcut.alt) {
    parts.push(useSymbols ? "⌥" : isMac ? "Option" : "Alt");
  }
  if (shortcut.shift) {
    parts.push(useSymbols ? "⇧" : "Shift");
  }

  // Format the key
  let keyDisplay: string;
  if (shortcut.key) {
    keyDisplay = KEY_DISPLAY_MAP[shortcut.key] || shortcut.key.toUpperCase();
  } else if (shortcut.code) {
    keyDisplay = formatKeyCode(shortcut.code);
  } else {
    keyDisplay = "?";
  }

  parts.push(keyDisplay);

  return parts.join(separator);
}
