/**
 * useLibraryItemActions Hook
 *
 * Provides common CRUD action handlers for library items:
 * - Delete (single and multiple)
 * - Rename
 * - Duplicate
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

import { createLogger } from "@/core/lib/log";
import { useCallback, useRef, useState } from "react";
import type { UseLibraryPageStateResult } from "@/core/library/hooks/useLibraryPageState";
import { lockedItemReason } from "@/core/library/lib/lockedItems";
import { ITEM_MESSAGES, couldNotItem } from "@/core/library/lib/messages";
import { formatCount } from "@/core/lib/utils/formatting";

const log = createLogger("library");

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

  /** Whether an item is pinned, so a pin that fails is called a pin and an unpin an unpin. */
  isItemPinned?: (item: TItem) => boolean;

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

  /** Copy an item; resolves to the copy's id, or to nothing when the item is no longer there. */
  duplicateItem?: (id: string) => Promise<string | null | undefined>;

  /** Told the copy's id once it exists, to open it. */
  onDuplicated?: (newId: string) => void;

  /** Whether an item can be selected at all (a built-in one cannot). Every item can, unless this says otherwise. */
  isSelectable?: (item: TItem) => boolean;

  /** A page's own words for an outcome, where it has them. */
  messages?: {
    /** Instead of "Metadata updated". */
    metadataSaved?: string;
    /** What could not be done when the save fails, to follow "Could not": instead of `update the metadata of "<name>"`. */
    metadataAction?: (name: string) => string;
  };
}

export interface UseLibraryItemActionsResult<TMetadata, TItem = never> {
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

  // Duplicate handler
  /** Copy an item, say so, and hand the copy's id to `onDuplicated` */
  handleDuplicate: (id: string) => Promise<void>;

  // Metadata handlers
  /** Open metadata edit modal for an item */
  handleEditMetadata: (id: string) => void;
  /** Save metadata changes */
  handleSaveMetadata: (metadata: TMetadata) => Promise<void>;
  /** True while that save is being written */
  isSavingMetadata: boolean;

  // Pin handler
  /** Toggle pinned status for an item */
  handleTogglePinned: (id: string) => Promise<void>;

