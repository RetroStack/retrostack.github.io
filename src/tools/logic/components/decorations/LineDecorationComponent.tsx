"use client";

/**
 * LineDecorationComponent
 *
 * Renders a line decoration with start/end resize handles.
 */

import { memo } from "react";
import type { LineDecoration, DecorationId, ResizeHandle } from "@/tools/logic/lib/types";
import { getStrokeDasharray } from "@/tools/logic/components/decorations/FillPatternDefs";
import { decorationTransform } from "@/tools/logic/components/decorations/decorationTransform";
import { DecorationResizeHandles, type DecorationHandle } from "@/tools/logic/components/decorations/DecorationResizeHandles";

export interface LineDecorationComponentProps {
  decoration: LineDecoration;
  isSelected: boolean;
  onMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onResizeStart?: (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => void;
}

function LineDecorationComponentImpl({
  decoration,
  isSelected,
  onMouseDown,
  onClick,
  onResizeStart,
}: LineDecorationComponentProps) {
  const { id, start, end, style, rotation, flipH, flipV } = decoration;

  // Calculate center for transforms (midpoint of line)
  const centerX = (start.x + end.x) / 2;
  const centerY = (start.y + end.y) / 2;

  const groupTransform = decorationTransform({ x: centerX, y: centerY }, rotation, flipH, flipV);

  // Use strokeStyle if set, otherwise fall back to strokeDasharray
  const dasharray = style.strokeStyle
    ? getStrokeDasharray(style.strokeStyle)
    : style.strokeDasharray;

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onMouseDown?.(id, e);
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.(id, e);
  };

  // A line is resized by either end
  const handles: DecorationHandle[] = [
    { handle: "start", x: start.x, y: start.y, cursor: "move" },
    { handle: "end", x: end.x, y: end.y, cursor: "move" },
  ];

  return (
    <g
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      style={{ cursor: isSelected ? "move" : "pointer" }}
      transform={groupTransform}
    >
      {/* Wider hit area for easier selection */}
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke="transparent"
        strokeWidth={Math.max(style.strokeWidth + 8, 12)}
        strokeLinecap="round"
      />

      {/* Actual line */}
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke={style.strokeColor}
        strokeWidth={style.strokeWidth}
        strokeDasharray={dasharray}
        opacity={style.opacity}
        strokeLinecap="round"
      />

      {/* Selection highlight */}
      {isSelected && (
        <line
          data-export-exclude
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
          stroke="var(--retro-cyan)"
          strokeWidth={style.strokeWidth + 2}
          strokeDasharray={dasharray}
          opacity={0.5}
          strokeLinecap="round"
          style={{ pointerEvents: "none" }}
        />
      )}

      <DecorationResizeHandles
        handles={handles}
        isSelected={isSelected}
        locked={decoration.locked}
        onResizeStart={(handle, e) => onResizeStart?.(id, handle, e)}
      />
    </g>
  );
}

export const LineDecorationComponent = memo(LineDecorationComponentImpl);
LineDecorationComponent.displayName = "LineDecorationComponent";
