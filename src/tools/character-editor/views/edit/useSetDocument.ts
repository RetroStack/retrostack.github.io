/**
 * Character ROM Editor - the open set's life in the edit view
 *
 * Reading the set the address names, saving it, Reset, recovery, snapshots,
 * and the question asked before leaving with unsaved changes. The page owns
 * the state these act on; this is what they do.
 *
 * @module tools/character-editor/views/edit/useSetDocument
 */
"use client";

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
import { useSnapshots } from "@/tools/character-editor/hooks/useSnapshots";
import { useCharacterEditor } from "@/tools/character-editor/hooks/useCharacterEditor";
import { useEditorModals } from "@/tools/character-editor/hooks/useEditorModals";
import { CharacterSet, AnchorPoint } from "@/tools/character-editor/lib/types";
import { editHref } from "@/tools/character-editor/lib/library/setActions";
import { base64ToBinary, parseCharacterRom } from "@/core/lib/rom/codec";
import { useToast } from "@/core/components/toast/useToast";
import { errorMessage } from "@/core/lib/errors";

export interface UseSetDocumentOptions {
  router: ReturnType<typeof useRouter>;
  id: string | null;
  library: ReturnType<typeof useCharacterLibrary>;
  toast: ReturnType<typeof useToast>;
  editor: ReturnType<typeof useCharacterEditor>;
  openedIdRef: RefObject<string | null>;
  modals: ReturnType<typeof useEditorModals>;
  autoSave: ReturnType<typeof useAutoSave>;
  snapshots: ReturnType<typeof useSnapshots>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string | null>>;
  setSaving: Dispatch<SetStateAction<boolean>>;
  characterSet: CharacterSet | null;
  setCharacterSet: Dispatch<SetStateAction<CharacterSet | null>>;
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
}: UseSetDocumentOptions) {
  const { getById, save, loading: libraryLoading } = library;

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
        setError(errorMessage(failure, "Failed to load character set"));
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
  }, [characterSet, editor, save, autoSave, toast, setCharacterSet, setSaving]);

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
    handleRecover,
    pendingLeave,
  };
}
