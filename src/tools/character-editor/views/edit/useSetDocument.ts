/**
 * Character ROM Editor - the open set's life in the edit view
 *
 * Reading the set the address names, saving it, Save As, Duplicate, Delete,
 * Reset, recovery, snapshots, and the question asked before leaving with
 * unsaved changes. The page owns the state these act on; this is what they do.
 *
 * @module tools/character-editor/views/edit/useSetDocument
 */
"use client";

import { formatCount, pluralOf } from "@/core/lib/utils/formatting";
import { createLogger } from "@/core/lib/log";
import { couldNot } from "@/core/lib/storage/storageErrors";
import { BUILT_IN_READ_ONLY, SET_FILE_GONE, SET_FILE_LOCKED, SET_NOT_DELETED, SNAPSHOT, saved, METADATA_SAVED, REORDERED, copiedInto, imported, resized, scaled } from "@/tools/character-editor/lib/messages";
import type { UseVfsDocumentResult } from "@/core/vfs/hooks/useVfsDocument";
import { writeLastFolder } from "@/core/vfs/lib/folderMemory";
import { CHARACTER_SET_TOOL_ID, setNameOf } from "@/tools/character-editor/lib/storage/vfsMapping";
import { useState, useEffect, useCallback, type Dispatch, type RefObject, type SetStateAction } from "react";
import { useRouter } from "next/navigation";
import { type LeaveReason } from "@/tools/character-editor/lib/leaveQuestion";
import {
  planSnapshotRestore,
  type RestoredSnapshot,
  type SnapshotRestorePlan,
} from "@/tools/character-editor/lib/snapshotRestore";
import { useCharacterLibrary } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { useAutoSave } from "@/tools/character-editor/hooks/useAutoSave";
import { KEEPS_ONE_CHARACTER } from "@/tools/character-editor/hooks/useCharacterCRUD";
import { fitCharacters } from "@/tools/character-editor/lib/transforms";
import { useSnapshots } from "@/tools/character-editor/hooks/useSnapshots";
import { useCharacterEditor } from "@/tools/character-editor/hooks/useCharacterEditor";
import type { UseModalManagerResult } from "@/core/hooks/useModalManager";
import type { CharacterEditorModal } from "@/tools/character-editor/lib/modals";
import { CharacterSet, AnchorPoint, Character } from "@/tools/character-editor/lib/types";
import type { ScaleAlgorithm } from "@/tools/character-editor/lib/transforms";
import { CHARACTER_EDITOR_PATH, copiedSet, copyName, editHref } from "@/tools/character-editor/lib/library/setActions";
import { base64ToBinary, parseCharacterRom } from "@/core/lib/rom/codec";
import { useToast } from "@/core/components/toast/useToast";
import { errorMessage } from "@/core/lib/errors";

const log = createLogger("character-editor");

export interface UseSetDocumentOptions {
  router: ReturnType<typeof useRouter>;
  id: string | null;
  library: ReturnType<typeof useCharacterLibrary>;
  toast: ReturnType<typeof useToast>;
  editor: ReturnType<typeof useCharacterEditor>;
  openedIdRef: RefObject<string | null>;
  modals: UseModalManagerResult<CharacterEditorModal>;
  autoSave: ReturnType<typeof useAutoSave>;
  snapshots: ReturnType<typeof useSnapshots>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string | null>>;
  setSaving: Dispatch<SetStateAction<boolean>>;
  characterSet: CharacterSet | null;
  setCharacterSet: Dispatch<SetStateAction<CharacterSet | null>>;
  setDeleting: Dispatch<SetStateAction<boolean>>;
  setDuplicating: Dispatch<SetStateAction<boolean>>;
  duplicateName: string;
  setDuplicateName: Dispatch<SetStateAction<string>>;
  setDuplicateError: Dispatch<SetStateAction<string | null>>;
  /** The open set as a file in Files: whether it is still there, and whether it can be written over. */
  file: Pick<UseVfsDocumentResult, "node" | "missing">;
}

/** Why the open set cannot be saved where it is, or null: its file was locked or deleted in Files since it was opened. */
export function inPlaceRefusal(file: Pick<UseVfsDocumentResult, "node" | "missing">): string | null {
  if (file.missing) return SET_FILE_GONE;
  return file.node?.locked ? SET_FILE_LOCKED : null;
}

