/**
 * The IDE's keyboard shortcuts, as the shortcuts sheet lists them. Each has an
 * id, so whatever must cover every shortcut can name them all.
 *
 * @module tools/ide/lib/shortcuts
 */

import { formatShortcutHint, isInputField } from "@/core/hooks/useKeyboardShortcuts";

/**
 * Whether a "?" pressed on this target can be the help key. It cannot where
 * it is a character somebody is typing: a field, the editor, or anything
 * that says it takes typing (the terminal's panel does).
 */
export function isHelpKeyTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return true;
  if (isInputField(target)) return false;
  return !target.closest('.monaco-editor, [role="textbox"], [data-takes-typing]');
}

/** What answers Space and Enter itself, once somebody has tabbed to it. */
const PRESSABLE = 'button, a[href], summary, [role="button"], [role="tab"], [role="switch"], [role="checkbox"]';

/**
 * Whether a key pressed while the machine runs is the machine's. The page's
 * listener is on the window, so it hears every key there is, and used to
 * take every one the machine has a key for: a name typed into Save As
 * arrived with letters missing.
 *
 * A key is the page's own in a field, the editor, the terminal, a dialog or
 * an open menu, and anywhere at all while a dialog is open. Tab is never the
 * machine's, or nobody at a keyboard could leave. Space and Enter press a
 * control somebody tabbed to; on one that only kept the focus from a click
 * they are the machine's, because Run was just clicked and what is typed
 * next is for the machine.
 */
export function isMachineKey(event: Pick<KeyboardEvent, "key" | "target">): boolean {
  if (event.key === "Tab") return false;
  if (typeof document !== "undefined" && document.querySelector('[aria-modal="true"]')) return false;
  const { target } = event;
  if (!(target instanceof HTMLElement)) return true;
  if (isInputField(target)) return false;
  if (target.closest('.monaco-editor, [role="textbox"], [data-takes-typing], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]')) return false;
  if (event.key === " " || event.key === "Enter") {
    const control = target.closest(PRESSABLE);
    if (control?.matches(":focus-visible")) return false;
  }
  return true;
}

export const IDE_SHORTCUTS = [
  { category: "Editing", items: [
    { id: "assemble", keys: "Ctrl+B", action: "Assemble / Compile BASIC" },
    { id: "buildAndRun", keys: "Ctrl+Shift+B", action: "Build & Run" },
    { id: "saveSource", keys: "Ctrl+S", action: "Save the program in this browser" },
    { id: "downloadSource", keys: "Ctrl+Shift+S", action: "Download source file" },
    { id: "downloadBinary", keys: "Ctrl+Shift+E", action: "Download binary" },
  ]},
  { category: "Execution", items: [
    { id: "runPause", keys: "F5", action: "Run / Pause" },
    { id: "stepOver", keys: "F10", action: "Step Over" },
    { id: "stepInto", keys: "F11", action: "Step Into" },
    { id: "stepOut", keys: "Shift+F11", action: "Step Out" },
  ]},
  { category: "General", items: [
    { id: "help", keys: "?", action: "Show this help" },
    { id: "terminalTab", keys: "Ctrl+I", action: "Send a tab in the terminal (Tab moves on)" },
  ]},
] as const;

export type IdeShortcutId = (typeof IDE_SHORTCUTS)[number]["items"][number]["id"];

const KEYS = new Map<IdeShortcutId, string>(IDE_SHORTCUTS.flatMap((group) => group.items.map((item) => [item.id, item.keys] as const)));

/**
 * Shortcuts whose Ctrl is the Control key on every keyboard. The terminal
 * sends Ctrl and a letter to the machine as a control code, which Command
 * does not do.
 */
const CONTROL_KEY_ONLY: ReadonlySet<IdeShortcutId> = new Set(["terminalTab"]);

/**
 * A shortcut's keys as this keyboard has them. The page's key handler takes
 * Command where it takes Ctrl, so on a Mac the hint says Cmd.
 *
 * `onMac` comes from `useIsMac()`: the toolbar and the status bar are in the
 * built page, which cannot ask.
 */
export function shortcutLabel(id: IdeShortcutId, onMac: boolean): string {
  const keys = KEYS.get(id) ?? "";
  return CONTROL_KEY_ONLY.has(id) ? keys : formatShortcutHint(keys, onMac);
}
