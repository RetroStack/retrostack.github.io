/**
 * Editor Status Bar Component
 *
 * A status bar with left, centre and right slots, in one of two layouts.
 *
 * "balanced" (the default) gives the outer slots a fixed 6rem and lets the
 * centre take the rest, so a centred readout stays optically centred regardless
 * of what sits either side. That is what the character editor needs - one
 * centred shortcut hint and a small pixel readout on the right.
 *
 * "spread" drops the fixed widths and pushes the outer slots to the edges. The
 * binary editor's status bar carries seven items across two clusters - offset,
 * selection range, undo/redo counts on one side, insert mode, modified state,
 * file size and a shortcut hint on the other - and none of that fits in 6rem.
 *
 * @module core/editor/sections/EditorStatusBar
 */
"use client";

import type { ReactNode } from "react";

export interface EditorStatusBarProps {
  /** Content for the left side of the status bar */
  leftSlot?: ReactNode;
  /** Content for the center of the status bar */
  centerSlot?: ReactNode;
  /** Content for the right side of the status bar */
  rightSlot?: ReactNode;
  /**
   * How the three slots share the width.
   *
   * - "balanced": outer slots fixed at 6rem, centre flexible (default)
   * - "spread": outer slots sized by content and pushed to the edges
   */
  layout?: "balanced" | "spread";
  /** Additional CSS classes */
  className?: string;
}

/**
 * Status bar for editor interfaces
 * Provides three flexible slots for custom content
 */
export function EditorStatusBar({
  leftSlot,
  centerSlot,
  rightSlot,
  layout = "balanced",
  className = "",
}: EditorStatusBarProps) {
  const balanced = layout === "balanced";

  return (
    <div
      data-testid="editor-status-bar"
      className={`flex-shrink-0 flex items-center px-4 py-1.5 bg-retro-navy/50 border-t border-retro-grid/50 ${className}`}
    >
      <div className={balanced ? "w-24 flex-shrink-0" : "flex items-center min-w-0"}>{leftSlot}</div>

      <div className={balanced ? "flex-1 flex justify-center" : "flex-1 flex justify-center min-w-0"}>{centerSlot}</div>

      <div className={balanced ? "w-24 flex-shrink-0 flex justify-end" : "flex items-center justify-end min-w-0"}>
        {rightSlot}
      </div>
    </div>
  );
}
