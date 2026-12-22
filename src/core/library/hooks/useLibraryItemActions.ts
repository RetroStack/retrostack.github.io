/**
 * useLibraryItemActions Hook
 *
 * Provides common CRUD action handlers for library items:
 * - Delete (single and multiple)
 * - Rename
 * - Metadata editing
 * - Toggle pinned
 * - Selection mode actions
 *
 * This hook abstracts the common patterns used across library pages,
 * reducing duplication while allowing tool-specific customization through
 * callback functions.
 *
 * @module core/library/hooks/useLibraryItemActions
 */

import { useCallback, useRef } from "react";
import type { UseLibraryPageStateResult } from "@/core/library/hooks/useLibraryPageState";
import { lockedItemReason } from "@/core/library/lib/lockedItems";

export interface UseLibraryItemActionsOptions<TItem, TMetadata> {
  /** Page state from useLibraryPageState */
  pageState: UseLibraryPageStateResult;

  /** Toast instance for notifications */
  toast: {
    success: (message: string) => void;
    error: (message: string) => void;
  };

  /** List of items in the library */
  items: TItem[];

  /** Extract ID from an item */
  getItemId: (item: TItem) => string;

  /** Extract name from an item */
  getItemName: (item: TItem) => string;

  /** Whether an item is locked in Files: it is then neither renamed nor deleted, and no dialog asks. */
  isItemLocked?: (item: TItem) => boolean;

  /** Delete a single item by ID */
  deleteItem: (id: string) => Promise<void>;

  /** Delete multiple items by IDs (optional - will loop over deleteItem if not provided) */
  deleteMultiple?: (ids: string[]) => Promise<void>;

  /** Rename an item */
  renameItem: (id: string, name: string) => Promise<void>;

  /** Update item metadata */
  updateMetadata: (id: string, metadata: TMetadata) => Promise<void>;

  /** Toggle pinned status */
  togglePinned: (id: string) => Promise<void>;

  /** Singular label for the item type (e.g., "character set", "document") */
  itemLabel: string;

  /** Plural label for the item type (e.g., "character sets", "documents") */
  itemLabelPlural?: string;
}

export interface UseLibraryItemActionsResult<TMetadata> {
  // Delete handlers
  /** Open delete confirmation for a single item */
  handleDelete: (id: string) => void;
  /** Confirm and execute single delete */
  confirmDelete: () => Promise<void>;
  /** Confirm and execute multiple delete */
  confirmDeleteMultiple: () => Promise<void>;

  // Rename handlers
  /** Open rename modal for an item */
  handleRename: (id: string) => void;
  /** Confirm and execute rename */
  confirmRename: () => Promise<void>;

  // Metadata handlers
  /** Open metadata edit modal for an item */
  handleEditMetadata: (id: string) => void;
  /** Save metadata changes */
  handleSaveMetadata: (metadata: TMetadata) => Promise<void>;

  // Pin handler
  /** Toggle pinned status for an item */
  handleTogglePinned: (id: string) => Promise<void>;

  // Selection handlers
  /** Toggle selection for a single item */
  handleSelect: (id: string, selected: boolean) => void;
  /** Select all items from provided IDs */
  handleSelectAll: (selectableIds: string[]) => void;
  /** Exit selection mode and clear selection */
  handleCancelSelection: () => void;
  /** Enter selection mode */
  handleEnterSelectionMode: () => void;
  /** Open delete confirmation for selected items */
  handleDeleteSelected: () => void;
}

/**
 * Hook for managing common library item actions
 *
 * @param options - Configuration options with callbacks and dependencies
 * @returns Action handlers for CRUD operations and selection management
 *
 * @example
 * ```tsx
 * const actions = useLibraryItemActions({
 *   pageState,
 *   toast,
 *   items: characterSets,
 *   getItemId: (item) => item.metadata.id,
 *   getItemName: (item) => item.metadata.name,
 *   deleteItem: deleteSet,
 *   renameItem: rename,
 *   updateMetadata: (id, meta) => updateMetadata(id, meta),
 *   togglePinned,
 *   itemLabel: "character set",
 * });
 *
 * // Use in components
 * <Button onClick={() => actions.handleDelete(item.id)}>Delete</Button>
 * <DeleteConfirmModal onConfirm={actions.confirmDelete} />
 * ```
 */
