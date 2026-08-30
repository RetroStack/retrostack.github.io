/**
 * The cluster map canvas.
 *
 * Sized entirely from its own box - no width or height attributes - following
 * the same pattern as the chiptune scope. All the drawing happens in
 * `useDefragEngine`; this component exists to own the element and describe it.
 *
 * @module core/screensaver/components/DefragMap
 */
"use client";

import type { RefObject } from "react";

export interface DefragMapProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  percent: number;
}

export function DefragMap({ canvasRef, percent }: DefragMapProps) {
  return (
    <canvas
      ref={canvasRef}
      className="block h-full w-full"
      role="img"
      // A stable label, and no live region: announcing a thousand block
      // changes would be hostile. The percentage is exposed once, on the
      // progress bar.
      aria-label={`Disk cluster map, ${Math.round(percent)} percent defragmented`}
    />
  );
}
