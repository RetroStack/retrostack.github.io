"use client";

/**
 * ImageDecorationComponent
 *
 * Renders an embedded image decoration with resize handles.
 * Images are stored as base64 encoded data URLs.
 */

import { memo, useCallback } from "react";
import type { ImageDecoration, DecorationId, ResizeHandle } from "@/tools/logic/lib/types";
import { decorationTransform } from "@/tools/logic/components/decorations/decorationTransform";
import { DecorationResizeHandles, type DecorationHandle } from "@/tools/logic/components/decorations/DecorationResizeHandles";
import { getStrokeDasharray } from "@/tools/logic/components/decorations/FillPatternDefs";

export interface ImageDecorationComponentProps {
  decoration: ImageDecoration;
  isSelected: boolean;
  onMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onResizeStart?: (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => void;
}

function ImageDecorationComponentImpl({
  decoration,
  isSelected,
  onMouseDown,
  onClick,
  onResizeStart,
}: ImageDecorationComponentProps) {
  const { id, position, width, height, imageData, style, borderRadius, preserveAspectRatio, rotation, flipH, flipV } = decoration;

  // Calculate center for transforms
  const centerX = position.x + width / 2;
  const centerY = position.y + height / 2;

  const groupTransform = decorationTransform({ x: centerX, y: centerY }, rotation, flipH, flipV);

  // The border's line style, as the other shapes take theirs: strokeStyle if
  // set, else the dashes a file gave. The panel offers Line Style for an
  // image as for any shape, and the border took none of it.
  const dasharray = style.strokeStyle ? getStrokeDasharray(style.strokeStyle) : style.strokeDasharray;

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (decoration.locked) return;
      e.stopPropagation();
      onMouseDown?.(id, e);
    },
    [id, decoration.locked, onMouseDown]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onClick?.(id, e);
    },
    [id, onClick]
  );

  // The corners first, then the edges. (Smaller and sharper than the other shapes' handles, as they have been.)
  const handles: DecorationHandle[] = [
    { handle: "nw", x: position.x, y: position.y, cursor: "nw-resize" },
    { handle: "ne", x: position.x + width, y: position.y, cursor: "ne-resize" },
    { handle: "sw", x: position.x, y: position.y + height, cursor: "sw-resize" },
    { handle: "se", x: position.x + width, y: position.y + height, cursor: "se-resize" },
    { handle: "n", x: position.x + width / 2, y: position.y, cursor: "n-resize" },
    { handle: "s", x: position.x + width / 2, y: position.y + height, cursor: "s-resize" },
    { handle: "w", x: position.x, y: position.y + height / 2, cursor: "w-resize" },
    { handle: "e", x: position.x + width, y: position.y + height / 2, cursor: "e-resize" },
  ];

  return (
    <g
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      style={{ cursor: isSelected ? "move" : "pointer" }}
      transform={groupTransform}
    >
      {/* Selection highlight border */}
      {isSelected && (
        <rect
          data-export-exclude
          x={position.x - 2}
          y={position.y - 2}
          width={width + 4}
          height={height + 4}
          fill="none"
          stroke="var(--retro-cyan)"
          strokeWidth={2}
          rx={borderRadius ? borderRadius + 2 : 0}
          style={{ pointerEvents: "none" }}
        />
      )}

      {/* Clip path for rounded corners */}
      {borderRadius && (
        <defs>
          <clipPath id={`image-clip-${id}`}>
            <rect
              x={position.x}
              y={position.y}
              width={width}
              height={height}
              rx={borderRadius}
            />
          </clipPath>
        </defs>
      )}

      {/*
        The image, or a placeholder while there is none.

        A freshly drawn image decoration is an empty frame — the picture is
        uploaded afterwards through the property panel — so `imageData` is "".
        Rendering `<image href="">` made the browser log "An empty string was
        passed to the href attribute" and re-request the page as if it were the
        image. The frame is what the user drew, so it is drawn as a frame.
      */}
      {imageData ? (
        <image
          x={position.x}
          y={position.y}
          width={width}
          height={height}
          href={imageData}
          preserveAspectRatio={preserveAspectRatio !== false ? "xMidYMid meet" : "none"}
          opacity={style.opacity}
          clipPath={borderRadius ? `url(#image-clip-${id})` : undefined}
        />
      ) : (
        <rect
          x={position.x}
          y={position.y}
          width={width}
          height={height}
          rx={borderRadius ?? 0}
          fill="var(--surface-secondary)"
          stroke="var(--border-strong)"
          strokeWidth={1}
          strokeDasharray="4 3"
          opacity={style.opacity}
        />
      )}

      {/* Border around the image (if stroke is set) */}
      {style.strokeWidth > 0 && (
        <rect
          x={position.x}
          y={position.y}
          width={width}
          height={height}
          fill="none"
          stroke={style.strokeColor}
          strokeWidth={style.strokeWidth}
          strokeDasharray={dasharray}
          rx={borderRadius ?? 0}
          opacity={style.opacity}
        />
      )}

      <DecorationResizeHandles
        handles={handles}
        isSelected={isSelected}
        locked={decoration.locked}
        onResizeStart={(handle, e) => onResizeStart?.(id, handle, e)}
        size={6}
        square
      />
    </g>
  );
}

export const ImageDecorationComponent = memo(ImageDecorationComponentImpl);
ImageDecorationComponent.displayName = "ImageDecorationComponent";
