/**
 * Keyboard Shortcuts Hook
 *
 * Manages global keyboard shortcuts for the character editor.
 * Provides utilities for:
 * - Registering keyboard shortcuts with modifiers (Ctrl, Shift, Alt)
 * - Formatting shortcuts for display (cross-platform: ⌘ on Mac, Ctrl on others)
 * - Creating predefined editor shortcuts (undo, transforms, navigation)
 *
 * Ignores shortcuts when typing in input/textarea/select elements
 * (except when modifier keys are held).
 *
 * @module hooks/character-editor/useKeyboardShortcuts
 */
"use client";

import { type KeyboardShortcutBase, formatShortcutDisplay } from "@/core/hooks/useKeyboardShortcuts";
import { useKeyboardShortcutsBase } from "@/core/hooks/useKeyboardShortcutsBase";

export interface KeyboardShortcut extends KeyboardShortcutBase {
  /** Key character (e.g., "z", "ArrowUp") */
  key: string;
  /** Action to execute when shortcut is triggered */
  action: () => void;
  /** Human-readable description (required in character editor) */
  description: string;
  /**
   * Works while typing in a field. Only saving does: every other Ctrl
   * shortcut has a meaning of the field's own there - undo, select all.
   */
  allowInInput?: boolean;
}

export interface UseKeyboardShortcutsOptions {
  /** Whether shortcuts are enabled */
  enabled?: boolean;
  /** Element to attach listeners to (default: window) */
  target?: HTMLElement | null;
}

const isAllowedInInput = (shortcut: KeyboardShortcut) => shortcut.allowInInput === true;

/**
 * Hook for managing keyboard shortcuts
 *
 * This is a thin wrapper around useKeyboardShortcutsBase that provides
 * the character-editor-specific API with inline actions.
 */
export function useKeyboardShortcuts(shortcuts: KeyboardShortcut[], options: UseKeyboardShortcutsOptions = {}) {
  const { enabled = true, target = null } = options;

  useKeyboardShortcutsBase({
    shortcuts,
    getAction: (s) => s.action,
    enabled,
    target,
    isAllowedInInput,
  });
}

/**
 * Format a shortcut for display
 */
export function formatShortcut(shortcut: ShortcutSheetEntry): string {
  return formatShortcutDisplay(shortcut);
}

/** A key as the shortcut sheet lists it: what is pressed, what it does and under which heading. */
export type ShortcutSheetEntry = Omit<KeyboardShortcut, "action">;

/** The heading the pixel canvas's keys are listed under. */
export const CANVAS_KEYS_CONTEXT = "Pixel Canvas (reached with Tab)";

/**
 * The keys of the pixel canvas while it holds the focus from the keyboard.
 *
 * They are the canvas's own. Its keydown takes them, and none of them is a
 * shortcut of the page: Up and Down are Previous and Next Character
 * everywhere else, and stay so. They are here for the shortcut sheet to
 * list, and for `coverage.ts` to account for.
 */
export const CANVAS_KEYS = {
  cursorUp: { key: "ArrowUp", description: "Move the pixel cursor up", context: CANVAS_KEYS_CONTEXT },
  cursorDown: { key: "ArrowDown", description: "Move the pixel cursor down", context: CANVAS_KEYS_CONTEXT },
  cursorLeft: { key: "ArrowLeft", description: "Move the pixel cursor left", context: CANVAS_KEYS_CONTEXT },
  cursorRight: { key: "ArrowRight", description: "Move the pixel cursor right", context: CANVAS_KEYS_CONTEXT },
  pressPixel: { key: " ", description: "Press the pixel as a click does; hold and move to drag", context: CANVAS_KEYS_CONTEXT },
} as const satisfies Record<string, ShortcutSheetEntry>;

/**
 * Create editor shortcuts
 */
