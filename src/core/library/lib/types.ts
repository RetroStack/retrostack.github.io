/**
 * Shared Library Types
 *
 * Common types used across library pages (Character Editor, Binary Editor, etc.)
 *
 * @module core/library/lib/types
 */

import type { ViewMode, SortDirection, IsPinnedFilterValue } from "@/core/lib/filters/types";
import type { PaginatedResult, PageSize } from "@/core/lib/pagination/paginationUtils";

// Re-export for convenience
export type { ViewMode, SortDirection, IsPinnedFilterValue, PaginatedResult, PageSize };

/**
 * Standard library item actions
 * Common action handlers that library cards typically support
 */
export interface LibraryItemActions {
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRename: (id: string) => void;
  onEditMetadata: (id: string) => void;
  onTogglePinned: (id: string) => void;
  onExport: (id: string) => void;
}

/**
 * Selection state for library pages
 */
export interface LibrarySelectionState {
  selectionMode: boolean;
  selectedIds: Set<string>;
}

/**
 * Delete modal state
 */
export interface LibraryDeleteState {
  deleteId: string | null;
  deleteMultipleIds: string[];
}

/**
 * Rename modal state
 */
export interface LibraryRenameState {
  renameId: string | null;
  renameName: string;
  isRenaming: boolean;
}

/**
 * Edit metadata modal state
 */
export interface LibraryMetadataState {
  editMetadataId: string | null;
}

/**
 * Combined library page UI state
 */
export interface LibraryPageState {
  // View mode
  viewMode: ViewMode;

  // Selection
  selection: LibrarySelectionState;

  // Modals
  delete: LibraryDeleteState;
  rename: LibraryRenameState;
  metadata: LibraryMetadataState;
}
