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

/** What a bound key does. The editor's keyboard hook gives each its handler. */
export type ChiptuneBindingId = "playPause" | "stop" | "help" | "save" | "undo" | "redo" | "draw" | "select" | "erase";

export interface ChiptuneBinding {
  id: ChiptuneBindingId;
  key: string;
  /** With Ctrl, or Command on an Apple keyboard */
  ctrl?: boolean;
  shift?: boolean;
  description: string;
}

/**
 * The keys the editor binds: the one list, read by the keyboard hook that
 * binds them and by the help that names them. They were two lists, and Esc
 * stopped the song for months before the help said so.
 */
export const CHIPTUNE_BINDINGS: readonly ChiptuneBinding[] = [
  { id: "playPause", key: " ", description: "Play or pause" },
  { id: "stop", key: "Escape", description: "Stop" },
  { id: "help", key: "?", description: "Help" },
  { id: "save", key: "s", ctrl: true, description: "Save" },
  { id: "undo", key: "z", ctrl: true, description: "Undo" },
  { id: "redo", key: "z", ctrl: true, shift: true, description: "Redo" },
  // The key the toolbar's Redo tooltip names, as in the other editors.
  { id: "redo", key: "y", ctrl: true, description: "Redo" },
  { id: "draw", key: "d", description: "Draw notes" },
  // Bare "s" selects; `Mod+S` above saves. Modifiers are matched exactly, so the two do not collide.
  { id: "select", key: "s", description: "Select notes" },
  { id: "erase", key: "e", description: "Erase notes" },
];

/** A binding as the help writes it: "Space", "Esc", "Mod+Shift+Z". */
export function writtenKeys(binding: ChiptuneBinding): string {
  const key = binding.key === " " ? "Space" : binding.key === "Escape" ? "Esc" : binding.key.toUpperCase();
  return [binding.ctrl && MOD, binding.shift && "Shift", key].filter(Boolean).join("+");
}

/** The help's row for what is bound to `id`: every key that does it, and what it does. */
function bound(id: ChiptuneBindingId, action?: string, note?: string): Shortcut {
  const bindings = CHIPTUNE_BINDINGS.filter((binding) => binding.id === id);
  return { keys: bindings.map(writtenKeys).join(" / "), action: action ?? bindings[0].description, ...(note && { note }) };
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    id: "transport",
    title: "Playing",
    shortcuts: [
      bound("playPause", undefined, "On a button or switch, Space works that instead"),
      bound("stop"),
      { keys: "Click the ruler", action: "Jump to a point in the song" },
    ],
  },
  {
    id: "document",
    title: "The song",
    shortcuts: [
      bound("save"),
      bound("undo"),
      bound("redo"),
      bound("help", "Open this help"),
    ],
  },
  {
    id: "roll-tools",
    title: "Piano roll tools",
    shortcuts: [
      bound("draw"),
      bound("select"),
      bound("erase"),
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
    id: "arrangement-keyboard",
    title: "Arranging without a mouse",
    shortcuts: [
      { keys: "Enter on a clip", action: "Open the clip in the pattern editor" },
      { keys: "← → on a clip", action: "Move the clip earlier or later", note: "By one snap step" },
      { keys: "Delete on a clip", action: "Remove the clip" },
      { keys: "← → on the ruler", action: "Move the play position a bar", note: "Home goes to the first bar" },
      { keys: "Add Clip in a track's menu", action: "Add a clip after the track's last" },
    ],
  },
  {
    id: "sound-keyboard",
    title: "Keys, drums and macros without a mouse",
    shortcuts: [
      { keys: "↑ ↓ on the piano keys", action: "Move to the next key", note: "Page Up and Page Down move an octave" },
      { keys: "Enter on a piano key", action: "Hear the note" },
      { keys: "Arrows in the drum grid", action: "Move between the steps and the drums", note: "Space turns a step on or off" },
      { keys: "← → on a macro", action: "Pick a step", note: "On the last step, → adds one" },
      { keys: "↑ ↓ on a macro", action: "Raise or lower the step" },
      { keys: "Delete on a macro", action: "Remove the last step" },
    ],
  },
  {
    id: "sound",
    title: "An instrument's macros",
    shortcuts: [
      { keys: "Alt+Click a step", action: "Start a macro's loop there", note: "Again takes it off" },
      { keys: "Shift+Click a step", action: "Start a macro's release there", note: "Again takes it off" },
    ],
  },
  {
    id: "canvas",
    title: "Getting around",
    shortcuts: [
      { keys: "Wheel", action: "Scroll the pitch range" },
      // A trackpad's pinch is this too. A touchscreen has the status bar's zoom buttons: one finger draws there.
      { keys: `${MOD}+Wheel`, action: "Zoom the timeline and the piano roll" },
    ],
  },
];

/** Flattened, for a test that no key is bound to two different things. */
export function allShortcuts(): Shortcut[] {
  return SHORTCUT_GROUPS.flatMap((group) => group.shortcuts);
}
