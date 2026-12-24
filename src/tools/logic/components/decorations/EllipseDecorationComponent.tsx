"use client";

/**
 * EllipseDecorationComponent
 *
 * Renders an ellipse decoration with radiusX and radiusY resize handles, and
 * supports partial arcs via startAngle/endAngle. The rendering itself is
 * `RadialDecoration`, which the circle decoration shares: a circle is an
 * ellipse with equal radii and a single radius handle, and it used to carry a
 * 222-line copy of this file to say so.
 */

import { memo } from "react";
import type { DecorationId, EllipseDecoration, ResizeHandle } from "@/tools/logic/lib/types";
import { getStrokeDasharray, getFillValue } from "@/tools/logic/components/decorations/FillPatternDefs";
import { decorationTransform } from "@/tools/logic/components/decorations/decorationTransform";
import { DecorationResizeHandles } from "@/tools/logic/components/decorations/DecorationResizeHandles";

export interface EllipseDecorationComponentProps {
  decoration: EllipseDecoration;
  isSelected: boolean;
  onMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onResizeStart?: (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => void;
}

/** A resize handle drawn on a selected radial decoration */
export interface RadialHandle {
  handle: ResizeHandle;
  /** Handle centre, in schematic coordinates */
  x: number;
  y: number;
  cursor: "ew-resize" | "ns-resize";
}

export interface RadialDecorationProps
  extends Pick<EllipseDecoration, "id" | "center" | "style" | "startAngle" | "endAngle" | "rotation" | "flipH" | "flipV" | "locked"> {
  radiusX: number;
  radiusY: number;
  isSelected: boolean;
  /** Handles shown while selected; the ellipse offers two, the circle one. */
  handles: readonly RadialHandle[];
  onMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onResizeStart?: (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => void;
}

/**
 * Convert polar coordinates to cartesian for an ellipse
 */
function ellipsePolarToCartesian(
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  angleInDegrees: number
) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radiusX * Math.cos(angleInRadians),
    y: centerY + radiusY * Math.sin(angleInRadians),
  };
}

/**
 * Generate SVG arc path for an ellipse segment
 */
function describeEllipseArc(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startAngle: number,
  endAngle: number,
  closePath: boolean = false
): string {
  const start = ellipsePolarToCartesian(cx, cy, rx, ry, endAngle);
  const end = ellipsePolarToCartesian(cx, cy, rx, ry, startAngle);

  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

  if (closePath) {
    // For filled arcs, create a pie slice
    return [
      "M", cx, cy,
      "L", start.x, start.y,
      "A", rx, ry, 0, largeArcFlag, 0, end.x, end.y,
      "Z",
    ].join(" ");
  } else {
    // For stroke-only arcs
    return [
      "M", start.x, start.y,
      "A", rx, ry, 0, largeArcFlag, 0, end.x, end.y,
    ].join(" ");
  }
}

/**
 * The shared rendering of ellipse and circle decorations
 */
export function RadialDecoration({
  id,
  center,
  radiusX,
  radiusY,
  style,
  startAngle,
  endAngle,
  rotation,
  flipH,
  flipV,
  locked,
  isSelected,
  handles,
  onMouseDown,
  onClick,
  onResizeStart,
}: RadialDecorationProps) {
  const groupTransform = decorationTransform(center, rotation, flipH, flipV);

  // Use strokeStyle if set, otherwise fall back to strokeDasharray
  const dasharray = style.strokeStyle
    ? getStrokeDasharray(style.strokeStyle)
    : style.strokeDasharray;

  // Get fill value (solid color or pattern URL)
  const fillValue = getFillValue(style.fillPattern, style.fillColor);

  // Determine if we're rendering a full ellipse or an arc
  const isArc = startAngle !== undefined && endAngle !== undefined && (endAngle - startAngle) < 360;

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onMouseDown?.(id, e);
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.(id, e);
  };

  // For arcs, generate the path
  const arcPath = isArc ? describeEllipseArc(center.x, center.y, radiusX, radiusY, startAngle!, endAngle!, false) : null;
  const arcFillPath = isArc ? describeEllipseArc(center.x, center.y, radiusX, radiusY, startAngle!, endAngle!, true) : null;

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
          {/* Fill (if any) */}
          {fillValue && (
            <ellipse
              cx={center.x}
              cy={center.y}
              rx={radiusX}
              ry={radiusY}
              fill={fillValue}
              opacity={style.opacity}
            />
          )}

          {/* Stroke */}
          <ellipse
            cx={center.x}
            cy={center.y}
            rx={radiusX}
            ry={radiusY}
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
        <ellipse
          data-export-exclude
          cx={center.x}
          cy={center.y}
          rx={radiusX + 4}
          ry={radiusY + 4}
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
        locked={locked}
        onResizeStart={(handle, e) => onResizeStart?.(id, handle, e)}
      />
    </g>
  );
}

function EllipseDecorationComponentImpl({
  decoration,
  isSelected,
  onMouseDown,
  onClick,
  onResizeStart,
}: EllipseDecorationComponentProps) {
  const { id, center, radiusX, radiusY, style, startAngle, endAngle, rotation, flipH, flipV, locked } = decoration;
  return (
    <RadialDecoration
      id={id}
      center={center}
      radiusX={radiusX}
      radiusY={radiusY}
      style={style}
      startAngle={startAngle}
      endAngle={endAngle}
      rotation={rotation}
      flipH={flipH}
      flipV={flipV}
      locked={locked}
      isSelected={isSelected}
      handles={[
        { handle: "radiusX", x: center.x + radiusX, y: center.y, cursor: "ew-resize" },
        { handle: "radiusY", x: center.x, y: center.y + radiusY, cursor: "ns-resize" },
      ]}
      onMouseDown={onMouseDown}
      onClick={onClick}
      onResizeStart={onResizeStart}
    />
  );
}

export const EllipseDecorationComponent = memo(EllipseDecorationComponentImpl);
EllipseDecorationComponent.displayName = "EllipseDecorationComponent";
