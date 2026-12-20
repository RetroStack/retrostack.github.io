/**
 * Main Character Editor State Management Hook
 *
 * The central orchestration hook for the character editor. Coordinates:
 * - Character selection (single + batch) via useCharacterSelection
 * - Pixel/transform operations via useCharacterTransforms
 * - CRUD operations (add/delete/copy) via useCharacterCRUD
 * - Undo/redo history with timeline slider via useUndoRedo
 * - Dirty state tracking for unsaved changes detection
 *
 * This is the primary hook used by EditView to manage the entire
 * editor state. All other character-editor hooks are composed here.
 *
 * @module hooks/character-editor/useCharacterEditor
 */
"use client";

import { useCallback } from "react";
import { Character, CharacterSet, CharacterSetConfig, cloneCharacter } from "@/tools/character-editor/lib/types";
import { useDirtyHistory } from "@/core/editor/hooks/useDirtyHistory";
import { deepClone } from "@/core/lib/deepClone";
import type { HistoryEntry } from "@/core/editor/lib/types";
import { useCharacterSelection, UseCharacterSelectionResult } from "./useCharacterSelection";
import { useCharacterTransforms, UseCharacterTransformsResult, EditorState } from "./useCharacterTransforms";
import { useCharacterCRUD, UseCharacterCRUDResult } from "./useCharacterCRUD";

// Re-export EditorState for consumers
export type { EditorState } from "./useCharacterTransforms";

export interface UseCharacterEditorResult
  extends
    Omit<UseCharacterSelectionResult, "adjustSelectionAfterDelete" | "resetSelection">,
    UseCharacterTransformsResult,
    UseCharacterCRUDResult {
  /** Current characters */
  characters: Character[];
  /** Character set configuration */
  config: CharacterSetConfig;
  /** Undo */
  undo: () => void;
  /** Redo */
  redo: () => void;
  /** Can undo */
  canUndo: boolean;
  /** Can redo */
  canRedo: boolean;
  /** Whether what is on screen differs from what was last saved or opened */
  isDirty: boolean;
  /** Record the state of the render this came from as saved */
  markSaved: () => void;
  /** Open a set that was just read from the library: a fresh history, and saved */
  reset: (characterSet: CharacterSet) => void;
  /** Open a recovered draft: a fresh history, and unsaved until it is saved */
  recover: (characterSet: CharacterSet) => void;
  /** Replace every character and the dimensions as one step of the history */
  replaceState: (next: EditorState, label?: string) => void;
  /** Full history timeline for slider display */
  history: HistoryEntry<EditorState>[];
  /** Current position in history */
  historyIndex: number;
  /** Jump to a specific point in history */
  jumpToHistory: (index: number) => void;
  /** Total number of history entries */
  totalHistoryEntries: number;
  /** Start batching changes (for drag operations) */
  startBatch: () => void;
  /** End batching and commit as single history entry */
  endBatch: (label?: string) => void;
  /** Clear all history entries */
  clearHistory: () => void;
}

/**
 * Main editor state management hook
 *
 * Coordinates:
 * - Character selection (useCharacterSelection)
 * - Transform operations (useCharacterTransforms)
 * - CRUD operations (useCharacterCRUD)
 * - Undo/redo history (useUndoRedo)
 * - Dirty state tracking
 */
/**
 * Upper bound on retained undo steps.
 *
 * Each entry holds a full copy of the editor state, including every character
 * in the set. On the largest built-in set that is roughly 2 MB per entry, so
 * without a bound a long editing session grows without limit until the tab
 * runs out of memory. 100 matches the binary editor, which has always been
 * bounded, and is far more undo depth than the UI exposes.
 */
const MAX_HISTORY_ENTRIES = 100;