export function useSetDocument({
  router,
  id,
  library,
  toast,
  editor,
  openedIdRef,
  modals,
  autoSave,
  snapshots,
  setLoading,
  setError,
  setSaving,
  characterSet,
  setCharacterSet,
  setDeleting,
  setDuplicating,
  duplicateName,
  setDuplicateName,
  setDuplicateError,
  file,
}: UseSetDocumentOptions) {
  const { getById, save, deleteSet, togglePinned, loading: libraryLoading } = library;

  // Handle snapshot save
  const handleSnapshotSave = useCallback(
    async (name: string) => {
      const success = await snapshots.saveNewSnapshot(name, editor.characters, editor.config);
      if (success) {
        toast.success(SNAPSHOT.saved);
      } else {
        toast.error(SNAPSHOT.notSaved);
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
        toast.success(snapshotName ? `Restored: ${snapshotName}. Not saved yet.` : "Snapshot restored. Not saved yet.");
        return plan;
      }

      editor.replaceCharactersAtIndices(plan.characters, plan.indices, "Partial snapshot restore");
      const count = formatCount(plan.applied, "character");
      toast.success(snapshotName ? `Restored ${count} from: ${snapshotName}` : `Restored ${count}`);
      if (plan.resizedFrom) {
        toast.warning(
          `The snapshot's characters were resized from ${plan.resizedFrom.width}x${plan.resizedFrom.height} to fit this set.`,
        );
      }
      if (plan.skipped > 0) {
        toast.warning(
          `${formatCount(plan.skipped, "character")} ${pluralOf(plan.skipped, "was", "were")} left out: this set has only ${editor.characters.length}.`,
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
        toast.success(SNAPSHOT.deleted);
      } else {
        toast.error(SNAPSHOT.notDeleted);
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
        toast.error(SNAPSHOT.notRenamed);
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
        log.error(`character set "${id}" could not be opened:`, failure);
        setError(errorMessage(failure, couldNot("load the character set")));
      } else if (!loaded) {
        openedIdRef.current = null;
        setError("Character set not found");
      } else if (loaded.metadata.id !== id) {
        // Opened by an id from before sets were files: a bundled set's key,
        // or the id an earlier release gave a saved set. The address moves
        // on to the id the set has now, since autosave and snapshots are
        // keyed on what the address says; this effect then runs again, and
        // the page stays on its spinner until it does.
        router.replace(editHref(loaded.metadata.id));
        return;
      } else {
        setCharacterSet(loaded);
        editor.reset(loaded);
      }
      setLoading(false);
    }

    loadCharacterSet();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the load is keyed on the address and on the library having loaded; `editor` is a new object on every render and must not start it again
  }, [id, libraryLoading]);

  // Handle save
  const handleSave = useCallback(async (): Promise<boolean> => {
    if (!characterSet) return false;

    // Prevent saving built-in sets
    if (characterSet.metadata.isBuiltIn) {
      toast.info(BUILT_IN_READ_ONLY);
      return false;
    }

    // Locked or deleted in Files since it was opened: there is nothing to
    // save over. Written all the same, a locked file refused with the store's
    // words, and a deleted set came back as a new file under an id this page
    // did not have, so every save after it found its own name taken. Save As
    // is what keeps the work, so it is what opens.
    const refusal = inPlaceRefusal(file);
    if (refusal) {
      toast.info(refusal);
      modals.open("save-as");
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
      toast.success(saved(updatedSet.metadata.name));
      return true;
    } catch (e) {
      log.error("the set could not be saved:", e);
      toast.error(couldNot("save your changes", e));
      return false;
    } finally {
      setSaving(false);
    }
  }, [file, modals, characterSet, editor, save, autoSave, toast, setCharacterSet, setSaving]);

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
      toast.success("Changes discarded");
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
    toast.success("History cleared");
    modals.close("clear-history-confirm");
  }, [editor, toast, modals]);

  // Handle resize
  const handleResize = useCallback(
    (newWidth: number, newHeight: number, anchor: AnchorPoint) => {
      editor.resizeCharacters(newWidth, newHeight, anchor);
      toast.success(resized(newWidth, newHeight));
    },
    [editor, toast],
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
        log.error("the unsaved changes could not be recovered:", e);
        autoSave.discard();
        toast.error(couldNot("recover your changes"));
      }
    }
  }, [autoSave, characterSet, editor, toast]);

  // Save As: the copy is saved and the editor's autosave cleared; the caller opens it.
  // A refusal - a name already taken - goes to `onRefused` when a dialog is there to show it.
  const saveSetAs = useCallback(
    async (name: string, onRefused?: (reason: string) => void, folder?: string): Promise<string | null> => {
      if (!characterSet || !name.trim()) return null;
      try {
        const newId = await save(copiedSet(characterSet, editor, name), folder === undefined ? undefined : { folder });
        // For the next Save As that has no folder of its own to start in.
        if (folder !== undefined) writeLastFolder(CHARACTER_SET_TOOL_ID, folder);
        autoSave.clearAutoSave();
        toast.success(`Saved as "${name.trim()}"`);
        return newId;
      } catch (e) {
        log.error("the copy could not be saved:", e);
        const reason = errorMessage(e, "Failed to save copy");
        if (onRefused) onRefused(reason);
        else toast.error(reason);
        return null;
      }
    },
    [characterSet, editor, save, autoSave, toast],
  );

  // Save As, from the file dialog: the copy goes into the folder it was given, under
  // the name it was given there, and is then the open set.
  const saveSetAsTo = useCallback(
    async (target: { folder: string; name: string }) => {
      modals.close("save-as");
      const newId = await saveSetAs(setNameOf(target.name), undefined, target.folder);
      if (newId) router.push(editHref(newId));
    },
    [saveSetAs, router, modals],
  );

  // Open Set, from the file dialog: another set of the library's, by its file.
  const openSetFile = useCallback(
    (node: { id: string }) => {
      modals.close("open-file");
      if (node.id !== characterSet?.metadata.id) leaveFor(editHref(node.id), "open");
    },
    [modals, characterSet?.metadata.id, leaveFor],
  );

  // Delete the open set; the caller leaves the page
  const deleteOpenSet = useCallback(async (): Promise<boolean> => {
    if (!id) return false;
    try {
      await deleteSet(id);
      toast.success("Character set deleted");
      return true;
    } catch (e) {
      log.error("the set could not be deleted:", e);
      toast.error(SET_NOT_DELETED);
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
  }, [deleteOpenSet, router, modals, setDeleting]);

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
          toast.success(METADATA_SAVED);
          return true;
        } catch (e) {
          log.error("the set could not be pinned:", e);
          toast.error(couldNot("update the metadata"));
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
        toast.success(METADATA_SAVED);
        return true;
      } catch (e) {
        log.error("the set's info could not be updated:", e);
        toast.error(couldNot("update the metadata"));
        return false;
      }
    },
    [characterSet, save, togglePinned, toast, setCharacterSet],
  );

  // Open Save As dialog
  const openSaveAsDialog = useCallback(() => modals.open("save-as"), [modals]);

  // Open Duplicate dialog
  const openDuplicateDialog = useCallback(() => {
    setDuplicateName(characterSet?.metadata.name ? copyName(characterSet.metadata.name) : "");
    setDuplicateError(null);
    modals.open("duplicate");
  }, [characterSet?.metadata.name, modals, setDuplicateError, setDuplicateName]);

  // Duplicate the open set, with the editor's changes; the caller opens it
  const duplicateOpenSet = useCallback(
    async (name: string, onRefused?: (reason: string) => void): Promise<string | null> => {
      if (!characterSet || !name.trim()) return null;
      try {
        const newId = await save(copiedSet(characterSet, editor, name));
        toast.success(`Duplicated as "${name.trim()}"`);
        return newId;
      } catch (e) {
        log.error("the set could not be duplicated:", e);
        const reason = errorMessage(e, couldNot("duplicate the character set"));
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
  }, [duplicateName, duplicateOpenSet, router, modals, setDuplicateError, setDuplicateName, setDuplicating]);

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
      const targets = new Set([editor.selectedIndex, ...editor.batchSelection]);
      editor.copyCharacter(sourceIndex, targets);
      toast.success(copiedInto(targets.size));
    },
    [editor, toast],
  );

  // Import Characters: the chosen characters, already at this set's size, are added at the end
  const addImportedCharacters = useCallback(
    (chars: Character[]) => {
      editor.addCharacters(chars);
      toast.success(imported(chars.length));
    },
    [editor, toast],
  );

  // Reorder: the set's characters in their new order
  const reorderCharacters = useCallback(
    (chars: Character[]) => {
      editor.setCharacters(chars);
      toast.success(REORDERED);
    },
    [editor, toast],
  );

  // Scale: the selected characters, each redrawn at the factor within the set's size
  const scaleSelection = useCallback(
    (scale: number, anchor: AnchorPoint, algorithm: ScaleAlgorithm) => {
      const count = editor.selectedIndices.size;
      editor.scaleSelected(scale, anchor, algorithm);
      toast.success(scaled(count));
    },
    [editor, toast],
  );

  // Paste Hex: the parsed characters are added at the end
  const addPastedCharacters = useCallback(
    (chars: Character[]) => {
      // Paste Hex reads at a size of its own; what joins the set is fitted to the set's.
      editor.addCharacters(fitCharacters(chars, editor.config.width, editor.config.height));
      toast.success(imported(chars.length));
    },
    [editor, toast],
  );

  return {
    handleSnapshotSave,
    handleSnapshotRestore,
    handleSnapshotDelete,
    handleSnapshotRename,
    handleSave,
    leaveFor,
    closeLeaveQuestion,
    saveAndLeave,
    leaveWithoutSaving,
    handleExport,
    handleReset,
    confirmReset,
    handleClearHistory,
    confirmClearHistory,
    handleResize,
    scaleSelection,
    handleRecover,
    saveSetAs,
    saveSetAsTo,
    openSetFile,
    deleteOpenSet,
    handleDelete,
    handleMetadataUpdate,
    openSaveAsDialog,
    openDuplicateDialog,
    duplicateOpenSet,
    handleDuplicate,
    askToDeleteCharacters,
    confirmDeleteCharacters,
    copyIntoSelection,
    addPastedCharacters,
    addImportedCharacters,
    reorderCharacters,
    pendingLeave,
  };
}