export function createEditorShortcuts(actions: {
  undo: () => void;
  redo: () => void;
  save: () => void;
  rotateLeft: () => void;
  rotateRight: () => void;
  shiftUp: () => void;
  shiftDown: () => void;
  shiftLeft: () => void;
  shiftRight: () => void;
  invert: () => void;
  flipHorizontal: () => void;
  flipVertical: () => void;
  selectAll: () => void;
  deleteSelected: () => void;
  addCharacter: () => void;
  duplicateSelected?: () => void;
  showHelp: () => void;
  // Navigation
  navigatePrev?: () => void;
  navigateNext?: () => void;
  navigatePageUp?: () => void;
  navigatePageDown?: () => void;
  navigateFirst?: () => void;
  navigateLast?: () => void;
  goToCharacter?: () => void;
  showAsciiMap?: () => void;
  showTextPreview?: () => void;
  showSnapshots?: () => void;
  showNotes?: () => void;
  // Toolbar actions
  exportSet?: () => void;
  importSet?: () => void;
  pasteHex?: () => void;
  shareSet?: () => void;
  saveAs?: () => void;
  editMetadata?: () => void;
  resetChanges?: () => void;
  reorderCharacters?: () => void;
  copyFromSet?: () => void;
  zoomToFit?: () => void;
  // Drawing tools
  selectPencil?: () => void;
  selectBrush?: () => void;
  selectLine?: () => void;
  selectRectangle?: () => void;
  selectEllipse?: () => void;
  selectFill?: () => void;
  selectSelection?: () => void;
  toggleDrawMode?: () => void;
  // Selection operations
  copySelection?: () => void;
  cutSelection?: () => void;
  pasteSelection?: () => void;
  deleteSelectionPixels?: () => void;
  cancelSelection?: () => void;
  commitSelectionMove?: () => void;
}): KeyboardShortcut[] {
  return [
    // Undo/Redo
    {
      key: "z",
      ctrl: true,
      action: actions.undo,
      description: "Undo",
      context: "Editor",
    },
    {
      key: "z",
      ctrl: true,
      shift: true,
      action: actions.redo,
      description: "Redo",
      context: "Editor",
    },
    {
      key: "y",
      ctrl: true,
      action: actions.redo,
      description: "Redo",
      context: "Editor",
    },

    // Save
    {
      key: "s",
      ctrl: true,
      action: actions.save,
      description: "Save",
      context: "Editor",
      allowInInput: true,
    },

    // Transforms
    {
      key: "r",
      action: actions.rotateRight,
      description: "Rotate right",
      context: "Editor",
    },
    {
      key: "r",
      shift: true,
      action: actions.rotateLeft,
      description: "Rotate left",
      context: "Editor",
    },
    {
      key: "w",
      action: actions.shiftUp,
      description: "Shift up",
      context: "Editor",
    },
    {
      key: "s",
      action: actions.shiftDown,
      description: "Shift down",
      context: "Editor",
    },
    {
      key: "a",
      action: actions.shiftLeft,
      description: "Shift left",
      context: "Editor",
    },
    {
      key: "d",
      action: actions.shiftRight,
      description: "Shift right",
      context: "Editor",
    },
    {
      key: "i",
      action: actions.invert,
      description: "Invert colors",
      context: "Editor",
    },
    {
      key: "h",
      action: actions.flipHorizontal,
      description: "Flip horizontal",
      context: "Editor",
    },
    {
      key: "v",
      action: actions.flipVertical,
      description: "Flip vertical",
      context: "Editor",
    },

    // Selection
    {
      key: "a",
      ctrl: true,
      action: actions.selectAll,
      description: "Select all",
      context: "Sidebar",
    },
    // Delete and Backspace clear the pixels of a selection while there is one (the page
    // leaves the action out otherwise), and delete the selected characters when there is
    // none. Listed the other way round, a pixel selection's Delete took whole characters.
    ...(actions.deleteSelectionPixels
      ? [
          {
            key: "Delete",
            action: actions.deleteSelectionPixels,
            description: "Delete the selected pixels",
            context: "Selection",
          },
          {
            key: "Backspace",
            action: actions.deleteSelectionPixels,
            description: "Delete the selected pixels",
            context: "Selection",
          },
        ]
      : []),
    {
      key: "Delete",
      action: actions.deleteSelected,
      description: "Delete selected characters",
      context: "Sidebar",
    },
    {
      key: "Backspace",
      action: actions.deleteSelected,
      description: "Delete selected characters",
      context: "Sidebar",
    },

    // Add
    {
      key: "n",
      ctrl: true,
      action: actions.addCharacter,
      description: "Add new character",
      context: "Editor",
    },

    // Duplicate
    ...(actions.duplicateSelected
      ? [
          {
            key: "d",
            ctrl: true,
            action: actions.duplicateSelected,
            description: "Duplicate selected characters",
            context: "Editor",
          } as KeyboardShortcut,
        ]
      : []),

    // Help - "?" is a shifted character on every common layout, and the
    // matcher requires the declared modifiers to equal the pressed ones.
    {
      key: "?",
      shift: true,
      action: actions.showHelp,
      description: "Show keyboard shortcuts",
      context: "Global",
    },

    // Navigation (optional - only added if handlers provided)
    ...(actions.navigatePrev
      ? [
          {
            key: "ArrowUp",
            action: actions.navigatePrev,
            description: "Previous character",
            context: "Navigation",
          },
        ]
      : []),
    ...(actions.navigateNext
      ? [
          {
            key: "ArrowDown",
            action: actions.navigateNext,
            description: "Next character",
            context: "Navigation",
          },
        ]
      : []),
    ...(actions.navigatePageUp
      ? [
          {
            key: "PageUp",
            action: actions.navigatePageUp,
            description: "Jump 16 characters up",
            context: "Navigation",
          },
        ]
      : []),
    ...(actions.navigatePageDown
      ? [
          {
            key: "PageDown",
            action: actions.navigatePageDown,
            description: "Jump 16 characters down",
            context: "Navigation",
          },
        ]
      : []),
    ...(actions.navigateFirst
      ? [
          {
            key: "Home",
            action: actions.navigateFirst,
            description: "First character",
            context: "Navigation",
          },
        ]
      : []),
    ...(actions.navigateLast
      ? [
          {
            key: "End",
            action: actions.navigateLast,
            description: "Last character",
            context: "Navigation",
          },
        ]
      : []),
    ...(actions.goToCharacter
      ? [
          {
            key: "g",
            action: actions.goToCharacter,
            description: "Go to character",
            context: "Navigation",
          },
        ]
      : []),
    ...(actions.showAsciiMap
      ? [
          {
            key: "m",
            action: actions.showAsciiMap,
            description: "Show ASCII map",
            context: "Navigation",
          },
        ]
      : []),
    ...(actions.showTextPreview
      ? [
          {
            key: "t",
            action: actions.showTextPreview,
            description: "Text preview",
            context: "View",
          },
        ]
      : []),
    ...(actions.showSnapshots
      ? [
          {
            key: "s",
            ctrl: true,
            alt: true,
            action: actions.showSnapshots,
            description: "Snapshots",
            context: "Editor",
          },
        ]
      : []),
    ...(actions.showNotes
      ? [
          {
            key: "n",
            action: actions.showNotes,
            description: "Notes",
            context: "View",
          },
        ]
      : []),

    // Toolbar actions (optional)
    ...(actions.exportSet
      ? [
          // The chord every editor of the site exports by, shown on the button; and the bare key this one always had.
          {
            key: "e",
            ctrl: true,
            shift: true,
            action: actions.exportSet,
            description: "Export character set",
            context: "File",
          },
          {
            key: "e",
            action: actions.exportSet,
            description: "Export character set",
            context: "File",
          },
        ]
      : []),
    ...(actions.importSet
      ? [
          {
            key: "i",
            ctrl: true,
            action: actions.importSet,
            description: "Import characters",
            context: "File",
          },
        ]
      : []),
    ...(actions.pasteHex
      ? [
          {
            key: "v",
            ctrl: true,
            shift: true,
            action: actions.pasteHex,
            description: "Paste hex data",
            context: "File",
          },
        ]
      : []),
    ...(actions.shareSet
      ? [
          {
            key: "e",
            ctrl: true,
            alt: true,
            action: actions.shareSet,
            description: "Share character set",
            context: "File",
          },
        ]
      : []),
    ...(actions.saveAs
      ? [
          {
            key: "s",
            ctrl: true,
            shift: true,
            action: actions.saveAs,
            description: "Save as new",
            context: "File",
          },
        ]
      : []),
    ...(actions.editMetadata
      ? [
          {
            key: "F2",
            action: actions.editMetadata,
            description: "Edit info",
            context: "File",
          },
        ]
      : []),
    ...(actions.resetChanges
      ? [
          {
            key: "r",
            ctrl: true,
            alt: true,
            action: actions.resetChanges,
            description: "Reset changes",
            context: "Editor",
          },
        ]
      : []),
    ...(actions.reorderCharacters
      ? [
          {
            key: "o",
            action: actions.reorderCharacters,
            description: "Reorder characters",
            context: "Editor",
          },
        ]
      : []),
    ...(actions.copyFromSet
      ? [
          {
            key: "k",
            action: actions.copyFromSet,
            description: "Copy from character set",
            context: "Editor",
          },
        ]
      : []),
    ...(actions.zoomToFit
      ? [
          {
            key: "0",
            action: actions.zoomToFit,
            description: "Zoom to fit",
            context: "View",
          },
        ]
      : []),

    // Drawing tools
    ...(actions.selectPencil
      ? [
          {
            key: "p",
            action: actions.selectPencil,
            description: "Pencil tool",
            context: "Drawing",
          },
        ]
      : []),
    ...(actions.selectBrush
      ? [
          {
            key: "b",
            action: actions.selectBrush,
            description: "Brush tool",
            context: "Drawing",
          },
        ]
      : []),
    ...(actions.selectLine
      ? [
          {
            key: "l",
            action: actions.selectLine,
            description: "Line tool",
            context: "Drawing",
          },
        ]
      : []),
    ...(actions.selectRectangle
      ? [
          {
            key: "u",
            action: actions.selectRectangle,
            description: "Rectangle tool",
            context: "Drawing",
          },
        ]
      : []),
    ...(actions.selectEllipse
      ? [
          {
            key: "c",
            action: actions.selectEllipse,
            description: "Ellipse tool",
            context: "Drawing",
          },
        ]
      : []),
    ...(actions.selectFill
      ? [
          {
            key: "f",
            action: actions.selectFill,
            description: "Fill tool",
            context: "Drawing",
          },
        ]
      : []),
    ...(actions.toggleDrawMode
      ? [
          {
            key: "x",
            action: actions.toggleDrawMode,
            description: "Toggle draw/erase mode",
            context: "Drawing",
          },
        ]
      : []),
    ...(actions.selectSelection
      ? [
          {
            // Q, as S shifts the character down: listed after that shift, an S of its own never fired.
            key: "q",
            action: actions.selectSelection,
            description: "Selection tool",
            context: "Drawing",
          },
        ]
      : []),

    // Selection operations
    ...(actions.copySelection
      ? [
          {
            key: "c",
            ctrl: true,
            action: actions.copySelection,
            description: "Copy selection",
            context: "Selection",
          },
        ]
      : []),
    ...(actions.cutSelection
      ? [
          {
            key: "x",
            ctrl: true,
            action: actions.cutSelection,
            description: "Cut selection",
            context: "Selection",
          },
        ]
      : []),
    ...(actions.pasteSelection
      ? [
          {
            key: "v",
            ctrl: true,
            action: actions.pasteSelection,
            description: "Paste selection",
            context: "Selection",
          },
        ]
      : []),
    ...(actions.cancelSelection
      ? [
          {
            key: "Escape",
            action: actions.cancelSelection,
            description: "Cancel selection",
            context: "Selection",
          },
        ]
      : []),
    ...(actions.commitSelectionMove
      ? [
          {
            key: "Enter",
            action: actions.commitSelectionMove,
            description: "Confirm selection move",
            context: "Selection",
          },
        ]
      : []),
  ];
}

