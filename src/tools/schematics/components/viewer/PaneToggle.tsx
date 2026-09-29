"use client";

import type { ReactNode } from "react";
import { Tooltip } from "@/core/components/Tooltip";

interface PaneToggleProps {
  /** The toggle's name, the same whether it is on or off. */
  label: string;
  /** What the toggle does, shown on hover and on keyboard focus. */
  tooltip: string;
  pressed: boolean;
  disabled?: boolean;
  onToggle: () => void;
  /** A 16 px icon. */
  children: ReactNode;
}

/**
 * An icon button in a pane's title bar that stays pressed while its option is on, and takes the
 * accent colour while it is. 28 px with a mouse, 44 px on a touch screen.
 */
export function PaneToggle({ label, tooltip, pressed, disabled = false, onToggle, children }: PaneToggleProps) {
  return (
    <Tooltip content={tooltip} position="bottom">
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={onToggle}
        className="touch-target-auto flex size-7 items-center justify-center rounded border border-transparent text-text-muted enabled:hover:bg-retro-grid/30 enabled:hover:text-text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text-primary aria-pressed:border-retro-cyan aria-pressed:bg-retro-cyan/15 aria-pressed:text-retro-cyan disabled:cursor-not-allowed disabled:opacity-40"
      >
        {children}
      </button>
    </Tooltip>
  );
}
