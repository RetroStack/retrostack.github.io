/**
 * Toolbar Type Definitions
 *
 * Configuration types for the shared editor toolbar system.
 * Supports both vertical and horizontal layouts with sections,
 * tooltips, shortcuts, active states, and preview content.
 *
 * @module core/editor/lib/toolbarTypes
 */

import type { ReactNode } from "react";

/**
 * Active color variants for toolbar buttons
 */
export type ToolbarActiveColor = "cyan" | "amber" | "pink";

/**
 * Configuration for a single toolbar item (button)
 */
export interface ToolbarItemConfig {
  /** Unique identifier */
  id: string;
  /** Display label for the button (used in tooltips) */
  label: string;
  /** Tooltip text */
  tooltip: string;
  /** Keyboard shortcut hint */
  shortcut?: string;
  /** Icon component */
  icon: ReactNode;
  /** Click handler */
  onClick: () => void;
  /** Whether the button is disabled */
  disabled?: boolean;
  /** Whether the button is in active/selected state */
  active?: boolean;
  /** Color variant when active */
  activeColor?: ToolbarActiveColor;
  /** Optional preview content for tooltip (e.g., before/after transform preview) */
  previewContent?: ReactNode;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Configuration for a toolbar section (group of items)
 */
export interface ToolbarSectionConfig {
  /** Unique identifier */
  id: string;
  /** Section title (displayed as header) */
  title?: string;
  /** Whether the section can be collapsed */
  collapsible?: boolean;
  /** Whether the section is expanded by default */
  defaultExpanded?: boolean;
  /** Items in this section */
  items: ToolbarItemConfig[];
  /** Custom render function for the section content (for special layouts like cross-shaped) */
  customContent?: ReactNode;
}

/**
 * Toolbar orientation options
 */
export type ToolbarOrientation = "vertical" | "horizontal";

/**
 * Full toolbar configuration
 */
export interface ToolbarConfig {
  /** Sections in the toolbar */
  sections: ToolbarSectionConfig[];
  /** Toolbar orientation */
  orientation?: ToolbarOrientation;
  /** Whether to show section titles */
  showSectionTitles?: boolean;
  /** Whether the toolbar is disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** ARIA label for the toolbar */
  ariaLabel?: string;
}

/**
 * Props for the ToolbarButton component
 */
export interface ToolbarButtonProps {
  /** Click handler */
  onClick: () => void;
  /** Whether the button is disabled */
  disabled?: boolean;
  /** Tooltip text */
  tooltip: string;
  /** Keyboard shortcut hint */
  shortcut?: string;
  /** Optional preview content for tooltip */
  previewContent?: ReactNode;
  /** Button content (icon) */
  children: ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** Whether the button is in active/selected state */
  active?: boolean;
  /** Color variant when active */
  activeColor?: ToolbarActiveColor;
  /** Tooltip position relative to button */
  tooltipPosition?: "top" | "right" | "bottom" | "left";
}

/**
 * Props for the ToolbarSeparator component
 */
export interface ToolbarSeparatorProps {
  /** Separator orientation (perpendicular to toolbar orientation) */
  orientation?: ToolbarOrientation;
  /** Additional CSS classes */
  className?: string;
}