type EditorShortcutActions = Parameters<typeof createEditorShortcuts>[0];

const HINT_KEY_NAMES: Record<string, string> = { Delete: "Del", Escape: "Esc" };

/** A shortcut as a toolbar or menu shows it: "Ctrl+Shift+V", "Shift+R", "Del". */
function shortcutHint(shortcut: KeyboardShortcut): string {
  const key = shortcut.key.length === 1 ? shortcut.key.toUpperCase() : (HINT_KEY_NAMES[shortcut.key] ?? shortcut.key);
  return `${shortcut.ctrl ? "Ctrl+" : ""}${shortcut.alt ? "Alt+" : ""}${shortcut.shift ? "Shift+" : ""}${key}`;
}

/**
 * The key shown for each of the editor's actions, read from the table above.
 *
 * Toolbars and menus take their hints from here. Written by hand beside each
 * button they had drifted: Selection, Rectangle, Ellipse and Copy From each
 * showed a key that did something else.
 */
export const EDITOR_SHORTCUT_HINTS: Readonly<Partial<Record<keyof EditorShortcutActions, string>>> = (() => {
  const names = new Map<() => void, keyof EditorShortcutActions>();
  // Every action present, each standing for its own name.
  const everyAction = new Proxy({} as Required<EditorShortcutActions>, {
    get(made, name: keyof EditorShortcutActions) {
      if (!made[name]) {
        made[name] = () => {};
        names.set(made[name], name);
      }
      return made[name];
    },
  });
  const hints: Partial<Record<keyof EditorShortcutActions, string>> = {};
  for (const shortcut of createEditorShortcuts(everyAction)) {
    const name = names.get(shortcut.action);
    // An action with two keys (Redo) shows its first.
    if (name) hints[name] ??= shortcutHint(shortcut);
  }
  return hints;
})();
