"use client";

/**
 * The square handles a selected shape is resized by.
 *
 * The rectangle, the image, the line and the round shapes each drew their
 * own, which is how two of them came to draw handles on a locked shape. They
 * say where their handles are; what a handle is, is said here.
 */

import type { MouseEvent } from "react";
import type { ResizeHandle } from "@/tools/logic/lib/types";

export interface DecorationHandle {
  handle: ResizeHandle;
  /** The handle's centre, in schematic coordinates */
  x: number;
  y: number;
  cursor: string;
}

export interface DecorationResizeHandlesProps {
  handles: readonly DecorationHandle[];
  /** Only a selected shape shows its handles */
  isSelected: boolean;
  /** And a locked one shows none: it is not to be resized */
  locked?: boolean;
  onResizeStart: (handle: ResizeHandle, e: MouseEvent) => void;
  /** Edge length, in schematic units */
  size?: number;
  /** Sharp corners, as the image's are */
  square?: boolean;
}

export function DecorationResizeHandles({ handles, isSelected, locked, onResizeStart, size = 8, square = false }: DecorationResizeHandlesProps) {
  if (!isSelected || locked) return null;
  return handles.map(({ handle, x, y, cursor }) => (
    <rect
      key={handle}
      // Handles are the editor's, not the drawing's: an export leaves them out.
      data-export-exclude
      x={x - size / 2}
      y={y - size / 2}
      width={size}
      height={size}
      fill="var(--retro-cyan)"
      stroke="var(--text-primary)"
      strokeWidth={1}
      rx={square ? undefined : 2}
      onMouseDown={(e) => {
        // The press is the handle's: the shape under it is not picked up to be moved.
        e.stopPropagation();
        onResizeStart(handle, e);
      }}
      style={{ cursor }}
    />
  ));
}

DecorationResizeHandles.displayName = "DecorationResizeHandles";
