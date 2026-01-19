/**
 * Toolbar Separator Component
 *
 * An orientation-aware separator for dividing toolbar sections.
 * Renders as a horizontal line in vertical toolbars and
 * vertical line in horizontal toolbars.
 *
 * @module core/editor/components/ToolbarSeparator
 */
"use client";

import type { ToolbarOrientation } from "@/core/editor/lib/toolbarTypes";

export interface ToolbarSeparatorProps {
  /** Toolbar orientation (separator renders perpendicular) */
  orientation?: ToolbarOrientation;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Section divider component for toolbars
 */
export function ToolbarSeparator({
  orientation = "vertical",
  className = "",
}: ToolbarSeparatorProps) {
  // In vertical toolbar: horizontal line (w-full h-px)
  // In horizontal toolbar: vertical line (h-8 w-px)
  const separatorClasses =
    orientation === "vertical"
      ? "w-full h-px bg-retro-grid/30 my-1"
      : "h-8 w-px bg-retro-grid/30 mx-2";

  return <div className={`${separatorClasses} ${className}`} role="separator" />;
}

/**
 * Section label component for toolbars
 */
export function ToolbarLabel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`text-[10px] text-gray-500 uppercase tracking-wider text-center mb-1 ${className}`}>
      {children}
    </div>
  );
}
