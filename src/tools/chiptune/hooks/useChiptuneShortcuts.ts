"use client";

import { useCallback, useMemo } from "react";

import { useKeyboardShortcutsBase, type ShortcutWithAction } from "@/core/hooks/useKeyboardShortcutsBase";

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

  const shortcuts = useMemo<ShortcutWithAction[]>(
    () => [
      { key: " ", description: "Play or pause", action: playPause },
      { key: "Escape", description: "Stop", action: stop },
      { key: "?", description: "Help", action: help },
      { key: "s", ctrl: true, description: "Save", action: save },
      { key: "z", ctrl: true, description: "Undo", action: undo },
      { key: "z", ctrl: true, shift: true, description: "Redo", action: redo },
      // The key the toolbar's Redo tooltip names, as in the other editors.
      { key: "y", ctrl: true, description: "Redo", action: redo },
      { key: "d", description: "Draw notes", action: () => setTool("draw") },
      // Bare "s" selects; `Mod+S` above saves. The base hook matches modifiers
      // exactly, so the two do not collide.
      { key: "s", description: "Select notes", action: () => setTool("select") },
      { key: "e", description: "Erase notes", action: () => setTool("erase") },
    ],
    [playPause, stop, save, undo, redo, help, setTool],
  );

  /**
   * Which shortcuts are live.
   *
   * Editing a read-only song is refused here rather than in each handler, so a
   * built-in song cannot be changed by a key that the toolbar has disabled.
   */
  const getAction = useCallback(
    (shortcut: ShortcutWithAction) => {
      if (readOnly && ["s", "z", "y"].includes(shortcut.key ?? "") && shortcut.ctrl) return undefined;
      return shortcut.action;
    },
    [readOnly],
  );

  useKeyboardShortcutsBase({ enabled, shortcuts, getAction });
}
