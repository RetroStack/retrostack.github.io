/**
 * Shared Library Component Types
 *
 * Common interfaces and types for library card components.
 * Used to create generic base components that work across different tools.
 *
 * @module components/ui/library/types
 */

import type { ReactNode } from "react";
import type { MenuItemBase } from "@/core/components/types";

/**
 * Base interface for library items (documents, character sets, etc.)
 * These are the minimum fields required for the library card components.
 */
export interface LibraryItemBase {
  id: string;
  name: string;
  isPinned?: boolean;
  isBuiltIn?: boolean;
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
  /** Custom class name for the preview container */
  previewClassName?: string;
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
