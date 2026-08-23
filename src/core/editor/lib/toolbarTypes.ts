/**
 * Toolbar Type Definitions
 *
 * Prop types for the shared editor toolbar primitives - ToolbarButton and
 * ToolbarSeparator, used by the character editor's drawing and transform
 * toolbars.
 *
 * @module core/editor/lib/toolbarTypes
 */

import type { ReactNode } from "react";

/**
 * Active color variants for toolbar buttons
 */
export type ToolbarActiveColor = "cyan" | "amber" | "pink";

/**
 * Layout direction for a toolbar and its separators
 */
export type ToolbarOrientation = "vertical" | "horizontal";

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
