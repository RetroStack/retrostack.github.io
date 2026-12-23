/**
 * Toolbar Button Component
 *
 * A reusable button component for editor toolbars with:
 * - Tooltip support (including preview content)
 * - Keyboard shortcut display
 * - Active/selected state with color variants
 * - Disabled state
 *
 * @module core/editor/components/ToolbarButton
 */
"use client";

import type { ReactNode } from "react";
import { Tooltip } from "@/core/components/Tooltip";
import type { ToolbarActiveColor } from "@/core/editor/lib/toolbarTypes";

export interface ToolbarButtonProps {
  /** Click handler */
  onClick: () => void;
  /** Whether the button is disabled */
  disabled?: boolean;
  /** Tooltip text */
  tooltip: string;
  /** Keyboard shortcut hint */
  shortcut?: string;
  /** Optional preview content for tooltip (replaces simple tooltip) */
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
  /** ARIA label for accessibility */
  ariaLabel?: string;
}

/**
 * Get CSS classes for active state based on color variant
 */
function getActiveClasses(color: ToolbarActiveColor): string {
  switch (color) {
    case "amber":
      return "bg-retro-amber/20 text-retro-amber-text border border-retro-amber/50 shadow-sm shadow-retro-amber/20";
    case "pink":
      return "bg-retro-pink/20 text-retro-pink border border-retro-pink/50 shadow-sm shadow-retro-pink/20";
    case "cyan":
    default:
      return "bg-retro-cyan/20 text-retro-cyan border border-retro-cyan/50 shadow-sm shadow-retro-cyan/20";
  }
}

/**
 * Toolbar button with tooltip support
 */
export function ToolbarButton({
  onClick,
  disabled = false,
  tooltip,
  shortcut,
  previewContent,
  children,
  className = "",
  active,
  activeColor = "amber",
  tooltipPosition = "left",
  ariaLabel,
}: ToolbarButtonProps) {
  // Use preview content if available, otherwise simple tooltip
  const tooltipContent = previewContent || tooltip;

  const baseClasses = "p-2.5 rounded transition-colors touch-target";
  const disabledClasses = "text-gray-600 cursor-not-allowed";
  const defaultClasses = "text-gray-400 hover:text-retro-cyan hover:bg-retro-purple/30 border border-transparent";
  const activeClasses = getActiveClasses(activeColor);

  const buttonClasses = `
    ${baseClasses}
    ${disabled ? disabledClasses : active ? activeClasses : defaultClasses}
    ${className}
  `;

  return (
    <Tooltip
      content={tooltipContent}
      shortcut={previewContent ? undefined : shortcut}
      position={tooltipPosition}
    >
      <button
        onClick={onClick}
        disabled={disabled}
        className={buttonClasses}
        // Only a button whose caller tracks an active state is a toggle;
        // one-shot actions must not be announced as "not pressed".
        aria-pressed={active === undefined ? undefined : active}
        aria-label={ariaLabel || tooltip}
      >
        {children}
      </button>
    </Tooltip>
  );
}
