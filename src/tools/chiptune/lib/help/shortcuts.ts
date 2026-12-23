/**
 * Every keyboard shortcut in the studio, in one list.
 *
 * The tool teaches its shortcuts through tooltips, which only works if you
 * already hovered the right button. This is the list you open when you did not.
 *
 * @module tools/chiptune/lib/help/shortcuts
 */

export interface Shortcut {
  keys: string;
  action: string;
  /** Extra context, where the key alone does not explain it. */
  note?: string;
}

export interface ShortcutGroup {
  id: string;
  title: string;
  shortcuts: Shortcut[];
}

/**
 * Rendered with the platform's own modifier name.
 *
 * A Mac user reading "Ctrl+Z" tries Ctrl and nothing happens, so the symbol is
 * substituted rather than listed as "Ctrl/Cmd" — which is unreadable in a table.
 */
export const MOD = "Mod";

export function forPlatform(keys: string, isMac: boolean): string {
  return keys.replaceAll(MOD, isMac ? "⌘" : "Ctrl");
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    id: "transport",
    title: "Playing",
    shortcuts: [
      { keys: "Space", action: "Play or pause", note: "On a button or switch, Space works that instead" },
      { keys: "Esc", action: "Stop" },
      { keys: "Click the ruler", action: "Jump to a point in the song" },
    ],
  },
  {
    id: "document",
    title: "The song",
    shortcuts: [
      { keys: `${MOD}+S`, action: "Save" },
      { keys: `${MOD}+Z`, action: "Undo" },
      { keys: `${MOD}+Shift+Z / ${MOD}+Y`, action: "Redo" },
      { keys: "?", action: "Open this help" },
    ],
  },
  {
    id: "roll-tools",
    title: "Piano roll tools",
    shortcuts: [
      { keys: "D", action: "Draw notes" },
      { keys: "S", action: "Select notes" },
      { keys: "E", action: "Erase notes" },
    ],
  },
  {
    id: "roll-keyboard",
    title: "Editing notes without a mouse",
    shortcuts: [
      { keys: "Tab", action: "Move focus into the piano roll" },
      { keys: "↑ ↓", action: "Move between notes" },
      { keys: "Home / End", action: "First or last note" },
      { keys: "← →", action: "Move the note earlier or later", note: "By one snap step" },
      { keys: "Shift+← →", action: "Make the note shorter or longer" },
      { keys: "Shift+↑ ↓", action: "Transpose the note a semitone" },
      { keys: "Enter", action: "Add a note after this one, at the same pitch" },
      { keys: "Delete", action: "Remove the note" },
    ],
  },
  {
    id: "canvas",
    title: "Getting around",
    shortcuts: [
      { keys: "Wheel", action: "Scroll the pitch range" },
      { keys: `${MOD}+Wheel`, action: "Zoom" },
      { keys: "Pinch", action: "Zoom, on a touchscreen" },
      { keys: "Long press", action: "Open a context menu, on a touchscreen" },
    ],
  },
];

/** Flattened, for a test that no key is bound to two different things. */
export function allShortcuts(): Shortcut[] {
  return SHORTCUT_GROUPS.flatMap((group) => group.shortcuts);
}
