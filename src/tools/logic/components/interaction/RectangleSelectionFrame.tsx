"use client";

/**
 * RectangleSelectionFrame Component
 *
 * Visual frame for rectangle selection with different styles for left/right drag modes.
 */

import { memo } from "react";
import type { Point } from "@/tools/logic/lib/types";

export interface RectangleSelectionFrameProps {
  startPoint: Point;
  currentPoint: Point;
  mode: "left" | "right" | null;
}

function RectangleSelectionFrameComponent({
  startPoint,
  currentPoint,
  mode,
}: RectangleSelectionFrameProps) {
  const x = Math.min(startPoint.x, currentPoint.x);
  const y = Math.min(startPoint.y, currentPoint.y);
  const width = Math.abs(currentPoint.x - startPoint.x);
  const height = Math.abs(currentPoint.y - startPoint.y);

  // Left drag (fully contained): solid blue border
  // Right drag (partial overlap): dashed green border
  const isLeftMode = mode === "left";
  const strokeColor = isLeftMode ? "var(--retro-cyan)" : "var(--status-ok)";
  const fillColor = isLeftMode ? "rgba(59, 130, 246, 0.1)" : "rgba(34, 197, 94, 0.1)";
  const strokeDasharray = isLeftMode ? "none" : "6 3";

  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={height}
      fill={fillColor}
      stroke={strokeColor}
      strokeWidth={1.5}
      strokeDasharray={strokeDasharray}
      style={{ pointerEvents: "none" }}
    />
  );
}

export const RectangleSelectionFrame = memo(RectangleSelectionFrameComponent);
RectangleSelectionFrame.displayName = "RectangleSelectionFrame";