export function useLibraryItemActions<TItem, TMetadata>(
  options: UseLibraryItemActionsOptions<TItem, TMetadata>,
): UseLibraryItemActionsResult<TMetadata> {
  const {
    pageState,
    toast,
    items,
    getItemId,
    getItemName,
    isItemLocked,
    deleteItem,
    deleteMultiple,
    renameItem,
    updateMetadata,
    togglePinned,
    itemLabel,
    itemLabelPlural = `${itemLabel}s`,
  } = options;

  // Use ref to always access the latest pageState values in callbacks
  // This avoids stale closure issues with memoized callbacks
  const pageStateRef = useRef(pageState);
  pageStateRef.current = pageState;

  // ============================================
  // Delete handlers
  // ============================================

  // The first of these items that is locked in Files, said to the user: the
  // file system refuses it, so nothing is asked and nothing is started.
  const refusedForLock = useCallback(
    (ids: readonly string[]): boolean => {
      const locked = items.find((item) => ids.includes(getItemId(item)) && isItemLocked?.(item));
      if (locked) toast.error(lockedItemReason(getItemName(locked)));
      return locked !== undefined;
    },
    [items, getItemId, getItemName, isItemLocked, toast],
  );

  const handleDelete = useCallback(
    (id: string) => {
      if (refusedForLock([id])) return;
      pageStateRef.current.setDeleteId(id);
    },
    [refusedForLock],
  );

  const confirmDelete = useCallback(async () => {
    const state = pageStateRef.current;
    const idToDelete = state.deleteId;
    if (!idToDelete) return;

    try {
      state.setIsDeleting(true);
      await deleteItem(idToDelete);
      toast.success(`${capitalize(itemLabel)} deleted`);
    } catch (e) {
      console.error("Failed to delete:", e);
      toast.error(`Failed to delete ${itemLabel}`);
    } finally {
      state.setIsDeleting(false);
      state.setDeleteId(null);
    }
  }, [deleteItem, toast, itemLabel]);

  const confirmDeleteMultiple = useCallback(async () => {
    const state = pageStateRef.current;
    const idsToDelete = state.deleteMultipleIds;
    if (idsToDelete.length === 0) return;

    try {
      state.setIsDeletingMultiple(true);

      if (deleteMultiple) {
        // Use bulk delete if available
        await deleteMultiple(idsToDelete);
      } else {
        // Fall back to sequential deletion
        for (const id of idsToDelete) {
          await deleteItem(id);
        }
      }

      toast.success(`${idsToDelete.length} ${idsToDelete.length === 1 ? itemLabel : itemLabelPlural} deleted`);
      state.clearSelection();
      state.exitSelectionMode();
    } catch (e) {
      console.error("Failed to delete:", e);
      toast.error(`Failed to delete ${itemLabelPlural}`);
    } finally {
      state.setIsDeletingMultiple(false);
      state.clearDeleteMultiple();
    }
  }, [deleteItem, deleteMultiple, toast, itemLabel, itemLabelPlural]);

  // ============================================
  // Rename handlers
  // ============================================

  const handleRename = useCallback(
    (id: string) => {
      const item = items.find((i) => getItemId(i) === id);
      if (item && !refusedForLock([id])) {
        pageStateRef.current.startRename(id, getItemName(item));
      }
    },
    [items, getItemId, getItemName, refusedForLock],
  );

  const confirmRename = useCallback(async () => {
    const state = pageStateRef.current;
    const idToRename = state.renameId;
    const newName = state.renameName.trim();
    if (!idToRename || !newName) return;

    try {
      state.setIsRenaming(true);
      await renameItem(idToRename, newName);
      toast.success(`${capitalize(itemLabel)} renamed`);
      state.completeRename();
    } catch (e) {
      console.error("Failed to rename:", e);
      toast.error(`Failed to rename ${itemLabel}`);
      state.setIsRenaming(false);
    }
  }, [renameItem, toast, itemLabel]);

  // ============================================
  // Metadata handlers
  // ============================================

  const handleEditMetadata = useCallback((id: string) => {
    pageStateRef.current.setEditMetadataId(id);
  }, []);

  const handleSaveMetadata = useCallback(
    async (metadata: TMetadata) => {
      const state = pageStateRef.current;
      const idToUpdate = state.editMetadataId;
      if (!idToUpdate) return;

      try {
        await updateMetadata(idToUpdate, metadata);
        toast.success("Metadata updated");
        state.setEditMetadataId(null);
      } catch (e) {
        console.error("Failed to update metadata:", e);
        toast.error("Failed to update metadata");
      }
    },
    [updateMetadata, toast],
  );

  // ============================================
  // Pin handler
  // ============================================

  const handleTogglePinned = useCallback(
    async (id: string) => {
      try {
        await togglePinned(id);
      } catch (e) {
        console.error("Failed to toggle pinned:", e);
        toast.error("Failed to toggle pinned status");
      }
    },
    [togglePinned, toast],
  );

  // ============================================
  // Selection handlers
  // ============================================

  const handleSelect = useCallback((id: string, selected: boolean) => {
    pageStateRef.current.toggleSelection(id, selected);
  }, []);

  const handleSelectAll = useCallback((selectableIds: string[]) => {
    pageStateRef.current.selectAll(selectableIds);
  }, []);

  const handleCancelSelection = useCallback(() => {
    pageStateRef.current.exitSelectionMode();
  }, []);

  const handleEnterSelectionMode = useCallback(() => {
    pageStateRef.current.enterSelectionMode();
  }, []);

  const handleDeleteSelected = useCallback(() => {
    // All of them or none: the ones before a locked item were deleted, and
    // the deletion stopped at it.
    if (refusedForLock([...pageStateRef.current.selectedIds])) return;
    pageStateRef.current.confirmDeleteMultiple();
  }, [refusedForLock]);

  return {
    // Delete handlers
    handleDelete,
    confirmDelete,
    confirmDeleteMultiple,

    // Rename handlers
    handleRename,
    confirmRename,

    // Metadata handlers
    handleEditMetadata,
    handleSaveMetadata,

    // Pin handler
    handleTogglePinned,

    // Selection handlers
    handleSelect,
    handleSelectAll,
    handleCancelSelection,
    handleEnterSelectionMode,
    handleDeleteSelected,
  };
}

/**
 * Capitalize the first letter of a string
 */
function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
