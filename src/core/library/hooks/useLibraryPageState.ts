/**
 * useLibraryPageState Hook
 *
 * Manages common page-level UI state for library views:
 * - View mode (grid/list)
 * - Selection mode and selected items
 * - Delete modal state (single and multiple)
 * - Rename modal state
 * - Edit metadata modal state
 *
 * @module core/library/hooks/useLibraryPageState
 */

import { useState, useCallback, useMemo } from "react";
import type { ViewMode } from "@/core/lib/filters/types";

export interface UseLibraryPageStateOptions {
  /** Initial view mode */
  initialViewMode?: ViewMode;
}

export interface UseLibraryPageStateResult {
  // View mode
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;

  // Selection mode
  selectionMode: boolean;
  selectedIds: Set<string>;
  enterSelectionMode: () => void;
  exitSelectionMode: () => void;
  toggleSelection: (id: string, selected: boolean) => void;
  selectAll: (ids: string[]) => void;
  clearSelection: () => void;

  // Delete modal (single)
  deleteId: string | null;
  setDeleteId: (id: string | null) => void;
  isDeleting: boolean;
  setIsDeleting: (value: boolean) => void;

  // Delete multiple modal
  deleteMultipleIds: string[];
  confirmDeleteMultiple: () => void;
  clearDeleteMultiple: () => void;
  isDeletingMultiple: boolean;
  setIsDeletingMultiple: (value: boolean) => void;

  // Rename modal
  renameId: string | null;
  renameName: string;
  isRenaming: boolean;
  startRename: (id: string, currentName: string) => void;
  setRenameName: (name: string) => void;
  setIsRenaming: (value: boolean) => void;
  cancelRename: () => void;
  completeRename: () => void;

  // Edit metadata modal
  editMetadataId: string | null;
  setEditMetadataId: (id: string | null) => void;

  // Computed
  hasSelection: boolean;
  selectionCount: number;
}

/**
 * Hook for managing common library page UI state
 *
 * @param options - Configuration options
 * @returns Page state and handlers
 *
 * @example
 * ```tsx
 * const pageState = useLibraryPageState({ initialViewMode: "grid" });
 *
 * // View mode
 * <ViewModeToggle value={pageState.viewMode} onChange={pageState.setViewMode} />
 *
 * // Selection mode
 * <Button onClick={pageState.enterSelectionMode}>Select</Button>
 * <Checkbox
 *   checked={pageState.selectedIds.has(item.id)}
 *   onChange={(selected) => pageState.toggleSelection(item.id, selected)}
 * />
 *
 * // Delete
 * <Button onClick={() => pageState.setDeleteId(item.id)}>Delete</Button>
 * <DeleteConfirmModal
 *   isOpen={!!pageState.deleteId}
 *   onConfirm={handleDelete}
 *   onCancel={() => pageState.setDeleteId(null)}
 * />
 *
 * // Rename
 * <Button onClick={() => pageState.startRename(item.id, item.name)}>Rename</Button>
 * <RenameModal
 *   isOpen={!!pageState.renameId}
 *   currentName={pageState.renameName}
 *   onChange={pageState.setRenameName}
 *   onRename={handleRename}
 *   onCancel={pageState.cancelRename}
 *   isLoading={pageState.isRenaming}
 * />
 * ```
 */
export function useLibraryPageState(
  options: UseLibraryPageStateOptions = {},
): UseLibraryPageStateResult {
  const { initialViewMode = "grid" } = options;

  // View mode state
  const [viewMode, setViewMode] = useState<ViewMode>(initialViewMode);

  // Selection mode state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Delete state
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteMultipleIds, setDeleteMultipleIds] = useState<string[]>([]);
  const [isDeletingMultiple, setIsDeletingMultiple] = useState(false);

  // Rename state
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameName, setRenameName] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);

  // Edit metadata state
  const [editMetadataId, setEditMetadataId] = useState<string | null>(null);

  // Selection mode handlers
  const enterSelectionMode = useCallback(() => {
    setSelectionMode(true);
  }, []);

  const exitSelectionMode = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, []);

  const toggleSelection = useCallback((id: string, selected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (selected) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback((ids: string[]) => {
    setSelectedIds(new Set(ids));
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  // Delete multiple handlers
  const confirmDeleteMultiple = useCallback(() => {
    setDeleteMultipleIds(Array.from(selectedIds));
  }, [selectedIds]);

  const clearDeleteMultiple = useCallback(() => {
    setDeleteMultipleIds([]);
  }, []);

  // Rename handlers
  const startRename = useCallback((id: string, currentName: string) => {
    setRenameId(id);
    setRenameName(currentName);
  }, []);

  const cancelRename = useCallback(() => {
    setRenameId(null);
    setRenameName("");
    setIsRenaming(false);
  }, []);

  const completeRename = useCallback(() => {
    setRenameId(null);
    setRenameName("");
    setIsRenaming(false);
  }, []);

  // Computed values
  const hasSelection = useMemo(() => selectedIds.size > 0, [selectedIds.size]);
  const selectionCount = selectedIds.size;

  return {
    // View mode
    viewMode,
    setViewMode,

    // Selection mode
    selectionMode,
    selectedIds,
    enterSelectionMode,
    exitSelectionMode,
    toggleSelection,
    selectAll,
    clearSelection,

    // Delete modal (single)
    deleteId,
    setDeleteId,
    isDeleting,
    setIsDeleting,

    // Delete multiple modal
    deleteMultipleIds,
    confirmDeleteMultiple,
    clearDeleteMultiple,
    isDeletingMultiple,
    setIsDeletingMultiple,

    // Rename modal
    renameId,
    renameName,
    isRenaming,
    startRename,
    setRenameName,
    setIsRenaming,
    cancelRename,
    completeRename,

    // Edit metadata modal
    editMetadataId,
    setEditMetadataId,

    // Computed
    hasSelection,
    selectionCount,
  };
}
