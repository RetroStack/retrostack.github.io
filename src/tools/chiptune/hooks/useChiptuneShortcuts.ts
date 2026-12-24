"use client";

import { useCallback, useMemo } from "react";

import { useKeyboardShortcutsBase, type ShortcutWithAction } from "@/core/hooks/useKeyboardShortcutsBase";
import { CHIPTUNE_BINDINGS, type ChiptuneBindingId } from "@/tools/chiptune/lib/help/shortcuts";

export interface ChiptuneShortcutHandlers {
  playPause: () => void;
  stop: () => void;
  save: () => void;
  undo: () => void;
  redo: () => void;
  help: () => void;
  setTool: (tool: "draw" | "select" | "erase") => void;
}

export interface UseChiptuneShortcutsOptions {
  handlers: ChiptuneShortcutHandlers;
  /** Off while a modal owns the keyboard, or the song has not loaded. */
  enabled?: boolean;
  /** Editing shortcuts are refused on a built-in song. */
  readOnly?: boolean;
}

/** Controls that Space works: pressing it there is a click on the control. */
const TAKES_SPACE = "button, [role=button], [role=switch], [role=option]";
/** An open list or menu, or the button holding one open. Escape closes it. */
const OPEN_POPOVER = '[role=listbox], [role=menu], [aria-expanded="true"]';

/**
 * Whether what has focus takes the key itself.
 *
 * Space and Escape are heard on the whole page, and are taken from whatever
 * they were meant for: Space on a focused drum cell or switch started playback
 * and never reached the control, and Escape in an open list stopped the song as
 * well as closing the list. A plain button has no use for Escape, so Stop still
 * works after a click on Play.
 */
function focusHasItsOwnUseFor(key: string | undefined): boolean {
  if (key !== " " && key !== "Escape") return false;
  const focused = document.activeElement;
  if (!(focused instanceof HTMLElement)) return false;
  if (focused.closest(OPEN_POPOVER)) return true;
  return key === " " && focused.matches(TAKES_SPACE);
}

/**
 * The studio's keyboard.
 *
 * The toolbar already advertised `Mod+S`, `Mod+Z` and `Mod+Shift+Z` through
 * `DOCUMENT_ACTIONS`, and the help panel lists them, but nothing bound them —
 * so the tool was telling people about shortcuts that did nothing. This binds
 * exactly the set both of those name.
 *
 * Built on the shared base rather than a bare listener, which is what gives the
 * input-field guard: `Mod`-modified shortcuts still fire while a text box has
 * focus (Cmd+S should always save), while bare keys like Space and `?` do not,
 * or typing a song's name would start playback.
 */
export function useChiptuneShortcuts({ handlers, enabled = true, readOnly = false }: UseChiptuneShortcutsOptions): void {
  const { playPause, stop, save, undo, redo, help, setTool } = handlers;

  const shortcuts = useMemo<ShortcutWithAction[]>(() => {
    const actions: Record<ChiptuneBindingId, () => void> = {
      playPause,
      stop,
      help,
      save,
      undo,
      redo,
      draw: () => setTool("draw"),
      select: () => setTool("select"),
      erase: () => setTool("erase"),
    };
    // The keys are the table's, which the help reads too.
    return CHIPTUNE_BINDINGS.map((binding) => ({ ...binding, action: actions[binding.id] }));
  }, [playPause, stop, save, undo, redo, help, setTool]);

  /**
   * Which shortcuts are live.
   *
   * Editing a read-only song is refused here rather than in each handler, so a
   * built-in song cannot be changed by a key that the toolbar has disabled.
   */
  const getAction = useCallback(
    (shortcut: ShortcutWithAction) => {
      if (readOnly && ["s", "z", "y"].includes(shortcut.key ?? "") && shortcut.ctrl) return undefined;
      if (focusHasItsOwnUseFor(shortcut.key)) return undefined;
      return shortcut.action;
    },
    [readOnly],
  );

  useKeyboardShortcutsBase({ enabled, shortcuts, getAction });
}
