/**
 * Library Standard Modals
 *
 * The three dialogs every library page has, wired to the page's state and
 * its item actions: delete one, delete the selection, rename. Each page used
 * to write the same wiring out for itself.
 *
 * @module core/library/components/LibraryStandardModals
 */
"use client";

import { DeleteConfirmModal, DeleteMultipleConfirmModal } from "@/core/library/components/DeleteConfirmModal";
import { RenameModal } from "@/core/library/components/RenameModal";
import type { UseLibraryPageStateResult } from "@/core/library/hooks/useLibraryPageState";

export interface LibraryStandardModalsProps {
  /** Page state from useLibraryPageState */
  pageState: UseLibraryPageStateResult;
  /** The confirm handlers of useLibraryItemActions */
  actions: {
    confirmDelete: () => void | Promise<void>;
    confirmDeleteMultiple: () => void | Promise<void>;
    confirmRename: () => void | Promise<void>;
  };
  /** The item's noun as a sentence uses it: "character set" */
  itemLabel: string;
  /** The item's noun as the Rename dialog's title uses it: "Character Set" */
  itemTitle: string;
  /**
   * Name of the item waiting to be deleted. `null` when it is not in the
   * list any more, and then nothing is asked.
   */
  deleteItemName: string | null;
  /** Names of the selected items waiting to be deleted together, for the question to give. */
  deleteMultipleNames: readonly string[];
}

export function LibraryStandardModals({ pageState, actions, itemLabel, itemTitle, deleteItemName, deleteMultipleNames }: LibraryStandardModalsProps) {
  return (
    <>
      <DeleteConfirmModal
        isOpen={!!pageState.deleteId && deleteItemName !== null}
        itemName={deleteItemName ?? ""}
        itemLabel={itemLabel}
        onConfirm={actions.confirmDelete}
        onCancel={() => pageState.setDeleteId(null)}
      />

      <DeleteMultipleConfirmModal
        isOpen={pageState.deleteMultipleIds.length > 0}
        itemNames={deleteMultipleNames}
        itemLabel={itemLabel}
        onConfirm={actions.confirmDeleteMultiple}
        onCancel={pageState.clearDeleteMultiple}
      />

      <RenameModal
        isOpen={!!pageState.renameId}
        currentName={pageState.renameName}
        itemLabel={itemTitle}
        isLoading={pageState.isRenaming}
        onNameChange={pageState.setRenameName}
        onRename={actions.confirmRename}
        onClose={pageState.cancelRename}
      />
    </>
  );
}
