/**
 * Character ROM Editor - Edit View
 *
 * The main editing interface for character sets. This is the largest and
 * most complex view in the character editor, orchestrating:
 * - Pixel editing canvas (EditorCanvas)
 * - Character grid sidebar (EditorSidebar)
 * - Transform toolbar (rotate, flip, shift, etc.)
 * - History slider for undo/redo navigation
 * - Multiple modals (resize, import, copy, scale, etc.)
 * - Keyboard shortcuts for all operations
 * - Auto-save with recovery
 * - Snapshots for version management
 *
 * Uses useCharacterEditor hook for state management and coordinates
 * with useCharacterLibrary for persistence.
 *
 * @module app/tools/character-rom-editor/edit/EditView
 */
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useEditorDocumentActions } from "@/core/editor/hooks/useEditorDocumentActions";
import { EditorPageLayout } from "@/core/editor/layout/EditorPageLayout";
import type { EditorResponsiveConfig } from "@/core/editor/lib/types";
import { EditorCanvas } from "@/tools/character-editor/views/edit/components/EditorCanvas";
import { EditorSidebar } from "@/tools/character-editor/views/edit/components/EditorSidebar";
import { CharacterInfoSlot } from "@/tools/character-editor/views/edit/components/CharacterInfoSlot";
import { EditorViewportControls } from "@/tools/character-editor/views/edit/components/EditorViewportControls";
import { KeyboardShortcutsDisplay } from "@/tools/character-editor/views/edit/components/EditorFooter";
import { TransformToolbar } from "@/tools/character-editor/views/edit/components/TransformToolbar";
import { CharacterDisplay } from "@/tools/character-editor/components/character/CharacterDisplay";
import {
  CharacterContextMenu,
  useContextMenu,
} from "@/tools/character-editor/components/character/CharacterContextMenu";
import { KeyboardShortcutsHelp } from "@/tools/character-editor/components/help/KeyboardShortcutsHelp";
import { TipsOverlay } from "@/tools/character-editor/components/help/TipsOverlay";
import {
  SearchIcon,
  GridViewIcon,
  CloseIcon,
  ResizeIcon,
  ReorderIcon,
  OverlayIcon,
  SimilarIcon,
  TextPreviewIcon,
} from "@/core/components/icons/UIIcons";
import {
  ImportSetIcon,
  PasteHexIcon,
} from "@/core/components/icons/FileIcons";
import { MetadataEditModal } from "@/tools/character-editor/components/modals/MetadataEditModal";
import { leaveQuestion, type LeaveReason } from "@/tools/character-editor/lib/leaveQuestion";
import {
  planSnapshotRestore,
  type RestoredSnapshot,
  type SnapshotRestorePlan,
} from "@/tools/character-editor/lib/snapshotRestore";
import { ResizeModal } from "./modals/ResizeModal";
import { ImportCharactersModal } from "./modals/ImportCharactersModal";
import { CopyCharacterModal } from "./modals/CopyCharacterModal";
import { ReorderModal } from "./modals/ReorderModal";
import { ScaleModal } from "./modals/ScaleModal";
import { GoToCharacterModal } from "./modals/GoToCharacterModal";
import { AsciiMapModal } from "./modals/AsciiMapModal";
import { TextPreviewModal } from "./modals/TextPreviewModal";
import { SnapshotsModal } from "./modals/SnapshotsModal";
import { ShareModal } from "./modals/ShareModal";
import { OverlaySearchModal } from "./modals/OverlaySearchModal";
import { SimilarCharactersModal } from "./modals/SimilarCharactersModal";
import { NotesModal } from "./modals/NotesModal";
import { HexPasteModal } from "./modals/HexPasteModal";
import { ConfirmDialog } from "@/core/components/ConfirmDialog";
import { RecoverChangesDialog } from "@/core/components/dialogs/RecoverChangesDialog";
import { useCharacterLibrary } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { useAutoSave } from "@/tools/character-editor/hooks/useAutoSave";
import { AutoSaveFailedBadge } from "@/core/editor/components/AutoSaveFailedBadge";
import { RECOVERY_COPY_NOT_SAVED, useAutoSaveFailureNotice } from "@/core/editor/hooks/useAutoSaveFailureNotice";
import { useKeyboardShortcuts, createEditorShortcuts, EDITOR_SHORTCUT_HINTS } from "@/tools/character-editor/hooks/useKeyboardShortcuts";
import { KEEPS_ONE_CHARACTER } from "@/tools/character-editor/hooks/useCharacterCRUD";
import { fitCharacters } from "@/tools/character-editor/lib/transforms";
import { useSnapshots } from "@/tools/character-editor/hooks/useSnapshots";
import { useNotes } from "@/tools/character-editor/hooks/useNotes";
import { useToolTipsOverlay } from "@/core/hooks/useToolContext";
import { useCharacterEditor } from "@/tools/character-editor/hooks/useCharacterEditor";
import { useDrawingTools } from "@/tools/character-editor/hooks/useDrawingTools";
import { useEditorModals } from "@/tools/character-editor/hooks/useEditorModals";
import { CharacterSet, AnchorPoint, Character } from "@/tools/character-editor/lib/types";
import { CHARACTER_EDITOR_PATH, copiedSet, editHref } from "@/tools/character-editor/lib/library/setActions";
import { getBrushPixels } from "@/tools/character-editor/lib/drawing";
import { getActiveColors, CustomColors } from "@/tools/character-editor/lib/data/colorPresets";
import { base64ToBinary, parseCharacterRom } from "@/tools/character-editor/lib/import/binary";
import { useToast } from "@/core/components/toast/useToast";
import { DrawingToolbar } from "@/tools/character-editor/views/edit/components/DrawingToolbar";
import { useIsSmallScreen } from "@/core/hooks/useMediaQuery";
import { useCharacterAgentTools } from "@/tools/character-editor/views/edit/useCharacterAgentTools";
import { useDocumentAgentTools } from "@/tools/character-editor/views/edit/useDocumentAgentTools";
import type { EditAgentState } from "@/tools/character-editor/views/edit/agentState";
import { isImeComposing } from "@/core/lib/utils/composition";

/** What leaving with unsaved changes asks, from the back button or an agent. */
const LEAVE_WARNING = {
  title: "Unsaved Changes",
  message: "You have unsaved changes. Are you sure you want to leave? Your changes will be lost.",
  confirmLabel: "Leave",
};

/**
 * Edit view for the Character ROM Editor
 */
