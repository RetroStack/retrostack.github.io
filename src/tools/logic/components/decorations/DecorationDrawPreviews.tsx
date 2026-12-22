"use client";

/**
 * Draw previews - what the user sees between mouse-down and mouse-up while
 * drawing a decoration. One component per decoration type, registered in
 * decoration-index.ts and dispatched by DecorationDrawPreview.
 */

import type { DecorationStyle, Point } from "@/tools/logic/lib/types";
import { DECORATION_GEOMETRY } from "@/tools/logic/lib/decoration-geometry";

export interface DecorationPreviewProps {
  startPoint: Point;
  currentPoint: Point;
  style: DecorationStyle;
}

const previewStroke = (style: DecorationStyle) => ({
  fill: "none",
  stroke: style.strokeColor,
  strokeWidth: style.strokeWidth,
  strokeDasharray: "4,4",
  opacity: 0.7,
  style: { pointerEvents: "none" as const },
});

function extent(start: Point, current: Point) {
  return {
    minX: Math.min(start.x, current.x),
    minY: Math.min(start.y, current.y),
    width: Math.abs(current.x - start.x),
    height: Math.abs(current.y - start.y),
  };
}

export function LineDrawPreview({ startPoint, currentPoint, style }: DecorationPreviewProps) {
  return <line x1={startPoint.x} y1={startPoint.y} x2={currentPoint.x} y2={currentPoint.y} strokeLinecap="round" {...previewStroke(style)} />;
}

export function RectangleDrawPreview({ startPoint, currentPoint, style }: DecorationPreviewProps) {
  const { minX, minY, width, height } = extent(startPoint, currentPoint);
  return <rect x={minX} y={minY} width={width} height={height} {...previewStroke(style)} />;
}

export function CircleDrawPreview({ startPoint, currentPoint, style }: DecorationPreviewProps) {
  // Has to match `DECORATION_GEOMETRY.circle.createFromDraw`, or the shape jumps
  // when the mouse comes up.
  const { width, height } = extent(startPoint, currentPoint);
  const radius = Math.sqrt(width * width + height * height);
  return <circle cx={startPoint.x} cy={startPoint.y} r={radius} {...previewStroke(style)} />;
}

/** The ellipse the release will create: it floored its radii at 5 where creating floors them at 10. */
export function EllipseDrawPreview({ startPoint, currentPoint, style }: DecorationPreviewProps) {
  const { center, radiusX, radiusY } = DECORATION_GEOMETRY.ellipse.createFromDraw(startPoint, currentPoint, style);
  return <ellipse cx={center.x} cy={center.y} rx={radiusX} ry={radiusY} {...previewStroke(style)} />;
}

export function TextDrawPreview({ startPoint, style }: DecorationPreviewProps) {
  return (
    <g style={{ pointerEvents: "none" }}>
      {/* Text cursor indicator */}
      <line x1={startPoint.x} y1={startPoint.y - 16} x2={startPoint.x} y2={startPoint.y + 4} stroke={style.strokeColor} strokeWidth={2} opacity={0.7} />
      <text x={startPoint.x + 4} y={startPoint.y} fontSize={14} fontFamily="sans-serif" fill={style.strokeColor} opacity={0.7}>
        Text
      </text>
    </g>
  );
}

/** The curve the release will create, so the preview matches the result. */
export function BezierDrawPreview({ startPoint, currentPoint, style }: DecorationPreviewProps) {
  const { start, end, controlPoint1: c1, controlPoint2: c2 } = DECORATION_GEOMETRY.bezier.createFromDraw(startPoint, currentPoint, style);
  return <path d={`M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`} {...previewStroke(style)} />;
}

/**
 * The frame the image will occupy, which is never under 50 by 50 (it drew
 * the raw drag); the picture itself is uploaded afterwards.
 */
export function ImageDrawPreview({ startPoint, currentPoint, style }: DecorationPreviewProps) {
  const { position, width, height } = DECORATION_GEOMETRY.image.createFromDraw(startPoint, currentPoint, style);
  const { x: minX, y: minY } = position;
  return (
    <g style={{ pointerEvents: "none" }}>
      <rect x={minX} y={minY} width={width} height={height} {...previewStroke(style)} />
      <line x1={minX} y1={minY} x2={minX + width} y2={minY + height} {...previewStroke(style)} strokeDasharray={undefined} opacity={0.3} />
      <line x1={minX + width} y1={minY} x2={minX} y2={minY + height} {...previewStroke(style)} strokeDasharray={undefined} opacity={0.3} />
    </g>
  );
}
