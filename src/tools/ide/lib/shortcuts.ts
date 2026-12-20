/**
 * The IDE's keyboard shortcuts, as the shortcuts sheet lists them. Each has an
 * id, so whatever must cover every shortcut can name them all.
 *
 * @module tools/ide/lib/shortcuts
 */

import { isInputField } from "@/core/hooks/useKeyboardShortcuts";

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

export const IDE_SHORTCUTS = [
  { category: "Editing", items: [
    { id: "assemble", keys: "Ctrl+B", action: "Assemble / Compile BASIC" },
    { id: "buildAndRun", keys: "Ctrl+Shift+B", action: "Build & Run" },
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
  ]},
] as const;

export type IdeShortcutId = (typeof IDE_SHORTCUTS)[number]["items"][number]["id"];