export function Page() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // `file` is the parameter a link from Files carries, as it does for every file
  // type; a set's file has the set's id.
  const id = searchParams.get("id") ?? searchParams.get("file");
  const isSmallScreen = useIsSmallScreen();

  const library = useCharacterLibrary();
  const { getById, save, deleteSet, togglePinned, loading: libraryLoading } = library;
  const toast = useToast();

  // Loading and error states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [characterSet, setCharacterSet] = useState<CharacterSet | null>(null);

  // Editor state
  const editor = useCharacterEditor(characterSet);

  // Drawing tools state
  const drawingTools = useDrawingTools({
    getCharacter: () => editor.characters[editor.selectedIndex] || { pixels: [] },
    getCharacterIndex: () => editor.selectedIndex,
    // A selection move names the character it was made on; everything else
    // draws on the one being shown.
    updateCharacter: (char, index) => {
      editor.updateCharacter(index ?? editor.selectedIndex, char);
    },
    startBatch: editor.startBatch,
    endBatch: editor.endBatch,
  });

  // Color settings
  const [colors, setColors] = useState<CustomColors>(getActiveColors());

  // Zoom state
  const [zoom, setZoom] = useState(20);
  const minZoom = 8;
  const maxZoom = 100;

  // Canvas container ref for zoom-to-fit
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  // The id of the set the editor holds, or is in the middle of reading
  const openedIdRef = useRef<string | null>(null);

  // Overlay state (declared here so handleZoomToFit can access it)
  const [overlayCharacterSet, setOverlayCharacterSet] = useState<CharacterSet | null>(null);
  const [overlayMode, setOverlayMode] = useState<"stretch" | "pixel" | "side-by-side">("pixel");

  // Zoom to fit handler - calculates optimal zoom based on container and character size
  const handleZoomToFit = useCallback(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    // Get current dimensions directly from the element
    const rect = container.getBoundingClientRect();
    const containerWidth = rect.width;
    const containerHeight = rect.height;
    const charWidth = editor.config.width;
    const charHeight = editor.config.height;

    if (containerWidth === 0 || containerHeight === 0) return;

    // Account for padding and grid lines (add some margin for visual comfort)
    const padding = 40;
    let availableWidth = containerWidth - padding;
    const availableHeight = containerHeight - padding;

    // In side-by-side mode, each canvas gets half the width minus the gap
    if (overlayMode === "side-by-side" && overlayCharacterSet) {
      const gap = 16; // gap-4 = 1rem = 16px
      availableWidth = (containerWidth - gap) / 2 - padding;
    }

    // Calculate the maximum zoom that fits both dimensions
    const maxZoomWidth = availableWidth / charWidth;
    const maxZoomHeight = availableHeight / charHeight;
    const optimalZoom = Math.floor(Math.min(maxZoomWidth, maxZoomHeight));

    // Clamp to valid zoom range
    const clampedZoom = Math.max(minZoom, Math.min(maxZoom, optimalZoom));
    setZoom(clampedZoom);
  }, [editor.config.width, editor.config.height, overlayMode, overlayCharacterSet]);

  // Auto-adjust zoom when entering side-by-side mode if current zoom is too large
  useEffect(() => {
    if (overlayMode === "side-by-side" && overlayCharacterSet) {
      const container = canvasContainerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const gap = 16;
      const padding = 40;
      const availableWidth = (rect.width - gap) / 2 - padding;
      const charWidth = editor.config.width;

      // If current zoom would make the canvas wider than available space, zoom to fit
      const maxZoomForWidth = availableWidth / charWidth;
      if (zoom > maxZoomForWidth) {
        handleZoomToFit();
      }
    }
  }, [overlayMode, overlayCharacterSet, zoom, editor.config.width, handleZoomToFit]);

  // Cancel selection when navigating to a different character
  useEffect(() => {
    if (drawingTools.state.selection) {
      // Commit any pending move before clearing
      if (drawingTools.state.pendingMove) {
        drawingTools.commitMove();
      } else {
        drawingTools.cancelSelection();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Only run when selectedIndex changes
  }, [editor.selectedIndex]);

  // Hover coordinates state (for pixel coordinate display)
  const [hoverCoords, setHoverCoords] = useState<{ x: number; y: number } | null>(null);

  // Callback to get hover preview pixels (used for immediate rendering)
  const getHoverPreview = useCallback(
    (row: number, col: number) => {
      const tool = drawingTools.state.tool;
      const brushSize = drawingTools.state.brushSize;

      // For brush, show the actual brush preview with fill
      if (tool === "brush") {
        const pixels = getBrushPixels(row, col, brushSize);
        return { pixels, type: "brush" as const };
      }

      // For pencil and other tools, show the cursor outline indicator
      return { pixels: [{ row, col }], type: "cursor" as const };
    },
    [drawingTools.state.tool, drawingTools.state.brushSize],
  );

  // Stable callback for pixel hover - only updates state when coordinates actually change
  const handleCanvasPixelHover = useCallback((row: number, col: number) => {
    setHoverCoords((prev) => {
      // Only update if coordinates actually changed
      if (prev && prev.x === col && prev.y === row) {
        return prev;
      }
      return { x: col, y: row };
    });
  }, []);

  // Stable callback for pixel leave
  const handleCanvasPixelLeave = useCallback(() => {
    setHoverCoords(null);
    drawingTools.handlePointerLeave();
  }, [drawingTools]);

  // Modal state management - replaces 20+ individual useState calls
  const modals = useEditorModals();

  // Loading/action states for operations that need them
  const [deleting, setDeleting] = useState(false);
  const [savingAs, setSavingAs] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  // Input values for dialogs that need associated data
  const [saveAsName, setSaveAsName] = useState("");
  const [duplicateName, setDuplicateName] = useState("");
  // Why the last Save As or Duplicate was refused, shown in its dialog
  const [saveAsError, setSaveAsError] = useState<string | null>(null);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);

  // Context menu state
  const { contextMenu, showContextMenu, hideContextMenu } = useContextMenu();

  // Auto-save
  const autoSave = useAutoSave({
    characterSetId: id,
    characters: editor.characters,
    config: editor.config,
    selectedIndex: editor.selectedIndex,
    isDirty: editor.isDirty,
    enabled: !!characterSet,
  });

  // The recovery copy is written unattended. When it cannot be, say so once.
  useAutoSaveFailureNotice(autoSave.saveFailed, RECOVERY_COPY_NOT_SAVED.detail);

  // Snapshots
  const snapshots = useSnapshots({
    characterSetId: id,
    enabled: !!characterSet,
  });

  // Notes
  const notes = useNotes({
    characterSetId: id,
    enabled: !!characterSet,
  });

  // Tips overlay
  const tipsOverlay = useToolTipsOverlay({
    enabled: !!characterSet,
  });

  // Handle snapshot save
  const handleSnapshotSave = useCallback(
    async (name: string) => {
      const success = await snapshots.saveNewSnapshot(name, editor.characters, editor.config);
      if (success) {
        toast.success("Snapshot saved");
      } else {
        toast.error("Could not save the snapshot");
      }
      return success;
    },
    [snapshots, editor.characters, editor.config, toast],
  );

  // Handle snapshot restore (partial or full). Answers what was done, for the agent's result.
  const handleSnapshotRestore = useCallback(
    (restored: RestoredSnapshot, selectedIndices: Set<number>, snapshotName?: string): SnapshotRestorePlan | null => {
      if (!characterSet) return null;
      const plan = planSnapshotRestore(restored, selectedIndices, {
        characters: editor.characters,
        config: editor.config,
      });

      if (plan.kind === "full") {
        // One step of the history, so undo brings back what it replaced, and
        // the set reads as unsaved - which it now is. The snapshot's own
        // dimensions come with it: the set may have been resized since.
        editor.replaceState(plan.state, snapshotName ? `Restore snapshot: ${snapshotName}` : "Restore snapshot");
        toast.info(snapshotName ? `Restored: ${snapshotName}. Not saved yet.` : "Snapshot restored. Not saved yet.");
        return plan;
      }

      editor.replaceCharactersAtIndices(plan.characters, plan.indices, "Partial snapshot restore");
      const count = `${plan.applied} character${plan.applied !== 1 ? "s" : ""}`;
      toast.info(snapshotName ? `Restored ${count} from: ${snapshotName}` : `Restored ${count}`);
      if (plan.resizedFrom) {
        toast.warning(
          `The snapshot's characters were resized from ${plan.resizedFrom.width}x${plan.resizedFrom.height} to fit this set.`,
        );
      }
      if (plan.skipped > 0) {
        toast.warning(
          `${plan.skipped} character${plan.skipped !== 1 ? "s were" : " was"} left out: this set has only ${editor.characters.length}.`,
        );
      }
      return plan;
    },
    [characterSet, editor, toast],
  );

  // Handle snapshot delete with toast (has inline confirmation dialog)
  const handleSnapshotDelete = useCallback(
    async (snapshotId: string) => {
      const success = await snapshots.remove(snapshotId);
      if (success) {
        toast.success("Snapshot deleted");
      } else {
        toast.error("Could not delete the snapshot");
      }
      return success;
    },
    [snapshots, toast],
  );

  // Handle snapshot rename (no confirmation, so only failures are reported)
  const handleSnapshotRename = useCallback(
    async (snapshotId: string, newName: string) => {
      const success = await snapshots.rename(snapshotId, newName);
      if (!success) {
        toast.error("Could not rename the snapshot");
      }
      return success;
    },
    [snapshots, toast],
  );

  // Load character set (wait for library to be ready first)
  useEffect(() => {
    async function loadCharacterSet() {
      // Wait for the library to finish loading (it imports built-in sets)
      if (libraryLoading) {
        return;
      }

      if (!id) {
        setError("No character set ID provided");
        setLoading(false);
        return;
      }

      // The library reloads its list after every save and says so through
      // `libraryLoading`, which brings this effect round again. The editor
      // already holds the set the address names, and reading it again would
      // reset the editor: the undo history, the selection, and - after an
      // edit to the set's info - the unsaved pixels with them.
      if (openedIdRef.current === id) return;
      openedIdRef.current = id;

      let loaded: CharacterSet | null = null;
      let failure: unknown = null;
      try {
        // With `rethrow`, so a store that could not be read gives its reason
        // here instead of reading as "not found".
        loaded = await getById(id, { rethrow: true });
      } catch (e) {
        failure = e;
      }
      // The address moved on while this was being read; that read has the page now.
      if (openedIdRef.current !== id) return;

      if (failure !== null) {
        openedIdRef.current = null;
        console.error(`[character-editor] character set "${id}" could not be opened:`, failure);
        setError(failure instanceof Error ? failure.message : "Failed to load character set");
      } else if (!loaded) {
        openedIdRef.current = null;
        setError("Character set not found");
      } else if (loaded.metadata.id !== id) {
        // Opened by an id from before sets were files: a bundled set's key,
        // or the id an earlier release gave a saved set. The address moves
        // on to the id the set has now, since autosave and snapshots are
        // keyed on what the address says; this effect then runs again, and
        // the page stays on its spinner until it does.
        router.replace(`/tools/character-rom-editor/edit?id=${loaded.metadata.id}`);
        return;
      } else {
        setCharacterSet(loaded);
        editor.reset(loaded);
      }
      setLoading(false);
    }

    loadCharacterSet();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- getById and editor are stable refs from hooks
  }, [id, libraryLoading]);

  // Handle save
  const handleSave = useCallback(async (): Promise<boolean> => {
    if (!characterSet) return false;

    // Prevent saving built-in sets
    if (characterSet.metadata.isBuiltIn) {
      toast.info("Built-in sets are read-only. Use 'Save As' to create a copy.");
      return false;
    }

    try {
      setSaving(true);

      const updatedSet: CharacterSet = {
        metadata: {
          ...characterSet.metadata,
          updatedAt: Date.now(),
        },
        config: editor.config,
        characters: editor.characters,
      };

      await save(updatedSet);
      editor.markSaved();
      setCharacterSet(updatedSet);
      autoSave.clearAutoSave();
      toast.success("Saved successfully");
      return true;
    } catch (e) {
      console.error("Failed to save:", e);
      toast.error("Failed to save changes");
      return false;
    } finally {
      setSaving(false);
    }
  }, [characterSet, editor, save, autoSave, toast]);

  // New Set, Import Set and Export Set leave the editor. With unsaved changes
  // they ask first, and go nowhere until the question is answered.
  const [pendingLeave, setPendingLeave] = useState<{ href: string; reason: LeaveReason } | null>(null);

  const leaveFor = useCallback(
    (href: string, reason: LeaveReason) => {
      if (!editor.isDirty) {
        router.push(href);
        return;
      }
      setPendingLeave({ href, reason });
      modals.open("leave-confirm");
    },
    [editor.isDirty, router, modals],
  );

  const closeLeaveQuestion = useCallback(() => {
    modals.close("leave-confirm");
    setPendingLeave(null);
  }, [modals]);

  const saveAndLeave = useCallback(async () => {
    const target = pendingLeave;
    closeLeaveQuestion();
    // A save that fails says so itself, and the page stays where the changes are.
    if (target && (await handleSave())) router.push(target.href);
  }, [pendingLeave, closeLeaveQuestion, handleSave, router]);

  const leaveWithoutSaving = useCallback(() => {
    const target = pendingLeave;
    closeLeaveQuestion();
    if (!target) return;
    // New and Import leave the set behind, as Back does. Export comes back
    // here, and what autosave kept is then offered for recovery.
    if (target.reason !== "export") autoSave.clearAutoSave();
    router.push(target.href);
  }, [pendingLeave, closeLeaveQuestion, autoSave, router]);

  // Handle export
  const handleExport = useCallback(() => {
    if (id) leaveFor(`/tools/rom-export?ids=${id}&source=character-rom-editor`, "export");
  }, [id, leaveFor]);

  // Handle reset to last saved state
  const handleReset = useCallback(() => {
    modals.open("reset-confirm");
  }, [modals]);

  // Confirm reset
  const confirmReset = useCallback(() => {
    if (characterSet) {
      editor.reset(characterSet);
      toast.info("Changes discarded");
    }
    modals.close("reset-confirm");
  }, [characterSet, editor, toast, modals]);

  // Handle clear history
  const handleClearHistory = useCallback(() => {
    modals.open("clear-history-confirm");
  }, [modals]);

  // Confirm clear history
  const confirmClearHistory = useCallback(() => {
    editor.clearHistory();
    toast.info("History cleared");
    modals.close("clear-history-confirm");
  }, [editor, toast, modals]);

  // Handle resize
  const handleResize = useCallback(
    (newWidth: number, newHeight: number, anchor: AnchorPoint) => {
      editor.resizeCharacters(newWidth, newHeight, anchor);
    },
    [editor],
  );

  // Handle recovery
  const handleRecover = useCallback(() => {
    const data = autoSave.recover();
    if (data && characterSet) {
      try {
        const binary = base64ToBinary(data.binaryData);
        const characters = parseCharacterRom(binary, data.config);
        // Not `reset`: what autosave kept is in no store, so the set has to
        // read as unsaved or Save stays off and leaving gives no warning.
        editor.recover({
          ...characterSet,
          characters,
          config: data.config,
        });
        editor.setSelectedIndex(data.selectedIndex);
        toast.success("Changes recovered. They are not saved yet.");
      } catch (e) {
        console.error("Failed to recover:", e);
        autoSave.discard();
        toast.error("Failed to recover changes");
      }
    }
  }, [autoSave, characterSet, editor, toast]);

  // Save As: the copy is saved and the editor's autosave cleared; the caller opens it.
  // A refusal - a name already taken - goes to `onRefused` when a dialog is there to show it.
  const saveSetAs = useCallback(
    async (name: string, onRefused?: (reason: string) => void): Promise<string | null> => {
      if (!characterSet || !name.trim()) return null;
      try {
        const newId = await save(copiedSet(characterSet, editor, name));
        autoSave.clearAutoSave();
        toast.success(`Saved as "${name.trim()}"`);
        return newId;
      } catch (e) {
        console.error("Failed to save as:", e);
        const reason = e instanceof Error ? e.message : "Failed to save copy";
        if (onRefused) onRefused(reason);
        else toast.error(reason);
        return null;
      }
    },
    [characterSet, editor, save, autoSave, toast],
  );

  // Handle Save As
  const handleSaveAs = useCallback(async () => {
    if (!saveAsName.trim()) return;
    setSavingAs(true);
    setSaveAsError(null);
    const newId = await saveSetAs(saveAsName, setSaveAsError);
    setSavingAs(false);
    // Refused: the dialog stays open, with the reason, so the name can be changed
    if (!newId) return;
    modals.close("save-as");
    setSaveAsName("");
    // Navigate to the new character set
    router.push(editHref(newId));
  }, [saveAsName, saveSetAs, router, modals]);

  // Delete the open set; the caller leaves the page
  const deleteOpenSet = useCallback(async (): Promise<boolean> => {
    if (!id) return false;
    try {
      await deleteSet(id);
      toast.success("Character set deleted");
      return true;
    } catch (e) {
      console.error("Failed to delete:", e);
      toast.error("Failed to delete character set");
      return false;
    }
  }, [id, deleteSet, toast]);

  // Handle delete character set
  const handleDelete = useCallback(async () => {
    setDeleting(true);
    const deleted = await deleteOpenSet();
    setDeleting(false);
    modals.close("delete-confirm");
    if (deleted) router.push(CHARACTER_EDITOR_PATH);
  }, [deleteOpenSet, router, modals]);

  // Handle metadata update
  const handleMetadataUpdate = useCallback(
    async (updates: Partial<CharacterSet["metadata"]>): Promise<boolean> => {
      if (!characterSet) return false;

      // A built-in set's file is read-only, so a save of it fails. Its pin is no part of the
      // file: it is the user's own mark, kept beside it, and set the way the library sets it.
      if (characterSet.metadata.isBuiltIn) {
        const { isPinned, ...details } = updates;
        const current: Partial<Record<string, unknown>> = { ...characterSet.metadata };
        // Nothing, an empty text and an empty list are one and the same detail.
        const plain = (value: unknown) => JSON.stringify(value === undefined || value === "" || (Array.isArray(value) && value.length === 0) ? null : value);
        if (Object.entries(details).some(([key, value]) => plain(value) !== plain(current[key]))) {
          toast.error(`"${characterSet.metadata.name}" is built in; save a copy to change its details.`);
          return false;
        }
        const pinned = isPinned ?? characterSet.metadata.isPinned ?? false;
        if (pinned === (characterSet.metadata.isPinned ?? false)) return true;
        try {
          await togglePinned(characterSet.metadata.id);
          setCharacterSet({ ...characterSet, metadata: { ...characterSet.metadata, isPinned: pinned } });
          toast.success("Info updated");
          return true;
        } catch (e) {
          console.error("Failed to pin the set:", e);
          toast.error("Failed to update info");
          return false;
        }
      }

      try {
        const updatedSet: CharacterSet = {
          ...characterSet,
          metadata: {
            ...characterSet.metadata,
            ...updates,
            updatedAt: Date.now(),
          },
        };

        await save(updatedSet);
        setCharacterSet(updatedSet);
        toast.success("Info updated");
        return true;
      } catch (e) {
        console.error("Failed to update metadata:", e);
        toast.error("Failed to update info");
        return false;
      }
    },
    [characterSet, save, togglePinned, toast],
  );

  // Open Save As dialog
  const openSaveAsDialog = useCallback(() => {
    setSaveAsName(characterSet?.metadata.name ? `${characterSet.metadata.name} (copy)` : "");
    setSaveAsError(null);
    modals.open("save-as");
  }, [characterSet?.metadata.name, modals]);

  // Open Duplicate dialog
  const openDuplicateDialog = useCallback(() => {
    setDuplicateName(characterSet?.metadata.name ? `${characterSet.metadata.name} (copy)` : "");
    setDuplicateError(null);
    modals.open("duplicate");
  }, [characterSet?.metadata.name, modals]);

  // Duplicate the open set, with the editor's changes; the caller opens it
  const duplicateOpenSet = useCallback(
    async (name: string, onRefused?: (reason: string) => void): Promise<string | null> => {
      if (!characterSet || !name.trim()) return null;
      try {
        const newId = await save(copiedSet(characterSet, editor, name));
        toast.success(`Duplicated as "${name.trim()}"`);
        return newId;
      } catch (e) {
        console.error("Failed to duplicate:", e);
        const reason = e instanceof Error ? e.message : "Failed to duplicate character set";
        if (onRefused) onRefused(reason);
        else toast.error(reason);
        return null;
      }
    },
    [characterSet, editor, save, toast],
  );

  // Handle duplicate character set
  const handleDuplicate = useCallback(async () => {
    if (!duplicateName.trim()) return;
    setDuplicating(true);
    setDuplicateError(null);
    const newId = await duplicateOpenSet(duplicateName, setDuplicateError);
    setDuplicating(false);
    // Refused: the dialog stays open, with the reason, so the name can be changed
    if (!newId) return;
    modals.close("duplicate");
    setDuplicateName("");
    // Navigate to the new character set
    router.push(editHref(newId));
  }, [duplicateName, duplicateOpenSet, router, modals]);

  // Delete Character's confirm: the selected characters go, as one undoable step
  // Every way of asking to delete characters comes through here. With all of them
  // selected there is nothing to ask: a set keeps at least one.
  const askToDeleteCharacters = useCallback(() => {
    if (editor.selectedIndices.size >= editor.characters.length) toast.error(KEEPS_ONE_CHARACTER);
    else modals.open("delete-character-confirm");
  }, [editor.selectedIndices, editor.characters.length, modals, toast]);

  const confirmDeleteCharacters = useCallback(() => {
    const count = editor.selectedIndices.size;
    const deleted = editor.deleteSelected();
    modals.close("delete-character-confirm");
    if (deleted) toast.success(count > 1 ? `${count} characters deleted` : "Character deleted");
    else toast.error(KEEPS_ONE_CHARACTER);
  }, [editor, modals, toast]);

  // Copy From: the source character into the selected one and every batch-selected one
  const copyIntoSelection = useCallback(
    (sourceIndex: number) => {
      editor.copyCharacter(sourceIndex, [editor.selectedIndex, ...editor.batchSelection]);
    },
    [editor],
  );

  // Paste Hex: the parsed characters are added at the end
  const addPastedCharacters = useCallback(
    (chars: Character[]) => {
      // Paste Hex reads at a size of its own; what joins the set is fitted to the set's.
      editor.addCharacters(fitCharacters(chars, editor.config.width, editor.config.height));
      toast.success(`Imported ${chars.length} character${chars.length !== 1 ? "s" : ""}`);
    },
    [editor, toast],
  );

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

  // The shortcuts are the editor's, so they are off while anything is open
  // over it: a dialog, the recovery question, the tips, a context menu.
  // Otherwise "i" inverts the character behind a confirmation and "e" leaves
  // for the export wizard from under a form.
  useKeyboardShortcuts(shortcuts, {
    enabled: modals.activeModal === null && !autoSave.hasRecoveryData && !tipsOverlay.isOpen && !contextMenu,
  });

  // Context menu items
  const contextMenuItems = useMemo(() => {
    if (!contextMenu) return [];

    const index = contextMenu.index;
    const selectedCount = editor.selectedIndices.size;
    const isMultiSelect = selectedCount > 1;

    return [
      {
        label: "Edit",
        onClick: () => editor.setSelectedIndex(index),
      },
      {
        label: "Copy From...",
        shortcut: EDITOR_SHORTCUT_HINTS.copyFromSet,
        onClick: () => modals.open("copy"),
      },
      { label: "", onClick: () => {}, divider: true },
      {
        label: "Invert",
        shortcut: EDITOR_SHORTCUT_HINTS.invert,
        onClick: editor.invertSelected,
      },
      {
        label: "Clear",
        onClick: editor.clearSelected,
      },
      {
        label: "Fill",
        onClick: editor.fillSelected,
      },
      { label: "", onClick: () => {}, divider: true },
      {
        label: `Delete${isMultiSelect ? ` (${selectedCount})` : ""}`,
        shortcut: EDITOR_SHORTCUT_HINTS.deleteSelected,
        onClick: askToDeleteCharacters,
        danger: true,
      },
    ];
  }, [contextMenu, editor, modals, askToDeleteCharacters]);

  // Toolbar actions using shared document actions hook
  const { toolbarItems: toolbarActions } = useEditorDocumentActions({
    documentName: characterSet?.metadata.name || "Untitled",
    isDirty: editor.isDirty,
    isReadOnly: characterSet?.metadata.isBuiltIn,
    isSaving: saving,
    canUndo: editor.canUndo,
    canRedo: editor.canRedo,
    snapshotCount: snapshots.snapshots.length,
    hasNotes: notes.hasNotes,
    handlers: {
      new: () => leaveFor(`/tools/character-rom-editor/add?from=editor&editId=${id}`, "new"),
      save: handleSave,
      saveAs: openSaveAsDialog,
      duplicate: openDuplicateDialog,
      delete: () => modals.open("delete-confirm"),
      editMetadata: () => modals.open("metadata"),
      notes: () => modals.open("notes"),
      undo: editor.undo,
      redo: editor.redo,
      reset: handleReset,
      snapshots: () => modals.open("snapshots"),
      export: handleExport,
      share: () => modals.open("share"),
      tips: tipsOverlay.open,
      keyboardShortcuts: () => modals.open("shortcuts-help"),
    },
    labelOverrides: {
      new: "New Set",
      save: "Save Set",
      saveAs: "Save Set As",
      duplicate: "Duplicate Set",
      delete: "Delete Set",
      reset: "Reset Set",
      export: "Export Set",
    },
    tooltipOverrides: {
      save: characterSet?.metadata.isBuiltIn
        ? "Cannot save built-in character set (use Save As)"
        : "Save character set to browser storage",
    },
    additionalActions: {
      edit: [
        {
          id: "resize",
          label: "Resize Set",
          tooltip: "Change character dimensions (width × height)",
          icon: <ResizeIcon className="w-4 h-4" />,
          onClick: () => modals.open("resize"),
          priority: 0,
        },
        {
          id: "reorder",
          label: "Reorder",
          tooltip: "Drag and drop to reorder characters",
          shortcut: EDITOR_SHORTCUT_HINTS.reorderCharacters,
          icon: <ReorderIcon className="w-4 h-4" />,
          onClick: () => modals.open("reorder"),
          priority: 0,
        },
      ],
      tools: [
        {
          id: "goto",
          label: "Go to",
          tooltip: "Jump to a specific character by index",
          shortcut: EDITOR_SHORTCUT_HINTS.goToCharacter,
          icon: <SearchIcon className="w-4 h-4" />,
          onClick: () => modals.open("goto"),
          priority: 0,
        },
        {
          id: "ascii-map",
          label: "ASCII Map",
          tooltip: "View all characters in a grid with ASCII codes",
          shortcut: EDITOR_SHORTCUT_HINTS.showAsciiMap,
          icon: <GridViewIcon className="w-4 h-4" />,
          onClick: () => modals.open("ascii-map"),
          priority: 0,
        },
        {
          id: "overlay",
          label: "Overlay",
          tooltip: "Overlay another character set for tracing",
          icon: <OverlayIcon className="w-4 h-4" />,
          onClick: () => {
            if (overlayCharacterSet) {
              setOverlayCharacterSet(null);
            } else {
              modals.open("overlay-search");
            }
          },
          active: !!overlayCharacterSet,
          activeVariant: "amber" as const,
          priority: 0,
        },
        {
          id: "similar-characters",
          label: "Similar",
          tooltip: "Find similar character sets to compare and use as overlay",
          icon: <SimilarIcon className="w-4 h-4" />,
          onClick: () => modals.open("similar-characters"),
          priority: 0,
        },
        {
          id: "text-preview",
          label: "Preview",
          tooltip: "Preview text rendered with this character set",
          shortcut: EDITOR_SHORTCUT_HINTS.showTextPreview,
          icon: <TextPreviewIcon className="w-4 h-4" />,
          onClick: () => modals.open("text-preview"),
          priority: 0,
        },
      ],
      "import-export": [
        {
          id: "import-set",
          label: "Import Set",
          tooltip: "Import a character set from file",
          icon: <ImportSetIcon className="w-4 h-4" />,
          onClick: () => leaveFor(`/tools/character-rom-editor/import?from=editor&editId=${id}`, "import"),
          priority: 1,
        },
        {
          id: "paste-hex",
          label: "Paste Hex",
          tooltip: "Paste hex data to import characters",
          shortcut: EDITOR_SHORTCUT_HINTS.pasteHex,
          icon: <PasteHexIcon className="w-4 h-4" />,
          onClick: () => modals.open("hex-paste"),
          priority: 0,
        },
      ],
    },
  });

  const agentState: EditAgentState = {
    characterSet,
    editor,
    library,
    view: {
      zoom,
      setZoom,
      zoomToFit: handleZoomToFit,
      colors,
      setColors,
      overlay: overlayCharacterSet,
      setOverlay: setOverlayCharacterSet,
      overlayMode,
      setOverlayMode,
    },
    navigate: {
      next: navigateNext,
      previous: navigatePrev,
      "page-up": navigatePageUp,
      "page-down": navigatePageDown,
      first: navigateFirst,
      last: navigateLast,
    },
    snapshots,
    notes,
    recovery: { pending: autoSave.hasRecoveryData, discard: autoSave.discard },
    actions: {
      save: handleSave,
      saveAs: saveSetAs,
      updateMetadata: handleMetadataUpdate,
      duplicate: duplicateOpenSet,
      remove: deleteOpenSet,
      reset: confirmReset,
      clearHistory: confirmClearHistory,
      recover: handleRecover,
      deleteCharacters: confirmDeleteCharacters,
      addPastedCharacters,
      createSnapshot: handleSnapshotSave,
      applySnapshot: handleSnapshotRestore,
      renameSnapshot: handleSnapshotRename,
      deleteSnapshot: handleSnapshotDelete,
    },
    leaveWarning: LEAVE_WARNING,
    push: router.push,
  };
  useCharacterAgentTools(agentState);
  useDocumentAgentTools(agentState);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-retro-dark">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-gray-400">Loading character set...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-retro-dark">
        <div className="flex flex-col items-center gap-4 text-center">
          <svg className="w-16 h-16 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <h2 className="text-lg font-medium text-red-400">{error}</h2>
          <Link
            href="/tools/character-rom-editor"
            className="text-sm text-retro-cyan hover:text-retro-pink transition-colors"
          >
            Back to Library
          </Link>
        </div>
      </div>
    );
  }

  const selectedCharacter = editor.characters[editor.selectedIndex] || null;
  const isBatchMode = editor.batchSelection.size > 0;

  // Responsive configuration for EditorPageLayout
  const responsiveConfig: EditorResponsiveConfig = {
    showHistorySlider: true,
    showStatusBar: true,
    smallScreen: {
      panels: [
        {
          id: "drawing",
          title: "Draw",
          activeColor: "amber",
          icon: (
            <svg className="w-full h-full" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
              />
            </svg>
          ),
          content: (
            <DrawingToolbar
              selectedTool={drawingTools.state.tool}
              onToolSelect={drawingTools.setTool}
              brushSize={drawingTools.state.brushSize}
              onBrushSizeChange={drawingTools.setBrushSize}
              fillMode={drawingTools.state.fillMode}
              onFillModeChange={drawingTools.setFillMode}
              drawValue={drawingTools.state.drawValue}
              onToggleDrawMode={drawingTools.toggleDrawMode}
              disabled={!selectedCharacter}
              showBrushSize={drawingTools.supportsBrushSize()}
              showFillMode={drawingTools.supportsFillMode()}
              showDrawModeToggle={drawingTools.supportsDrawModeToggle()}
              orientation="horizontal"
            />
          ),
        },
      ],
    },
  };

  const leaveAsk =
    pendingLeave && modals.isOpen("leave-confirm")
      ? leaveQuestion(pendingLeave.reason, characterSet?.metadata.isBuiltIn === true)
      : null;

  return (
    <>
    <EditorPageLayout
      toolName="Character ROM Editor"
      documentName={characterSet?.metadata.name || "Untitled"}
      isDirty={editor.isDirty}
      isReadOnly={characterSet?.metadata.isBuiltIn}
      readOnlyLabel="Built-in"
      readOnlyTooltip="Built-in character sets are read-only. Use 'Save As' to create an editable copy."
      backPath="/tools/character-rom-editor"
      showUnsavedWarning={true}
      unsavedWarningTitle={LEAVE_WARNING.title}
      unsavedWarningMessage={LEAVE_WARNING.message}
      onUnsavedConfirm={() => autoSave.clearAutoSave()}
      headerInfoSlot={
        <CharacterInfoSlot
          characterIndex={editor.selectedIndex}
          totalCharacters={editor.characters.length}
          batchMode={isBatchMode}
        />
      }
      headerControlsSlot={
        <EditorViewportControls
          zoom={zoom}
          minZoom={minZoom}
          maxZoom={maxZoom}
          onZoomChange={setZoom}
          onZoomToFit={handleZoomToFit}
          colors={colors}
          onColorsChange={setColors}
        />
      }
      toolbarItems={toolbarActions}
      leftSidebar={
        <EditorSidebar
          characters={editor.characters}
          config={editor.config}
          selectedIndex={editor.selectedIndex}
          batchSelection={editor.batchSelection}
          onSelect={editor.toggleBatchSelection}
          onAddCharacter={editor.addCharacter}
          onDeleteSelected={askToDeleteCharacters}
          onSelectAll={editor.selectAll}
          onSelectNone={() => editor.toggleBatchSelection(editor.selectedIndex, false)}
          onContextMenu={showContextMenu}
          foregroundColor={colors.foreground}
          backgroundColor={colors.background}
        />
      }
      leftSidebarWidth="240px"
      leftSidebarTitle="Characters"
      rightSidebar={
        <TransformToolbar
          character={selectedCharacter}
          characterWidth={editor.config.width}
          characterHeight={editor.config.height}
          onShift={editor.shiftSelected}
          onRotate={editor.rotateSelected}
          onFlipHorizontal={editor.flipSelectedHorizontal}
          onFlipVertical={editor.flipSelectedVertical}
          onInvert={editor.invertSelected}
          onClear={editor.clearSelected}
          onFill={editor.fillSelected}
          onCenter={editor.centerSelected}
          onScale={() => modals.open("scale")}
          onDelete={askToDeleteCharacters}
          onCopy={() => modals.open("copy")}
          onAdd={editor.insertCharacterAfter}
          onDuplicate={editor.duplicateSelected}
          onImport={() => modals.open("import")}
          disabled={!selectedCharacter}
          className="h-full"
        />
      }
      rightSidebarWidth="120px"
      rightSidebarCollapsible={true}
      rightSidebarTitle="Transform"
      historySliderProps={{
        history: editor.history,
        currentIndex: editor.historyIndex,
        onJump: editor.jumpToHistory,
        canRedo: editor.canRedo,
        totalEntries: editor.totalHistoryEntries,
        onClear: handleClearHistory,
      }}
      statusBarProps={{
        centerSlot: <KeyboardShortcutsDisplay />,
        rightSlot: (autoSave.saveFailed || hoverCoords) && (
          <div className="flex items-center gap-3 text-[10px] text-gray-400 font-mono">
            {autoSave.saveFailed && <AutoSaveFailedBadge {...RECOVERY_COPY_NOT_SAVED} />}
            {hoverCoords && (
              <span className="hidden sm:flex items-center gap-1">
                <span className="text-gray-400">Pixel:</span>
                <span className="text-retro-cyan">({hoverCoords.x}, {hoverCoords.y})</span>
              </span>
            )}
          </div>
        ),
      }}
      responsiveConfig={responsiveConfig}
    >
            <div className="w-full h-full flex">
              {/* Drawing toolbar - left side of canvas (hidden on mobile, shown in bottom drawer instead) */}
              {!isSmallScreen && (
                <DrawingToolbar
                  selectedTool={drawingTools.state.tool}
                  onToolSelect={drawingTools.setTool}
                  brushSize={drawingTools.state.brushSize}
                  onBrushSizeChange={drawingTools.setBrushSize}
                  fillMode={drawingTools.state.fillMode}
                  onFillModeChange={drawingTools.setFillMode}
                  drawValue={drawingTools.state.drawValue}
                  onToggleDrawMode={drawingTools.toggleDrawMode}
                  disabled={!selectedCharacter}
                  showBrushSize={drawingTools.supportsBrushSize()}
                  showFillMode={drawingTools.supportsFillMode()}
                  showDrawModeToggle={drawingTools.supportsDrawModeToggle()}
                />
              )}

              {/* Main canvas area */}
              <div className="flex-1 flex flex-col min-w-0">
                {/* Canvas area wrapper - contains floating bars and canvas */}
                <div className="relative flex-1 min-h-0 w-full">
                  {/* Floating bars container - stacks bars naturally */}
                  {(overlayCharacterSet || drawingTools.state.selection) && (
                    <div className="absolute top-0 left-0 right-0 z-20 flex flex-col">
                      {/* Overlay mode toggle strip */}
                      {overlayCharacterSet && (
                        <div className="flex items-center gap-2 px-4 py-1.5 bg-retro-navy/90 backdrop-blur-sm border-b border-retro-grid/30 text-xs">
                          <span className="text-gray-400">Overlay:</span>
                          <span className="text-retro-amber truncate max-w-[150px]">
                            {overlayCharacterSet.metadata.name}
                          </span>
                          <span className="text-gray-400 hidden sm:inline">|</span>
                          <button
                            onClick={() => setOverlayMode("pixel")}
                            className={`px-3 py-1 rounded transition-colors touch-target ${
                              overlayMode === "pixel"
                                ? "bg-retro-amber/20 text-retro-amber-text"
                                : "text-gray-400 hover:text-retro-cyan"
                            }`}
                          >
                            1:1
                          </button>
                          <button
                            onClick={() => setOverlayMode("stretch")}
                            className={`px-3 py-1 rounded transition-colors touch-target ${
                              overlayMode === "stretch"
                                ? "bg-retro-amber/20 text-retro-amber-text"
                                : "text-gray-400 hover:text-retro-cyan"
                            }`}
                          >
                            Stretch
                          </button>
                          <button
                            onClick={() => setOverlayMode("side-by-side")}
                            className={`px-3 py-1 rounded transition-colors touch-target ${
                              overlayMode === "side-by-side"
                                ? "bg-retro-amber/20 text-retro-amber-text"
                                : "text-gray-400 hover:text-retro-cyan"
                            }`}
                          >
                            Side
                          </button>
                          <div className="flex-1" />
                          <button
                            onClick={() => setOverlayCharacterSet(null)}
                            className="p-1.5 rounded text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors touch-target flex items-center justify-center"
                            title="Remove overlay"
                          >
                            <CloseIcon className="w-5 h-5" />
                          </button>
                        </div>
                      )}

                      {/* Selection action strip */}
                      {drawingTools.state.selection && (
                        <div className="flex items-center gap-2 px-4 py-1.5 bg-retro-navy/90 backdrop-blur-sm border-b border-retro-grid/30 text-xs">
                          {drawingTools.state.pendingMove &&
                          (drawingTools.state.pendingMove.offset.row !== 0 ||
                            drawingTools.state.pendingMove.offset.col !== 0) ? (
                            <>
                              <span className="text-gray-400">Moving selection:</span>
                              <span className="text-retro-cyan">
                                ({drawingTools.state.pendingMove.offset.col >= 0 ? "+" : ""}
                                {drawingTools.state.pendingMove.offset.col},
                                {drawingTools.state.pendingMove.offset.row >= 0 ? "+" : ""}
                                {drawingTools.state.pendingMove.offset.row})
                              </span>
                              <div className="flex-1" />
                              <button
                                onClick={drawingTools.cancelMove}
                                className="px-3 py-1 rounded text-gray-400 hover:text-white hover:bg-gray-700/50 transition-colors touch-target"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={drawingTools.commitMove}
                                className="px-3 py-1 rounded bg-retro-cyan/20 text-retro-cyan hover:bg-retro-cyan/30 transition-colors touch-target"
                              >
                                Confirm
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="text-gray-400">Selection active</span>
                              <div className="flex-1" />
                              <button
                                onClick={drawingTools.cancelSelection}
                                className="px-3 py-1 rounded text-gray-400 hover:text-white hover:bg-gray-700/50 transition-colors touch-target"
                              >
                                Dismiss
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  {/* Invisible div to measure available space for zoom-to-fit */}
                  <div ref={canvasContainerRef} className="absolute inset-0 pointer-events-none" />

                  {/* Side-by-side mode: two-column grid layout */}
                  {overlayMode === "side-by-side" && overlayCharacterSet ? (
                    <div className="w-full h-full grid grid-cols-2 gap-4">
                      {/* Left column: Main editor */}
                      <div className="flex items-center justify-center">
                        <div className="flex flex-col items-center">
                          <div className="text-xs text-gray-400 mb-2">
                            {characterSet?.metadata.name} #{editor.selectedIndex}
                          </div>
                          <EditorCanvas
                            character={selectedCharacter}
                            config={editor.config}
                            onPixelToggle={(row, col, isRightClick) =>
                              drawingTools.handlePointerDown(row, col, isRightClick)
                            }
                            onPixelSet={(row, col) => drawingTools.handlePointerMove(row, col)}
                            onDragStart={() => {}}
                            onDragEnd={drawingTools.handlePointerUp}
                            getPixelState={editor.getSelectedPixelState}
                            batchMode={isBatchMode}
                            foregroundColor={colors.foreground}
                            backgroundColor={colors.background}
                            gridColor={colors.gridColor}
                            zoom={zoom}
                            minZoom={8}
                            maxZoom={100}
                            onZoomChange={setZoom}
                            onPixelHover={handleCanvasPixelHover}
                            onPixelLeave={handleCanvasPixelLeave}
                            overlayCharacter={null}
                            overlayConfig={undefined}
                            overlayMode={overlayMode}
                            previewPixels={drawingTools.getPreview()}
                            previewValue={drawingTools.state.drawValue}
                            previewStyle={drawingTools.state.tool === "select" ? "selection" : "fill"}
                            getHoverPreview={getHoverPreview}
                            selectionMovePreview={drawingTools.getSelectionMovePreview()}
                            isPointInSelection={drawingTools.isPointInSelection}
                            selectionPreviewColor={colors.foreground}
                          />
                        </div>
                      </div>
                      {/* Right column: Comparison view */}
                      <div className="flex items-center justify-center">
                        <div className="flex flex-col items-center">
                          <div className="text-xs text-gray-400 mb-2">
                            {overlayCharacterSet.metadata.name} #{editor.selectedIndex}
                          </div>
                          <div className="border border-retro-amber/30 rounded p-1 bg-black/30">
                            <CharacterDisplay
                              character={
                                overlayCharacterSet.characters[editor.selectedIndex] || {
                                  pixels: Array(overlayCharacterSet.config.height)
                                    .fill(null)
                                    .map(() => Array(overlayCharacterSet.config.width).fill(false)),
                                }
                              }
                              mode="large"
                              scale={zoom}
                              foregroundColor={colors.foreground}
                              backgroundColor={colors.background}
                              gridColor={colors.gridColor}
                              gridThickness={1}
                              interactive={false}
                            />
                          </div>
                          {!overlayCharacterSet.characters[editor.selectedIndex] && (
                            <div className="text-xs text-gray-400 mt-1">No character at this index</div>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Normal mode: single centered canvas */
                    <div className="w-full h-full">
                      <EditorCanvas
                        character={selectedCharacter}
                        config={editor.config}
                        onPixelToggle={(row, col, isRightClick) =>
                          drawingTools.handlePointerDown(row, col, isRightClick)
                        }
                        onPixelSet={(row, col) => drawingTools.handlePointerMove(row, col)}
                        onDragStart={() => {}}
                        onDragEnd={drawingTools.handlePointerUp}
                        getPixelState={editor.getSelectedPixelState}
                        batchMode={isBatchMode}
                        foregroundColor={colors.foreground}
                        backgroundColor={colors.background}
                        gridColor={colors.gridColor}
                        zoom={zoom}
                        minZoom={8}
                        maxZoom={100}
                        onZoomChange={setZoom}
                        onPixelHover={handleCanvasPixelHover}
                        onPixelLeave={handleCanvasPixelLeave}
                        overlayCharacter={overlayCharacterSet?.characters[editor.selectedIndex] || null}
                        overlayConfig={overlayCharacterSet?.config}
                        overlayMode={overlayMode}
                        previewPixels={drawingTools.getPreview()}
                        previewValue={drawingTools.state.drawValue}
                        previewStyle={drawingTools.state.tool === "select" ? "selection" : "fill"}
                        getHoverPreview={getHoverPreview}
                        selectionMovePreview={drawingTools.getSelectionMovePreview()}
                        isPointInSelection={drawingTools.isPointInSelection}
                        selectionPreviewColor={colors.foreground}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
    </EditorPageLayout>

      {/* Recovery dialog */}
      <RecoverChangesDialog
        isOpen={autoSave.hasRecoveryData}
        message="We found unsaved changes from a previous session. Would you like to recover them?"
        details={autoSave.recoveryData && <>Last saved: {new Date(autoSave.recoveryData.timestamp).toLocaleString()}</>}
        onRecover={handleRecover}
        onDiscard={autoSave.discard}
      />

      {/* Keyboard shortcuts help */}
      <KeyboardShortcutsHelp
        isOpen={modals.isOpen("shortcuts-help")}
        onClose={() => modals.close("shortcuts-help")}
        shortcuts={shortcuts}
      />

      {/* Tips overlay */}
      <TipsOverlay
        isOpen={tipsOverlay.isOpen}
        onClose={tipsOverlay.close}
        autoShowEnabled={tipsOverlay.autoShowEnabled}
        onAutoShowChange={tipsOverlay.setAutoShowEnabled}
        expandedCategories={tipsOverlay.expandedCategories}
        onToggleCategory={tipsOverlay.toggleCategory}
        onFirstClose={tipsOverlay.markAsSeen}
      />

      {/* Metadata edit modal */}
      {characterSet && modals.isOpen("metadata") && (
        <MetadataEditModal
          isOpen
          onClose={() => modals.close("metadata")}
          metadata={characterSet.metadata}
          onSave={handleMetadataUpdate}
          pinOnly={characterSet.metadata.isBuiltIn}
        />
      )}

      {/* Resize modal */}
      {modals.isOpen("resize") && (
        <ResizeModal
          isOpen
          onClose={() => modals.close("resize")}
          currentWidth={editor.config.width}
          currentHeight={editor.config.height}
          onResize={handleResize}
        />
      )}

      {/* Import characters modal */}
      {modals.isOpen("import") && (
        <ImportCharactersModal
          isOpen
          onClose={() => modals.close("import")}
          currentConfig={editor.config}
          onImport={(chars) => {
            editor.addCharacters(chars);
          }}
        />
      )}

      {/* Copy character modal */}
      {modals.isOpen("copy") && (
        <CopyCharacterModal
          isOpen
          onClose={() => modals.close("copy")}
          characters={editor.characters}
          currentIndex={editor.selectedIndex}
          onCopy={copyIntoSelection}
        />
      )}

      {/* Reorder characters modal */}
      {modals.isOpen("reorder") && (
        <ReorderModal
          isOpen
          onClose={() => modals.close("reorder")}
          characters={editor.characters}
          onReorder={(chars) => {
            editor.setCharacters(chars);
          }}
        />
      )}

      {/* Scale modal */}
      {modals.isOpen("scale") && (
        <ScaleModal
          isOpen
          onClose={() => modals.close("scale")}
          onScale={(scale, anchor, algorithm) => {
            editor.scaleSelected(scale, anchor, algorithm);
            modals.close("scale");
          }}
          characters={editor.characters}
          selectedIndices={editor.selectedIndices}
          config={editor.config}
          foregroundColor={colors.foreground}
          backgroundColor={colors.background}
        />
      )}

      {/* Go to character modal */}
      {modals.isOpen("goto") && (
        <GoToCharacterModal
          isOpen
          onClose={() => modals.close("goto")}
          totalCharacters={totalCharacters}
          currentIndex={editor.selectedIndex}
          onGoTo={(index) => editor.setSelectedIndex(index)}
        />
      )}

      {/* ASCII map modal */}
      {modals.isOpen("ascii-map") && (
        <AsciiMapModal
          isOpen
          onClose={() => modals.close("ascii-map")}
          characters={editor.characters}
          selectedIndex={editor.selectedIndex}
          onSelect={(index) => editor.setSelectedIndex(index)}
          foregroundColor={colors.foreground}
          backgroundColor={colors.background}
        />
      )}

      {/* Text preview modal */}
      {modals.isOpen("text-preview") && (
        <TextPreviewModal
          isOpen
          onClose={() => modals.close("text-preview")}
          characters={editor.characters}
          config={editor.config}
          colors={colors}
        />
      )}

      {/* Snapshots modal */}
      {modals.isOpen("snapshots") && (
        <SnapshotsModal
          isOpen
          onClose={() => modals.close("snapshots")}
          snapshots={snapshots.snapshots}
          loading={snapshots.loading}
          error={snapshots.error}
          isAtCapacity={snapshots.isAtCapacity}
          maxSnapshots={snapshots.maxSnapshots}
          currentCharacters={editor.characters}
          currentConfig={editor.config}
          foregroundColor={colors.foreground}
          backgroundColor={colors.background}
          onSave={handleSnapshotSave}
          onRestore={snapshots.restore}
          onDelete={handleSnapshotDelete}
          onRename={handleSnapshotRename}
          onRestoreApply={handleSnapshotRestore}
        />
      )}

      {/* Notes modal */}
      {modals.isOpen("notes") && (
        <NotesModal
          isOpen
          onClose={() => modals.close("notes")}
          notes={notes.notes}
          loading={notes.loading}
          error={notes.error}
          characterSetName={characterSet?.metadata.name ?? ""}
          onAdd={notes.addNote}
          onUpdate={notes.updateNote}
          onDelete={notes.deleteNote}
        />
      )}

      {/* Share modal */}
      {characterSet && modals.isOpen("share") && (
        <ShareModal
          isOpen
          onClose={() => modals.close("share")}
          name={characterSet.metadata.name}
          description={characterSet.metadata.description}
          characters={editor.characters}
          config={editor.config}
        />
      )}

      {/* Overlay search modal */}
      {modals.isOpen("overlay-search") && (
        <OverlaySearchModal
          isOpen
          onClose={() => modals.close("overlay-search")}
          excludeId={id || undefined}
          onSelectSet={setOverlayCharacterSet}
        />
      )}

      {/* Similar characters modal */}
      {characterSet && modals.isOpen("similar-characters") && (
        <SimilarCharactersModal
          isOpen
          onClose={() => modals.close("similar-characters")}
          currentCharacters={editor.characters}
          currentConfig={editor.config}
          excludeId={id || undefined}
          foregroundColor={colors.foreground}
          backgroundColor={colors.background}
          onSelectForOverlay={setOverlayCharacterSet}
        />
      )}

      {/* Hex paste modal */}
      {modals.isOpen("hex-paste") && (
        <HexPasteModal
          isOpen
          onClose={() => modals.close("hex-paste")}
          currentConfig={editor.config}
          onImport={addPastedCharacters}
        />
      )}

      {/* Character context menu */}
      {contextMenu && (
        <CharacterContextMenu x={contextMenu.x} y={contextMenu.y} items={contextMenuItems} onClose={hideContextMenu} />
      )}

      {/* Save As dialog */}
      {modals.isOpen("save-as") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => modals.close("save-as")} />
          <div className="relative w-full max-w-md bg-retro-navy border border-retro-grid/50 rounded-lg shadow-xl p-6">
            <h2 className="text-lg font-medium text-white mb-4">Save As</h2>
            <div className="mb-4">
              <label className="block text-sm text-gray-300 mb-1">New name</label>
              <input
                type="text"
                value={saveAsName}
                onChange={(e) => {
                  setSaveAsName(e.target.value);
                  setSaveAsError(null);
                }}
                placeholder="Character set name"
                className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
                autoFocus
                onKeyDown={(e) => {
                  if (isImeComposing(e)) return;
                  if (e.key === "Enter" && saveAsName.trim()) {
                    handleSaveAs();
                  } else if (e.key === "Escape") {
                    modals.close("save-as");
                  }
                }}
              />
              {saveAsError && (
                <p role="alert" className="mt-2 text-sm text-red-400">
                  {saveAsError}
                </p>
              )}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => modals.close("save-as")}
                className="flex-1 px-4 py-2 text-sm border border-retro-grid/50 rounded text-gray-400 hover:border-retro-grid hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveAs}
                disabled={!saveAsName.trim() || savingAs}
                className="flex-1 px-4 py-2 text-sm bg-retro-cyan/20 border border-retro-cyan rounded text-retro-cyan hover:bg-retro-cyan/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingAs ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate dialog */}
      {modals.isOpen("duplicate") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => modals.close("duplicate")}
          />
          <div className="relative w-full max-w-md bg-retro-navy border border-retro-grid/50 rounded-lg shadow-xl p-6">
            <h2 className="text-lg font-medium text-white mb-4">Duplicate Character Set</h2>
            <div className="mb-4">
              <label className="block text-sm text-gray-300 mb-1">Name for duplicate</label>
              <input
                type="text"
                value={duplicateName}
                onChange={(e) => {
                  setDuplicateName(e.target.value);
                  setDuplicateError(null);
                }}
                placeholder="Character set name"
                className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan"
                autoFocus
                onKeyDown={(e) => {
                  if (isImeComposing(e)) return;
                  if (e.key === "Enter" && duplicateName.trim()) {
                    handleDuplicate();
                  } else if (e.key === "Escape") {
                    modals.close("duplicate");
                  }
                }}
              />
              {duplicateError && (
                <p role="alert" className="mt-2 text-sm text-red-400">
                  {duplicateError}
                </p>
              )}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => modals.close("duplicate")}
                className="flex-1 px-4 py-2 text-sm border border-retro-grid/50 rounded text-gray-400 hover:border-retro-grid hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDuplicate}
                disabled={!duplicateName.trim() || duplicating}
                className="flex-1 px-4 py-2 text-sm bg-retro-cyan/20 border border-retro-cyan rounded text-retro-cyan hover:bg-retro-cyan/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {duplicating ? "Duplicating..." : "Duplicate"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation dialog */}
      {modals.isOpen("delete-confirm") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => modals.close("delete-confirm")} />
          <div className="relative w-full max-w-md bg-retro-navy border border-retro-grid/50 rounded-lg shadow-xl p-6">
            <h2 className="text-lg font-medium text-white mb-2">Delete Character Set?</h2>
            <p className="text-sm text-gray-400 mb-4">
              Are you sure you want to delete &quot;{characterSet?.metadata.name}&quot;? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => modals.close("delete-confirm")}
                className="flex-1 px-4 py-2 text-sm border border-retro-grid/50 rounded text-gray-400 hover:border-retro-grid hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 px-4 py-2 text-sm bg-red-500/20 border border-red-500 rounded text-red-400 hover:bg-red-500/30 transition-colors disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Asked before New Set, Import Set or Export Set leaves unsaved changes */}
      {leaveAsk && (
        <ConfirmDialog
          isOpen
          title={leaveAsk.title}
          message={leaveAsk.message}
          variant={leaveAsk.saveLabel ? "info" : "warning"}
          confirmLabel={leaveAsk.saveLabel ?? leaveAsk.continueLabel}
          onConfirm={leaveAsk.saveLabel ? saveAndLeave : leaveWithoutSaving}
          secondaryLabel={leaveAsk.saveLabel ? leaveAsk.continueLabel : undefined}
          onSecondary={leaveWithoutSaving}
          onCancel={closeLeaveQuestion}
        />
      )}

      {/* Reset confirmation dialog */}
      {modals.isOpen("reset-confirm") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => modals.close("reset-confirm")} />
          <div className="relative w-full max-w-md bg-retro-navy border border-retro-grid/50 rounded-lg shadow-xl p-6">
            <h2 className="text-lg font-medium text-white mb-2">Reset to Last Saved?</h2>
            <p className="text-sm text-gray-400 mb-4">
              This will discard all unsaved changes and restore &quot;{characterSet?.metadata.name}&quot; to its last
              saved state. This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => modals.close("reset-confirm")}
                className="flex-1 px-4 py-2 text-sm border border-retro-grid/50 rounded text-gray-400 hover:border-retro-grid hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmReset}
                className="flex-1 px-4 py-2 text-sm bg-orange-500/20 border border-orange-500 rounded text-orange-400 hover:bg-orange-500/30 transition-colors"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear history confirmation dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("clear-history-confirm")}
        title="Clear History?"
        message="This will clear all undo/redo history. You will not be able to undo any previous changes after this action."
        confirmLabel="Clear History"
        cancelLabel="Cancel"
        variant="warning"
        onConfirm={confirmClearHistory}
        onCancel={() => modals.close("clear-history-confirm")}
      />

      {/* Delete character confirmation dialog */}
      <ConfirmDialog
        isOpen={modals.isOpen("delete-character-confirm")}
        title={editor.selectedIndices.size > 1 ? "Delete Characters?" : "Delete Character?"}
        message={
          editor.selectedIndices.size > 1
            ? `Are you sure you want to delete ${editor.selectedIndices.size} selected characters? Undo brings them back.`
            : "Are you sure you want to delete this character? Undo brings it back."
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={confirmDeleteCharacters}
        onCancel={() => modals.close("delete-character-confirm")}
      />
    </>
  );
}
