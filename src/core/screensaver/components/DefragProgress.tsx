/**
 * The "xx% Complete" bar.
 *
 * Segmented rather than a smooth fill: Windows 95 drew progress as a row of
 * discrete blocks with a gap between them, and a continuous bar is the single
 * quickest way to make this look like a modern component wearing grey.
 *
 * @module core/screensaver/components/DefragProgress
 */
"use client";

import { WIN95 } from "@/core/screensaver/lib/palette";

const SEGMENTS = 24;

export interface DefragProgressProps {
  /** 0 to 100. */
  percent: number;
}

export function DefragProgress({ percent }: DefragProgressProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const lit = Math.round((clamped / 100) * SEGMENTS);

  return (
    <div className="flex items-center gap-2">
      <div
        className="win95-sunken flex h-[18px] flex-1 items-center gap-[2px] px-[2px]"
        style={{ backgroundColor: WIN95.face }}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Defragmentation progress"
      >
        {Array.from({ length: SEGMENTS }, (_, index) => (
          <div
            key={index}
            className="h-[12px] flex-1"
            style={{ backgroundColor: index < lit ? WIN95.captionStart : "transparent" }}
          />
        ))}
      </div>
      <span className="win95 whitespace-nowrap tabular-nums">{clamped}% Complete</span>
    </div>
  );
}
