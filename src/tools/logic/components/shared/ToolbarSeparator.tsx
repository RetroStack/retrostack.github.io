"use client";

/**
 * ToolbarSeparator Component
 *
 * Horizontal or vertical separator line for toolbars.
 */

export type SeparatorOrientation = "horizontal" | "vertical";

export interface ToolbarSeparatorProps {
  orientation?: SeparatorOrientation;
}

/**
 * Toolbar separator line
 */
export function ToolbarSeparator({ orientation = "horizontal" }: ToolbarSeparatorProps) {
  const isHorizontal = orientation === "horizontal";

  return (
    <div
      style={{
        width: isHorizontal ? "100%" : 1,
        height: isHorizontal ? 1 : "100%",
        backgroundColor: "var(--border-default)",
        margin: isHorizontal ? "4px 0" : "0 4px",
        flexShrink: 0,
      }}
    />
  );
}

ToolbarSeparator.displayName = "ToolbarSeparator";