  // Selection handlers
  /** Toggle selection for a single item */
  handleSelect: (id: string, selected: boolean) => void;
  /** Select all items from provided IDs */
  handleSelectAll: (selectableIds: string[]) => void;
  /** Select every one of these items that can be selected: "select all" for the items on show */
  handleSelectVisible: (visible: readonly TItem[]) => void;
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
): UseLibraryItemActionsResult<TMetadata, TItem> {
  const {
    pageState,
    toast,
    items,
    getItemId,
    getItemName,
    isItemLocked,
    isItemPinned,
    deleteItem,
    deleteMultiple,
    renameItem,
    updateMetadata,
    togglePinned,
    itemLabel,
    itemLabelPlural = `${itemLabel}s`,
    duplicateItem,
    onDuplicated,
    isSelectable,
    messages,
  } = options;

  // Use ref to always access the latest pageState values in callbacks
  // This avoids stale closure issues with memoized callbacks
  const pageStateRef = useRef(pageState);
  pageStateRef.current = pageState;

  const itemsRef = useRef(items);
  itemsRef.current = items;
  /** The listed item with this id: read when an action ends, for the name its toast gives. */
  const listed = useCallback((id: string) => itemsRef.current.find((item) => getItemId(item) === id), [getItemId]);
  /** An item as a failure names it: its name in quotes, or what it is once it is no longer listed. */
  const subject = useCallback(
    (item: TItem | undefined) => (item ? `"${getItemName(item)}"` : `the ${itemLabel}`),
    [getItemName, itemLabel],
  );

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

    // Looked up before it goes: afterwards it is not listed.
    const item = listed(idToDelete);
    try {
      state.setIsDeleting(true);
      await deleteItem(idToDelete);
      toast.success(item ? ITEM_MESSAGES.deleted(getItemName(item)) : ITEM_MESSAGES.deletedMany(1, itemLabel, itemLabelPlural));
    } catch (e) {
      log.error(`could not delete ${itemLabel} "${idToDelete}":`, e);
      toast.error(couldNotItem(`delete ${subject(item)}`, e));
    } finally {
      state.setIsDeleting(false);
      state.setDeleteId(null);
    }
  }, [deleteItem, toast, itemLabel, itemLabelPlural, listed, subject, getItemName]);

  const confirmDeleteMultiple = useCallback(async () => {
    const state = pageStateRef.current;
    const idsToDelete = state.deleteMultipleIds;
    if (idsToDelete.length === 0) return;

    const only = idsToDelete.length === 1 ? listed(idsToDelete[0]!) : undefined;
    // For the log: how far a deletion one by one got, and at which item it stopped.
    let done = 0;
    let failedAt: string | null = null;
    try {
      state.setIsDeletingMultiple(true);

      if (deleteMultiple) {
        // Use bulk delete if available
        await deleteMultiple(idsToDelete);
      } else {
        // Fall back to sequential deletion
        for (const id of idsToDelete) {
          failedAt = id;
          await deleteItem(id);
          done += 1;
        }
      }

      // One selected item is named, as deleting it from its card names it.
      toast.success(only ? ITEM_MESSAGES.deleted(getItemName(only)) : ITEM_MESSAGES.deletedMany(idsToDelete.length, itemLabel, itemLabelPlural));
      state.clearSelection();
      state.exitSelectionMode();
    } catch (e) {
      const all = `${formatCount(idsToDelete.length, itemLabel, itemLabelPlural)} (${idsToDelete.join(", ")})`;
      // One call for all of them has no count to give; one by one, it is known which stopped it and how many went first.
      log.error(failedAt === null ? `could not delete ${all}:` : `could not delete ${itemLabel} "${failedAt}", after ${done} of ${all}:`, e);
      toast.error(couldNotItem(`delete ${only ? subject(only) : formatCount(idsToDelete.length, itemLabel, itemLabelPlural)}`, e));
    } finally {
      state.setIsDeletingMultiple(false);
      state.clearDeleteMultiple();
    }
  }, [deleteItem, deleteMultiple, toast, itemLabel, itemLabelPlural, listed, subject, getItemName]);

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

    const item = listed(idToRename);
    try {
      state.setIsRenaming(true);
      await renameItem(idToRename, newName);
      toast.success(ITEM_MESSAGES.renamedTo(newName));
      state.completeRename();
    } catch (e) {
      log.error(`could not rename ${itemLabel} "${idToRename}":`, e);
      toast.error(couldNotItem(`rename ${subject(item)}`, e));
      state.setIsRenaming(false);
    }
  }, [renameItem, toast, listed, subject, itemLabel]);

  // ============================================
  // Duplicate handler
  // ============================================

  const handleDuplicate = useCallback(
    async (id: string) => {
      if (!duplicateItem) return;
      const item = listed(id);
      try {
        const newId = await duplicateItem(id);
        if (newId) {
          toast.success(item ? ITEM_MESSAGES.duplicated(getItemName(item)) : `Duplicated ${subject(item)}`);
          onDuplicated?.(newId);
        }
      } catch (e) {
        log.error(`could not duplicate ${itemLabel} "${id}":`, e);
        toast.error(couldNotItem(`duplicate ${subject(item)}`, e));
      }
    },
    [duplicateItem, onDuplicated, toast, itemLabel, listed, subject, getItemName],
  );

  // ============================================
  // Metadata handlers
  // ============================================

  const handleEditMetadata = useCallback((id: string) => {
    pageStateRef.current.setEditMetadataId(id);
  }, []);

  const [isSavingMetadata, setIsSavingMetadata] = useState(false);
  const metadataSaved = messages?.metadataSaved ?? "Metadata updated";
  const metadataAction = messages?.metadataAction;

  const handleSaveMetadata = useCallback(
    async (metadata: TMetadata) => {
      const state = pageStateRef.current;
      const idToUpdate = state.editMetadataId;
      if (!idToUpdate) return;

      setIsSavingMetadata(true);
      try {
        await updateMetadata(idToUpdate, metadata);
        toast.success(metadataSaved);
        state.setEditMetadataId(null);
      } catch (e) {
        log.error(`could not update the metadata of ${itemLabel} "${idToUpdate}":`, e);
        const item = listed(idToUpdate);
        toast.error(couldNotItem(item && metadataAction ? metadataAction(getItemName(item)) : `update the metadata of ${subject(item)}`, e));
      } finally {
        setIsSavingMetadata(false);
      }
    },
    [updateMetadata, toast, metadataSaved, metadataAction, listed, subject, getItemName, itemLabel],
  );

  // ============================================
  // Pin handler
  // ============================================

  const handleTogglePinned = useCallback(
    async (id: string) => {
      const item = listed(id);
      try {
        await togglePinned(id);
      } catch (e) {
        // Which of the two was asked for, where the page can say; neither word is claimed where it cannot.
        const verb = item && isItemPinned ? (isItemPinned(item) ? "unpin" : "pin") : "pin or unpin";
        log.error(`could not ${verb} ${itemLabel} "${id}":`, e);
        toast.error(couldNotItem(`${verb} ${subject(item)}`, e));
      }
    },
    [togglePinned, toast, listed, subject, isItemPinned, itemLabel],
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

  const handleSelectVisible = useCallback(
    (visible: readonly TItem[]) => {
      pageStateRef.current.selectAll((isSelectable ? visible.filter(isSelectable) : visible).map(getItemId));
    },
    [isSelectable, getItemId],
  );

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

    // Duplicate handler
    handleDuplicate,

    // Metadata handlers
    handleEditMetadata,
    handleSaveMetadata,
    isSavingMetadata,

    // Pin handler
    handleTogglePinned,

    // Selection handlers
    handleSelect,
    handleSelectAll,
    handleSelectVisible,
    handleCancelSelection,
    handleEnterSelectionMode,
    handleDeleteSelected,
  };
}
