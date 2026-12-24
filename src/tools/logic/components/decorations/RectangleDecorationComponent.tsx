"use client";

/**
 * RectangleDecorationComponent
 *
 * Renders a rectangle decoration with 8 resize handles.
 */

import { memo } from "react";
import type { RectangleDecoration, DecorationId, ResizeHandle } from "@/tools/logic/lib/types";
import { getStrokeDasharray, getFillValue } from "@/tools/logic/components/decorations/FillPatternDefs";
import { decorationTransform } from "@/tools/logic/components/decorations/decorationTransform";
import { DecorationResizeHandles } from "@/tools/logic/components/decorations/DecorationResizeHandles";

export interface RectangleDecorationComponentProps {
  decoration: RectangleDecoration;
  isSelected: boolean;
  onMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onResizeStart?: (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => void;
}

function RectangleDecorationComponentImpl({
  decoration,
  isSelected,
  onMouseDown,
  onClick,
  onResizeStart,
}: RectangleDecorationComponentProps) {
  const { id, position, width, height, style, cornerRadius, rotation, flipH, flipV } = decoration;

  // Calculate center for transforms
  const centerX = position.x + width / 2;
  const centerY = position.y + height / 2;

  const groupTransform = decorationTransform({ x: centerX, y: centerY }, rotation, flipH, flipV);

  // Use strokeStyle if set, otherwise fall back to strokeDasharray
  const dasharray = style.strokeStyle
    ? getStrokeDasharray(style.strokeStyle)
    : style.strokeDasharray;

  // Get fill value (solid color or pattern URL)
  const fillValue = getFillValue(style.fillPattern, style.fillColor);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onMouseDown?.(id, e);
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.(id, e);
  };

  // Calculate handle positions
  const handles: Array<{ handle: ResizeHandle; x: number; y: number; cursor: string }> = [
    { handle: "nw", x: position.x, y: position.y, cursor: "nwse-resize" },
    { handle: "n", x: position.x + width / 2, y: position.y, cursor: "ns-resize" },
    { handle: "ne", x: position.x + width, y: position.y, cursor: "nesw-resize" },
    { handle: "e", x: position.x + width, y: position.y + height / 2, cursor: "ew-resize" },
    { handle: "se", x: position.x + width, y: position.y + height, cursor: "nwse-resize" },
    { handle: "s", x: position.x + width / 2, y: position.y + height, cursor: "ns-resize" },
    { handle: "sw", x: position.x, y: position.y + height, cursor: "nesw-resize" },
    { handle: "w", x: position.x, y: position.y + height / 2, cursor: "ew-resize" },
  ];

  return (
    <g
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      style={{ cursor: isSelected ? "move" : "pointer" }}
      transform={groupTransform}
    >
      {/* Rectangle fill (if any) */}
      {fillValue && (
        <rect
          x={position.x}
          y={position.y}
          width={width}
          height={height}
          rx={cornerRadius ?? 0}
          fill={fillValue}
          opacity={style.opacity}
        />
      )}

      {/* Rectangle stroke */}
      <rect
        x={position.x}
        y={position.y}
        width={width}
        height={height}
        rx={cornerRadius ?? 0}
        fill={fillValue ? "none" : "transparent"}
        stroke={style.strokeColor}
        strokeWidth={style.strokeWidth}
        strokeDasharray={dasharray}
        opacity={style.opacity}
      />

      {/* Selection highlight */}
      {isSelected && (
        <rect
          data-export-exclude
          x={position.x - 2}
          y={position.y - 2}
          width={width + 4}
          height={height + 4}
          rx={(cornerRadius ?? 0) + 2}
          fill="none"
          stroke="var(--retro-cyan)"
          strokeWidth={2}
          strokeDasharray="4,4"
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

export const RectangleDecorationComponent = memo(RectangleDecorationComponentImpl);
RectangleDecorationComponent.displayName = "RectangleDecorationComponent";
