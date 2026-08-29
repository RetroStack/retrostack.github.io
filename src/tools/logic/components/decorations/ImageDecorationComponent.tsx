"use client";

/**
 * ImageDecorationComponent
 *
 * Renders an embedded image decoration with resize handles.
 * Images are stored as base64 encoded data URLs.
 */

import { memo, useCallback } from "react";
import type { ImageDecoration, DecorationId, ResizeHandle } from "@/tools/logic/lib/types";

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

  const handleResizeHandleMouseDown = useCallback(
    (handle: ResizeHandle, e: React.MouseEvent) => {
      if (decoration.locked) return;
      e.stopPropagation();
      onResizeStart?.(id, handle, e);
    },
    [id, decoration.locked, onResizeStart]
  );

  const handleSize = 6;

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
          rx={borderRadius ?? 0}
          opacity={style.opacity}
        />
      )}

      {/* Resize handles (visible when selected) */}
      {isSelected && !decoration.locked && (
        <g data-export-exclude>
          {/* Corner handles */}
          <rect
            x={position.x - handleSize / 2}
            y={position.y - handleSize / 2}
            width={handleSize}
            height={handleSize}
            fill="var(--retro-cyan)"
            stroke="var(--text-primary)"
            strokeWidth={1}
            style={{ cursor: "nw-resize" }}
            onMouseDown={(e) => handleResizeHandleMouseDown("nw", e)}
          />
          <rect
            x={position.x + width - handleSize / 2}
            y={position.y - handleSize / 2}
            width={handleSize}
            height={handleSize}
            fill="var(--retro-cyan)"
            stroke="var(--text-primary)"
            strokeWidth={1}
            style={{ cursor: "ne-resize" }}
            onMouseDown={(e) => handleResizeHandleMouseDown("ne", e)}
          />
          <rect
            x={position.x - handleSize / 2}
            y={position.y + height - handleSize / 2}
            width={handleSize}
            height={handleSize}
            fill="var(--retro-cyan)"
            stroke="var(--text-primary)"
            strokeWidth={1}
            style={{ cursor: "sw-resize" }}
            onMouseDown={(e) => handleResizeHandleMouseDown("sw", e)}
          />
          <rect
            x={position.x + width - handleSize / 2}
            y={position.y + height - handleSize / 2}
            width={handleSize}
            height={handleSize}
            fill="var(--retro-cyan)"
            stroke="var(--text-primary)"
            strokeWidth={1}
            style={{ cursor: "se-resize" }}
            onMouseDown={(e) => handleResizeHandleMouseDown("se", e)}
          />

          {/* Edge handles */}
          <rect
            x={position.x + width / 2 - handleSize / 2}
            y={position.y - handleSize / 2}
            width={handleSize}
            height={handleSize}
            fill="var(--retro-cyan)"
            stroke="var(--text-primary)"
            strokeWidth={1}
            style={{ cursor: "n-resize" }}
            onMouseDown={(e) => handleResizeHandleMouseDown("n", e)}
          />
          <rect
            x={position.x + width / 2 - handleSize / 2}
            y={position.y + height - handleSize / 2}
            width={handleSize}
            height={handleSize}
            fill="var(--retro-cyan)"
            stroke="var(--text-primary)"
            strokeWidth={1}
            style={{ cursor: "s-resize" }}
            onMouseDown={(e) => handleResizeHandleMouseDown("s", e)}
          />
          <rect
            x={position.x - handleSize / 2}
            y={position.y + height / 2 - handleSize / 2}
            width={handleSize}
            height={handleSize}
            fill="var(--retro-cyan)"
            stroke="var(--text-primary)"
            strokeWidth={1}
            style={{ cursor: "w-resize" }}
            onMouseDown={(e) => handleResizeHandleMouseDown("w", e)}
          />
          <rect
            x={position.x + width - handleSize / 2}
            y={position.y + height / 2 - handleSize / 2}
            width={handleSize}
            height={handleSize}
            fill="var(--retro-cyan)"
            stroke="var(--text-primary)"
            strokeWidth={1}
            style={{ cursor: "e-resize" }}
            onMouseDown={(e) => handleResizeHandleMouseDown("e", e)}
          />
        </g>
      )}
    </g>
  );
}

export const ImageDecorationComponent = memo(ImageDecorationComponentImpl);
ImageDecorationComponent.displayName = "ImageDecorationComponent";
