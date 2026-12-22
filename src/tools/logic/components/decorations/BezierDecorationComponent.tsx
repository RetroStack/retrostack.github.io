"use client";

/**
 * BezierDecorationComponent
 *
 * Renders a cubic bezier curve decoration with editable control points.
 * Supports both single-segment (legacy) and multi-segment curves.
 */

import { memo, useCallback, useMemo } from "react";
import type { BezierDecoration, DecorationId, ResizeHandle, Point, BezierControlPointPair } from "@/tools/logic/lib/types";
import { getStrokeDasharray } from "@/tools/logic/components/decorations/FillPatternDefs";
import { useSchematicMode, useSchematicDocument } from "@/tools/logic/lib/SchematicContext";
import { sheetToShapePoint } from "@/tools/logic/lib/decoration-geometry";

export interface BezierDecorationComponentProps {
  decoration: BezierDecoration;
  isSelected: boolean;
  onMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onResizeStart?: (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => void;
  /** Where a point of the window is on the sheet, with the canvas's zoom and pan undone. */
  toSheetPoint?: (clientX: number, clientY: number) => Point;
}

/**
 * Normalize bezier decoration data to always work with points/controlPoints arrays
 */
function normalizeToMultiPoint(decoration: BezierDecoration): {
  points: Point[];
  controlPoints: BezierControlPointPair[];
} {
  // If new format exists and has data, use it
  if (decoration.points && decoration.points.length >= 2 && decoration.controlPoints) {
    return {
      points: decoration.points,
      controlPoints: decoration.controlPoints,
    };
  }

  // Fall back to legacy format
  return {
    points: [decoration.start, decoration.end],
    controlPoints: [{ cp1: decoration.controlPoint1, cp2: decoration.controlPoint2 }],
  };
}

/**
 * Build the SVG path string for a multi-segment bezier curve
 */
function buildBezierPath(points: Point[], controlPoints: BezierControlPointPair[]): string {
  if (points.length < 2) return "";

  let path = `M ${points[0].x} ${points[0].y}`;

  for (let i = 0; i < points.length - 1; i++) {
    const cp = controlPoints[i];
    const nextPoint = points[i + 1];
    path += ` C ${cp.cp1.x} ${cp.cp1.y}, ${cp.cp2.x} ${cp.cp2.y}, ${nextPoint.x} ${nextPoint.y}`;
  }

  return path;
}

/**
 * Calculate the center point of the bezier curve (average of all anchor points)
 */
function calculateCenter(points: Point[]): Point {
  const sumX = points.reduce((sum, p) => sum + p.x, 0);
  const sumY = points.reduce((sum, p) => sum + p.y, 0);
  return {
    x: sumX / points.length,
    y: sumY / points.length,
  };
}

function BezierDecorationComponentImpl({
  decoration,
  isSelected,
  onMouseDown,
  onClick,
  onResizeStart,
  toSheetPoint,
}: BezierDecorationComponentProps) {
  const { id, style, rotation, flipH, flipV } = decoration;
  const { bezierEditMode } = useSchematicMode();
  const { addBezierPoint, removeBezierPoint } = useSchematicDocument();

  // Normalize data to work with multi-point format
  const { points, controlPoints } = useMemo(
    () => normalizeToMultiPoint(decoration),
    [decoration]
  );

  // Calculate center for transforms
  const center = useMemo(() => calculateCenter(points), [points]);
  const centerX = center.x;
  const centerY = center.y;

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

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (decoration.locked) return;

      // In add mode, add a point at the click location
      if (isSelected && bezierEditMode === "add") {
        e.stopPropagation();
        // The pointer in the curve's own coordinates: on the sheet first, the
        // canvas's zoom and pan undone, and then with the curve's own flip
        // and rotation undone. It was taken against the outer <svg>, which
        // knows of neither, so the anchor went where the pointer would have
        // been on an unzoomed sheet with the curve unturned.
        if (toSheetPoint) {
          const onSheet = toSheetPoint(e.clientX, e.clientY);
          addBezierPoint(id, sheetToShapePoint(onSheet, { x: centerX, y: centerY }, { rotation, flipH, flipV }));
        }
        return;
      }

      e.stopPropagation();
      onMouseDown?.(id, e);
    },
    [id, decoration.locked, onMouseDown, isSelected, bezierEditMode, addBezierPoint, toSheetPoint, centerX, centerY, rotation, flipH, flipV]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      // In add mode, clicks are handled by mousedown
      if (bezierEditMode === "add") return;
      onClick?.(id, e);
    },
    [id, onClick, bezierEditMode]
  );

  const handleResizeHandleMouseDown = useCallback(
    (handle: ResizeHandle, e: React.MouseEvent) => {
      if (decoration.locked) return;
      e.stopPropagation();

      // Handle remove mode
      if (handle.startsWith("remove-")) {
        const index = parseInt(handle.replace("remove-", ""), 10);
        removeBezierPoint(id, index);
        return;
      }

      onResizeStart?.(id, handle, e);
    },
    [id, decoration.locked, onResizeStart, removeBezierPoint]
  );

  // Build the bezier path
  const pathD = useMemo(
    () => buildBezierPath(points, controlPoints),
    [points, controlPoints]
  );

  // Determine cursor based on edit mode
  const getCursor = () => {
    if (!isSelected) return "pointer";
    if (bezierEditMode === "add") return "crosshair";
    if (bezierEditMode === "remove") return "pointer";
    return "move";
  };

  return (
    <g
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      style={{ cursor: getCursor() }}
      transform={groupTransform}
    >
      {/* Invisible wider path for easier clicking */}
      <path
        d={pathD}
        fill="none"
        stroke="transparent"
        strokeWidth={Math.max(style.strokeWidth + 10, 15)}
        style={{ pointerEvents: "stroke" }}
      />

      {/* Selection highlight */}
      {isSelected && (
        <path
          data-export-exclude
          d={pathD}
          fill="none"
          stroke="var(--retro-cyan)"
          strokeWidth={style.strokeWidth + 2}
          strokeDasharray={dasharray}
          opacity={0.5}
          strokeLinecap="round"
          style={{ pointerEvents: "none" }}
        />
      )}

      {/* Actual bezier curve */}
      <path
        d={pathD}
        fill="none"
        stroke={style.strokeColor}
        strokeWidth={style.strokeWidth}
        strokeDasharray={dasharray}
        opacity={style.opacity}
        strokeLinecap="round"
      />

      {/* Control point lines (visible when selected in normal mode) */}
      {isSelected && bezierEditMode === "normal" && (
        <g data-export-exclude>
          {/* For each segment, show control point lines */}
          {points.map((point, i) => {
            if (i >= controlPoints.length) return null;
            const cp = controlPoints[i];
            const nextPoint = points[i + 1];
            if (!nextPoint) return null;

            return (
              <g key={`cp-lines-${i}`}>
                {/* Line from current point to cp1 */}
                <line
                  x1={point.x}
                  y1={point.y}
                  x2={cp.cp1.x}
                  y2={cp.cp1.y}
                  stroke="var(--text-secondary)"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                  style={{ pointerEvents: "none" }}
                />
                {/* Line from next point to cp2 */}
                <line
                  x1={nextPoint.x}
                  y1={nextPoint.y}
                  x2={cp.cp2.x}
                  y2={cp.cp2.y}
                  stroke="var(--text-secondary)"
                  strokeWidth={1}
                  strokeDasharray="4,4"
                  style={{ pointerEvents: "none" }}
                />
              </g>
            );
          })}
        </g>
      )}

      {/* Resize handles (visible when selected and not locked, in normal mode) */}
      {isSelected && !decoration.locked && bezierEditMode === "normal" && (
        <g data-export-exclude>
          {/* Anchor point handles */}
          {points.map((point, i) => {
            // Use special handle names for start/end, indexed names for middle points
            const handle: ResizeHandle =
              i === 0 ? "start" : i === points.length - 1 ? "end" : (`point-${i}` as ResizeHandle);

            return (
              <circle
                key={`anchor-${i}`}
                cx={point.x}
                cy={point.y}
                r={5}
                fill="var(--retro-cyan)"
                stroke="var(--text-primary)"
                strokeWidth={1.5}
                style={{ cursor: "pointer" }}
                onMouseDown={(e) => handleResizeHandleMouseDown(handle, e)}
              />
            );
          })}

          {/* Control point handles */}
          {controlPoints.map((cp, i) => (
            <g key={`cp-handles-${i}`}>
              {/* Control point 1 handle */}
              <circle
                cx={cp.cp1.x}
                cy={cp.cp1.y}
                r={5}
                fill="var(--status-warn)"
                stroke="var(--text-primary)"
                strokeWidth={1.5}
                style={{ cursor: "pointer" }}
                onMouseDown={(e) =>
                  handleResizeHandleMouseDown(
                    i === 0 ? "cp1" : (`cp1-${i}` as ResizeHandle),
                    e
                  )
                }
              />
              {/* Control point 2 handle */}
              <circle
                cx={cp.cp2.x}
                cy={cp.cp2.y}
                r={5}
                fill="var(--status-warn)"
                stroke="var(--text-primary)"
                strokeWidth={1.5}
                style={{ cursor: "pointer" }}
                onMouseDown={(e) =>
                  handleResizeHandleMouseDown(
                    i === 0 ? "cp2" : (`cp2-${i}` as ResizeHandle),
                    e
                  )
                }
              />
            </g>
          ))}
        </g>
      )}

      {/* Show clickable anchor points in remove mode */}
      {isSelected && !decoration.locked && bezierEditMode === "remove" && points.length >= 3 && (
        <g data-export-exclude>
          {/* Only middle points can be removed (not start or end) */}
          {points.map((point, i) => {
            // Skip first and last points
            if (i === 0 || i === points.length - 1) return null;

            return (
              <circle
                key={`remove-${i}`}
                cx={point.x}
                cy={point.y}
                r={7}
                fill="var(--status-error)"
                stroke="var(--text-primary)"
                strokeWidth={2}
                style={{ cursor: "pointer" }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  handleResizeHandleMouseDown(`remove-${i}` as ResizeHandle, e);
                }}
              />
            );
          })}
        </g>
      )}

      {/* Show anchor point indicators in add mode */}
      {isSelected && !decoration.locked && bezierEditMode === "add" && (
        <g data-export-exclude>
          {points.map((point, i) => {
            const isEndpoint = i === 0 || i === points.length - 1;
            return (
              <circle
                key={`add-indicator-${i}`}
                cx={point.x}
                cy={point.y}
                r={isEndpoint ? 5 : 6}
                fill={isEndpoint ? "var(--text-muted)" : "var(--retro-cyan)"}
                stroke="var(--text-primary)"
                strokeWidth={1.5}
                opacity={isEndpoint ? 0.6 : 1}
                style={{ pointerEvents: "none" }}
              />
            );
          })}
        </g>
      )}
    </g>
  );
}

export const BezierDecorationComponent = memo(BezierDecorationComponentImpl);
BezierDecorationComponent.displayName = "BezierDecorationComponent";
