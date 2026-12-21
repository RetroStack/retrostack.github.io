"use client";

/**
 * LineDecorationComponent
 *
 * Renders a line decoration with start/end resize handles.
 */

import { memo } from "react";
import type { LineDecoration, DecorationId, ResizeHandle } from "@/tools/logic/lib/types";
import { getStrokeDasharray } from "@/tools/logic/components/decorations/FillPatternDefs";

export interface LineDecorationComponentProps {
  decoration: LineDecoration;
  isSelected: boolean;
  onMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onResizeStart?: (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => void;
}

const HANDLE_SIZE = 8;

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

  // Build transform string with flip and rotation
  const buildTransform = () => {
    const transforms: string[] = [];

    // Apply flip transforms (scale around center)
    if (flipH || flipV) {
      const scaleX = flipH ? -1 : 1;
      const scaleY = flipV ? -1 : 1;
      transforms.push(`translate(${centerX}, ${centerY})`);
      transforms.push(`scale(${scaleX}, ${scaleY})`);
      transforms.push(`translate(${-centerX}, ${-centerY})`);
    }

    // Apply rotation
    if (rotation) {
      transforms.push(`rotate(${rotation} ${centerX} ${centerY})`);
    }

    return transforms.length > 0 ? transforms.join(" ") : undefined;
  };

  const groupTransform = buildTransform();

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

  const handleResizeMouseDown = (handle: ResizeHandle) => (e: React.MouseEvent) => {
    e.stopPropagation();
    onResizeStart?.(id, handle, e);
  };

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

      {/* Resize handles: none on a locked line */}
      {isSelected && !decoration.locked && (
        <g data-export-exclude>
          {/* Start handle */}
          <rect
            x={start.x - HANDLE_SIZE / 2}
            y={start.y - HANDLE_SIZE / 2}
            width={HANDLE_SIZE}
            height={HANDLE_SIZE}
            fill="var(--retro-cyan)"
            stroke="var(--text-primary)"
            strokeWidth={1}
            rx={2}
            onMouseDown={handleResizeMouseDown("start")}
            style={{ cursor: "move" }}
          />

          {/* End handle */}
          <rect
            x={end.x - HANDLE_SIZE / 2}
            y={end.y - HANDLE_SIZE / 2}
            width={HANDLE_SIZE}
            height={HANDLE_SIZE}
            fill="var(--retro-cyan)"
            stroke="var(--text-primary)"
            strokeWidth={1}
            rx={2}
            onMouseDown={handleResizeMouseDown("end")}
            style={{ cursor: "move" }}
          />
        </g>
      )}
    </g>
  );
}

export const LineDecorationComponent = memo(LineDecorationComponentImpl);
LineDecorationComponent.displayName = "LineDecorationComponent";
