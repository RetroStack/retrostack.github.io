"use client";

/**
 * CircleDecorationComponent
 *
 * A circle is an ellipse with equal radii and a single radius resize handle;
 * the rendering is `RadialDecoration` from the ellipse component.
 */

import { memo } from "react";
import type { CircleDecoration, DecorationId, ResizeHandle } from "@/tools/logic/lib/types";
import { RadialDecoration } from "@/tools/logic/components/decorations/EllipseDecorationComponent";

export interface CircleDecorationComponentProps {
  decoration: CircleDecoration;
  isSelected: boolean;
  onMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onResizeStart?: (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => void;
}

function CircleDecorationComponentImpl({
  decoration,
  isSelected,
  onMouseDown,
  onClick,
  onResizeStart,
}: CircleDecorationComponentProps) {
  const { id, center, radius, style, startAngle, endAngle, rotation, flipH, flipV, locked } = decoration;
  return (
    <RadialDecoration
      id={id}
      center={center}
      radiusX={radius}
      radiusY={radius}
      style={style}
      startAngle={startAngle}
      endAngle={endAngle}
      rotation={rotation}
      flipH={flipH}
      flipV={flipV}
      locked={locked}
      isSelected={isSelected}
      handles={[{ handle: "radius", x: center.x + radius, y: center.y, cursor: "ew-resize" }]}
      onMouseDown={onMouseDown}
      onClick={onClick}
      onResizeStart={onResizeStart}
    />
  );
}

export const CircleDecorationComponent = memo(CircleDecorationComponentImpl);
CircleDecorationComponent.displayName = "CircleDecorationComponent";
