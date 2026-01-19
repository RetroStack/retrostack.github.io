/**
 * Editor Status Bar Component
 *
 * A flexible status bar for editor interfaces with three slots:
 * - Left slot (fixed width)
 * - Center slot (flexible, centered)
 * - Right slot (fixed width)
 *
 * Each editor can provide its own content for these slots.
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
  className = "",
}: EditorStatusBarProps) {
  return (
    <div
      data-testid="editor-status-bar"
      className={`flex-shrink-0 flex items-center px-4 py-1.5 bg-retro-navy/50 border-t border-retro-grid/50 ${className}`}
    >
      {/* Left slot with fixed width for balance */}
      <div className="w-24 flex-shrink-0">
        {leftSlot}
      </div>

      {/* Center slot - flexible width, centered content */}
      <div className="flex-1 flex justify-center">
        {centerSlot}
      </div>

      {/* Right slot with fixed width */}
      <div className="w-24 flex-shrink-0 flex justify-end">
        {rightSlot}
      </div>
    </div>
  );
}
