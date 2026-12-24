/**
 * Character ROM Editor - the edit view's keyboard
 *
 * Moving between characters, and the table that binds every key the editor
 * answers to. The page owns what the keys do; this names them and listens.
 *
 * @module tools/character-editor/views/edit/useEditShortcuts
 */
"use client";

import { useCallback, useMemo } from "react";
import { useKeyboardShortcuts, createEditorShortcuts } from "@/tools/character-editor/hooks/useKeyboardShortcuts";
import type { useCharacterEditor } from "@/tools/character-editor/hooks/useCharacterEditor";
import type { useDrawingTools } from "@/tools/character-editor/hooks/useDrawingTools";
import type { UseModalManagerResult } from "@/core/hooks/useModalManager";
import type { CharacterEditorModal } from "@/tools/character-editor/lib/modals";

type ShortcutActions = Parameters<typeof createEditorShortcuts>[0];

export interface UseEditShortcutsOptions {
  editor: ReturnType<typeof useCharacterEditor>;
  drawingTools: ReturnType<typeof useDrawingTools>;
  modals: UseModalManagerResult<CharacterEditorModal>;
  handleSave: ShortcutActions["save"];
  askToDeleteCharacters: ShortcutActions["deleteSelected"];
  handleExport: NonNullable<ShortcutActions["exportSet"]>;
  openSaveAsDialog: NonNullable<ShortcutActions["saveAs"]>;
  handleReset: NonNullable<ShortcutActions["resetChanges"]>;
  handleZoomToFit: NonNullable<ShortcutActions["zoomToFit"]>;
  /**
   * The shortcuts are the editor's, so they are off while anything is open
   * over it: a dialog, the recovery question, the tips, a context menu.
   * Otherwise "i" inverts the character behind a confirmation and "e" leaves
   * for the export wizard from under a form.
   */
  enabled: boolean;
}

export function useEditShortcuts({
  editor,
  drawingTools,
  modals,
  handleSave,
  askToDeleteCharacters,
  handleExport,
  openSaveAsDialog,
  handleReset,
  handleZoomToFit,
  enabled,
}: UseEditShortcutsOptions) {
  // Navigation handlers
  const totalCharacters = editor.characters.length;

  const navigatePrev = useCallback(() => {
    if (editor.selectedIndex > 0) {
      editor.setSelectedIndex(editor.selectedIndex - 1);
    }
  }, [editor]);

  const navigateNext = useCallback(() => {
    if (editor.selectedIndex < totalCharacters - 1) {
      editor.setSelectedIndex(editor.selectedIndex + 1);
    }
  }, [editor, totalCharacters]);

  const navigatePageUp = useCallback(() => {
    const newIndex = Math.max(0, editor.selectedIndex - 16);
    editor.setSelectedIndex(newIndex);
  }, [editor]);

  const navigatePageDown = useCallback(() => {
    const newIndex = Math.min(totalCharacters - 1, editor.selectedIndex + 16);
    editor.setSelectedIndex(newIndex);
  }, [editor, totalCharacters]);

  const navigateFirst = useCallback(() => {
    editor.setSelectedIndex(0);
  }, [editor]);

  const navigateLast = useCallback(() => {
    editor.setSelectedIndex(totalCharacters - 1);
  }, [editor, totalCharacters]);

  // Keyboard shortcuts
  const shortcuts = useMemo(
    () =>
      createEditorShortcuts({
        undo: editor.undo,
        redo: editor.redo,
        save: handleSave,
        rotateLeft: () => editor.rotateSelected("left"),
        rotateRight: () => editor.rotateSelected("right"),
        shiftUp: () => editor.shiftSelected("up"),
        shiftDown: () => editor.shiftSelected("down"),
        shiftLeft: () => editor.shiftSelected("left"),
        shiftRight: () => editor.shiftSelected("right"),
        invert: editor.invertSelected,
        flipHorizontal: editor.flipSelectedHorizontal,
        flipVertical: editor.flipSelectedVertical,
        selectAll: editor.selectAll,
        deleteSelected: askToDeleteCharacters,
        addCharacter: editor.addCharacter,
        duplicateSelected: editor.duplicateSelected,
        showHelp: () => modals.open("shortcuts-help"),
        // Navigation
        navigatePrev,
        navigateNext,
        navigatePageUp,
        navigatePageDown,
        navigateFirst,
        navigateLast,
        goToCharacter: () => modals.open("goto"),
        showAsciiMap: () => modals.open("ascii-map"),
        showTextPreview: () => modals.open("text-preview"),
        showSnapshots: () => modals.open("snapshots"),
        showNotes: () => modals.open("notes"),
        // Toolbar actions
        exportSet: handleExport,
        importSet: () => modals.open("import"),
        pasteHex: () => modals.open("hex-paste"),
        shareSet: () => modals.open("share"),
        saveAs: openSaveAsDialog,
        editMetadata: () => modals.open("metadata"),
        resetChanges: handleReset,
        reorderCharacters: () => modals.open("reorder"),
        copyFromSet: () => modals.open("copy"),
        zoomToFit: handleZoomToFit,
        // Drawing tools
        selectPencil: () => drawingTools.setTool("pencil"),
        selectBrush: () => drawingTools.setTool("brush"),
        selectLine: () => drawingTools.setTool("line"),
        selectRectangle: () => drawingTools.setTool("rectangle"),
        selectEllipse: () => drawingTools.setTool("ellipse"),
        selectFill: () => drawingTools.setTool("fill"),
        selectSelection: () => drawingTools.setTool("select"),
        toggleDrawMode: drawingTools.toggleDrawMode,
        // Selection operations
        copySelection: drawingTools.hasSelection() ? drawingTools.copyToClipboard : undefined,
        cutSelection: drawingTools.hasSelection() ? drawingTools.cutSelection : undefined,
        pasteSelection: drawingTools.hasClipboard() ? drawingTools.pasteFromClipboard : undefined,
        deleteSelectionPixels: drawingTools.hasSelection() ? drawingTools.deleteSelection : undefined,
        cancelSelection: drawingTools.hasSelection()
          ? () => {
              // If there's a pending move, cancel it first; otherwise cancel selection
              if (drawingTools.state.pendingMove) {
                drawingTools.cancelMove();
              } else {
                drawingTools.cancelSelection();
              }
            }
          : undefined,
        commitSelectionMove: drawingTools.state.pendingMove ? drawingTools.commitMove : undefined,
      }),
    [
      editor,
      askToDeleteCharacters,
      handleSave,
      handleExport,
      handleReset,
      handleZoomToFit,
      openSaveAsDialog,
      navigatePrev,
      navigateNext,
      navigatePageUp,
      navigatePageDown,
      navigateFirst,
      navigateLast,
      drawingTools,
      modals,
    ],
  );

  useKeyboardShortcuts(shortcuts, { enabled });
  return { shortcuts, totalCharacters, navigatePrev, navigateNext, navigatePageUp, navigatePageDown, navigateFirst, navigateLast };
}
