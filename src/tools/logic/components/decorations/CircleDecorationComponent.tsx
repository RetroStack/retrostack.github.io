"use client";

/**
 * CircleDecorationComponent
 *
 * Renders a circle decoration with a radius resize handle.
 * Supports partial arcs via startAngle/endAngle properties.
 */

import { memo } from "react";
import type { CircleDecoration, DecorationId, ResizeHandle } from "@/tools/logic/lib/types";
import { getStrokeDasharray, getFillValue } from "@/tools/logic/components/decorations/FillPatternDefs";

export interface CircleDecorationComponentProps {
  decoration: CircleDecoration;
  isSelected: boolean;
  onMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onResizeStart?: (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => void;
}

const HANDLE_SIZE = 8;

/**
 * Convert polar coordinates to cartesian
 */
function polarToCartesian(centerX: number, centerY: number, radius: number, angleInDegrees: number) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

/**
 * Generate SVG arc path for a circle segment
 */
function describeArc(
  x: number,
  y: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  closePath: boolean = false
): string {
  const start = polarToCartesian(x, y, radius, endAngle);
  const end = polarToCartesian(x, y, radius, startAngle);

  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

  if (closePath) {
    // For filled arcs, create a pie slice
    return [
      "M", x, y,
      "L", start.x, start.y,
      "A", radius, radius, 0, largeArcFlag, 0, end.x, end.y,
      "Z",
    ].join(" ");
  } else {
    // For stroke-only arcs
    return [
      "M", start.x, start.y,
      "A", radius, radius, 0, largeArcFlag, 0, end.x, end.y,
    ].join(" ");
  }
}

function CircleDecorationComponentImpl({
  decoration,
  isSelected,
  onMouseDown,
  onClick,
  onResizeStart,
}: CircleDecorationComponentProps) {
  const { id, center, radius, style, startAngle, endAngle, rotation, flipH, flipV } = decoration;

  // Build transform string with flip and rotation
  const buildTransform = () => {
    const transforms: string[] = [];

    // Apply flip transforms (scale around center)
    if (flipH || flipV) {
      const scaleX = flipH ? -1 : 1;
      const scaleY = flipV ? -1 : 1;
      transforms.push(`translate(${center.x}, ${center.y})`);
      transforms.push(`scale(${scaleX}, ${scaleY})`);
      transforms.push(`translate(${-center.x}, ${-center.y})`);
    }

    // Apply rotation
    if (rotation) {
      transforms.push(`rotate(${rotation} ${center.x} ${center.y})`);
    }

    return transforms.length > 0 ? transforms.join(" ") : undefined;
  };

  const groupTransform = buildTransform();

  // Use strokeStyle if set, otherwise fall back to strokeDasharray
  const dasharray = style.strokeStyle
    ? getStrokeDasharray(style.strokeStyle)
    : style.strokeDasharray;

  // Get fill value (solid color or pattern URL)
  const fillValue = getFillValue(style.fillPattern, style.fillColor);

  // Determine if we're rendering a full circle or an arc
  const isArc = startAngle !== undefined && endAngle !== undefined && (endAngle - startAngle) < 360;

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

  // For arcs, generate the path
  const arcPath = isArc ? describeArc(center.x, center.y, radius, startAngle!, endAngle!, false) : null;
  const arcFillPath = isArc ? describeArc(center.x, center.y, radius, startAngle!, endAngle!, true) : null;

  return (
    <g
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      style={{ cursor: isSelected ? "move" : "pointer" }}
      transform={groupTransform}
    >
      {isArc ? (
        <>
          {/* Arc fill (pie slice) */}
          {fillValue && (
            <path
              d={arcFillPath!}
              fill={fillValue}
              opacity={style.opacity}
            />
          )}

          {/* Arc stroke */}
          <path
            d={arcPath!}
            fill="none"
            stroke={style.strokeColor}
            strokeWidth={style.strokeWidth}
            strokeDasharray={dasharray}
            opacity={style.opacity}
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          {/* Circle fill (if any) */}
          {fillValue && (
            <circle
              cx={center.x}
              cy={center.y}
              r={radius}
              fill={fillValue}
              opacity={style.opacity}
            />
          )}

          {/* Circle stroke */}
          <circle
            cx={center.x}
            cy={center.y}
            r={radius}
            fill={fillValue ? "none" : "transparent"}
            stroke={style.strokeColor}
            strokeWidth={style.strokeWidth}
            strokeDasharray={dasharray}
            opacity={style.opacity}
          />
        </>
      )}

      {/* Selection highlight */}
      {isSelected && (
        <circle
          data-export-exclude
          cx={center.x}
          cy={center.y}
          r={radius + 4}
          fill="none"
          stroke="#3b82f6"
          strokeWidth={2}
          strokeDasharray="4,4"
          style={{ pointerEvents: "none" }}
        />
      )}

      {/* Radius resize handle (on the right side of circle) */}
      {isSelected && (
        <rect
          data-export-exclude
          x={center.x + radius - HANDLE_SIZE / 2}
          y={center.y - HANDLE_SIZE / 2}
          width={HANDLE_SIZE}
          height={HANDLE_SIZE}
          fill="#3b82f6"
          stroke="#fff"
          strokeWidth={1}
          rx={2}
          onMouseDown={handleResizeMouseDown("radius")}
          style={{ cursor: "ew-resize" }}
        />
      )}
    </g>
  );
}

export const CircleDecorationComponent = memo(CircleDecorationComponentImpl);
CircleDecorationComponent.displayName = "CircleDecorationComponent";
