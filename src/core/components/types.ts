/**
 * Shared UI Component Types
 *
 * Common interfaces and types for UI components.
 * Provides base types that can be extended by specific components.
 *
 * @module components/ui/types
 */

import type { ReactNode } from "react";

/**
 * Base interface for menu items
 *
 * Provides common fields for dropdown menus, context menus, and overflow menus.
 * Extended by component-specific menu item interfaces.
 */
export interface MenuItemBase {
  /** Unique identifier for the menu item */
  id: string;
  /** Display label for the menu item */
  label: string;
  /** Visual variant affecting styling */
  variant?: "default" | "danger";
}

/**
 * Extended menu item with action support
 *
 * Adds onClick handler and optional icon, href, and disabled state.
 * Used by OverflowMenu and other action-based menus.
 */
export interface MenuItemWithAction extends MenuItemBase {
  /** Icon to display next to the label */
  icon?: ReactNode;
  /** Click handler (optional if href is provided) */
  onClick?: () => void;
  /** Link URL (for navigation menu items) */
  href?: string;
  /** Whether the menu item is disabled */
  disabled?: boolean;
  /** A tooltip: for a disabled item, why it is */
  title?: string;
}