export function useCharacterEditor(initialCharacterSet: CharacterSet | null): UseCharacterEditorResult {
  // Initialize state
  const initialState: EditorState = initialCharacterSet
    ? {
        characters: initialCharacterSet.characters.map(cloneCharacter),
        config: { ...initialCharacterSet.config },
      }
    : {
        characters: [],
        config: { width: 8, height: 8, padding: "right", bitDirection: "msb" },
      };

  // The undo history, which also knows which of its states is the saved one
  const {
    state: editorState,
    setState: setEditorState,
    resetState: resetEditorState,
    undo,
    redo,
    canUndo,
    canRedo,
    history,
    historyIndex,
    jumpToHistory,
    totalHistoryEntries,
    startBatch,
    endBatch,
    clearHistory,
    isDirty,
    markSaved,
  } = useDirtyHistory<EditorState>(initialState, MAX_HISTORY_ENTRIES);

  // Every edit goes through here, as one step of the history
  const updateState = useCallback(
    (updater: (state: EditorState) => EditorState, label?: string) => {
      setEditorState(updater(deepClone(editorState)), label);
    },
    [editorState, setEditorState],
  );

  // Selection management
  const selection = useCharacterSelection({
    characterCount: editorState.characters.length,
    initialIndex: 0,
  });

  // Transform operations
  const transforms = useCharacterTransforms({
    updateState,
    selectedIndices: selection.selectedIndices,
    selectedIndex: selection.selectedIndex,
    characters: editorState.characters,
  });

  // CRUD operations
  const crud = useCharacterCRUD({
    updateState,
    selectedIndices: selection.selectedIndices,
    selectedIndex: selection.selectedIndex,
    characterCount: editorState.characters.length,
    onSelectionChange: selection.setSelectedIndex,
    onClearBatchSelection: selection.clearBatchSelection,
  });

  const open = useCallback(
    (characterSet: CharacterSet, unsaved: boolean) => {
      resetEditorState(
        {
          characters: characterSet.characters.map(cloneCharacter),
          config: { ...characterSet.config },
        },
        { unsaved },
      );
      selection.resetSelection(0);
    },
    [resetEditorState, selection],
  );

  const reset = useCallback((characterSet: CharacterSet) => open(characterSet, false), [open]);

  // What autosave kept is in no store: Save has to be on offer, and leaving has to warn.
  const recover = useCallback((characterSet: CharacterSet) => open(characterSet, true), [open]);

  // A full snapshot restore. An edit like any other, so undo takes it back.
  const replaceState = useCallback(
    (next: EditorState, label?: string) => {
      updateState(() => ({ characters: next.characters.map(cloneCharacter), config: { ...next.config } }), label);
      // The replacement may be shorter than the set it replaces.
      const last = Math.max(0, next.characters.length - 1);
      if (selection.selectedIndex > last) selection.resetSelection(last);
    },
    [updateState, selection],
  );

  return {
    // State
    characters: editorState.characters,
    config: editorState.config,

    // Selection (from useCharacterSelection)
    selectedIndex: selection.selectedIndex,
    setSelectedIndex: selection.setSelectedIndex,
    batchSelection: selection.batchSelection,
    toggleBatchSelection: selection.toggleBatchSelection,
    clearBatchSelection: selection.clearBatchSelection,
    selectAll: selection.selectAll,
    selectIndices: selection.selectIndices,
    selectedIndices: selection.selectedIndices,

    // Transforms (from useCharacterTransforms)
    toggleSelectedPixel: transforms.toggleSelectedPixel,
    setSelectedPixel: transforms.setSelectedPixel,
    getSelectedPixelState: transforms.getSelectedPixelState,
    rotateSelected: transforms.rotateSelected,
    shiftSelected: transforms.shiftSelected,
    invertSelected: transforms.invertSelected,
    flipSelectedHorizontal: transforms.flipSelectedHorizontal,
    flipSelectedVertical: transforms.flipSelectedVertical,
    clearSelected: transforms.clearSelected,
    fillSelected: transforms.fillSelected,
    centerSelected: transforms.centerSelected,
    scaleSelected: transforms.scaleSelected,

    // CRUD (from useCharacterCRUD)
    addCharacter: crud.addCharacter,
    insertCharacterAfter: crud.insertCharacterAfter,
    addCharacters: crud.addCharacters,
    duplicateSelected: crud.duplicateSelected,
    deleteSelected: crud.deleteSelected,
    copyCharacter: crud.copyCharacter,
    resizeCharacters: crud.resizeCharacters,
    updateCharacter: crud.updateCharacter,
    setCharacters: crud.setCharacters,
    replaceCharactersAtIndices: crud.replaceCharactersAtIndices,

    // Undo/redo
    undo,
    redo,
    canUndo,
    canRedo,
    history,
    historyIndex,
    jumpToHistory,
    totalHistoryEntries,
    startBatch,
    endBatch,
    clearHistory,

    // Dirty state
    isDirty,
    markSaved,
    reset,
    recover,
    replaceState,
  };
}
