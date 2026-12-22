/**
 * Shared Library Types
 *
 * Common types used across library pages (Character Editor, Binary Editor, etc.)
 *
 * @module core/library/lib/types
 */

import type { ViewMode, SortDirection, IsPinnedFilterValue } from "@/core/lib/filters/types";
import type { PaginatedResult, PageSize } from "@/core/lib/pagination/paginationUtils";
import type { ReactNode } from "react";
import type { MenuItemBase } from "@/core/components/types";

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

// ---- Card and item contracts shared by the library card components ----

/**
 * Base interface for library items (documents, character sets, etc.)
 * These are the minimum fields required for the library card components.
 */
export interface LibraryItemBase {
  id: string;
  name: string;
  isPinned?: boolean;
  isBuiltIn?: boolean;
  /** Locked in Files: the file system refuses to rename or delete it until it is unlocked there. */
  isLocked?: boolean;
  createdAt: number;
  updatedAt: number;
  description?: string;
  tags?: string[];
}

/**
 * Menu item definition for library card overflow menu.
 * Extends MenuItemBase with a required onClick handler.
 */
export interface LibraryCardMenuItem extends MenuItemBase {
  /** Click handler for the menu item */
  onClick: () => void;
  /** Shown, and not to be chosen */
  disabled?: boolean;
  /** Why, for a disabled item */
  title?: string;
}

/**
 * Common props for all library card variants
 */
export interface LibraryCardCommonProps {
  /** Whether the card is selected (for multi-select) */
  isSelected?: boolean;
  /** Whether selection mode is active */
  selectionMode?: boolean;
  /** Callback when selection changes */
  onSelect?: (selected: boolean) => void;
}

/**
 * Props for the full library card base component
 */
export interface LibraryCardBaseProps<T extends LibraryItemBase> extends LibraryCardCommonProps {
  /** The item to display */
  item: T;
  /** Menu items for the overflow menu */
  menuItems: LibraryCardMenuItem[];
  /** Label for the overflow menu (for accessibility) */
  menuLabel?: string;
  /** Render the preview area (e.g., character preview, hex preview) */
  renderPreview: (item: T) => ReactNode;
  /** Render the metadata line below the title (optional) */
  renderMetadataLine?: (item: T) => ReactNode;
  /** Render additional content in the header (e.g., notes button) */
  renderHeaderExtra?: (item: T) => ReactNode;
  /** Render the footer badges (size, origin, etc.) */
  renderFooterBadges: (item: T) => ReactNode;
  /** Callback when edit is clicked (for the Edit button in footer) */
  onEdit?: () => void;
  /** Label of the footer's action button, for tools whose items open rather than edit (default "Edit") */
  actionLabel?: string;
  /** Whether the footer shows the created and modified dates; off where they mean nothing (default true) */
  showDates?: boolean;
  /** Custom class name for the preview container */
  previewClassName?: string;
  /** How many lines the name may take before it is cut: 2 where names are long and differ only at the end (default 1) */
  nameLines?: 1 | 2;
}

/**
 * Props for the compact library card base component
 */
export interface LibraryCardCompactBaseProps<T extends LibraryItemBase> extends LibraryCardCommonProps {
  /** The item to display */
  item: T;
  /** Callback when card is clicked (when not in selection mode) */
  onClick?: () => void;
  /** Callback when delete is clicked */
  onDelete?: () => void;
  /** Callback when pin is toggled */
  onTogglePinned?: () => void;
  /** Whether delete should be disabled (e.g., for built-in items) */
  disableDelete?: boolean;
  /** Render the icon/preview for the left side of the card */
  renderIcon: (item: T) => ReactNode;
  /** Render the metadata line below the title */
  renderMetadataLine: (item: T) => ReactNode;
  /** Render additional info next to title (e.g., link icon) */
  renderTitleExtra?: (item: T) => ReactNode;
}

/**
 * Props for the empty state card
 */
export interface LibraryCardEmptyBaseProps {
  /** Primary action (e.g., Create, New) */
  primaryAction?: {
    label: string;
    icon: ReactNode;
    onClick: () => void;
  };
  /** Secondary action (e.g., Import, Open) */
  secondaryAction?: {
    label: string;
    icon: ReactNode;
    onClick: () => void;
  };
  /** Icon to display in the circle */
  icon: ReactNode;
  /** Title text */
  title: string;
  /** Subtitle text */
  subtitle: string;
}
