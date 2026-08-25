"use client";

import { useEffect, useRef } from "react";

import { usePrefersReducedMotion } from "@/core/hooks/useMediaQuery";
import type { ArrangementScale } from "@/tools/chiptune/lib/arrangementGeometry";
import { rowToX } from "@/tools/chiptune/lib/arrangementGeometry";

export interface ArrangementPlayheadProps {
  getPositionRow: () => number;
  scale: ArrangementScale;
  isPlaying: boolean;
  height: number;
}

/**
 * The playing position, as a line over the arrangement.
 *
 * One absolutely-positioned div moved by writing `style.transform` from a
 * `requestAnimationFrame` loop — never React state. Sixty state updates a second
 * across a grid of clips is the most likely source of jank in this tool, and a
 * transform on a single element is the one thing a browser can do cheaply.
 */
export function ArrangementPlayhead({ getPositionRow, scale, isPlaying, height }: ArrangementPlayheadProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const write = () => {
      const row = getPositionRow();
      element.style.transform = `translateX(${rowToX(row, scale)}px)`;
      // Read by the e2e suite, which cannot assert on a transform it did not
      // compute, and by assistive tech through the label below.
      element.dataset.positionRow = row.toFixed(2);
    };

    write();
    // Under reduced motion the line still tracks playback, it just moves in
    // steps rather than continuously.
    if (!isPlaying) return;
    if (reducedMotion) {
      const timer = setInterval(write, 250);
      return () => clearInterval(timer);
    }

    let handle = requestAnimationFrame(function step() {
      write();
      handle = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(handle);
  }, [getPositionRow, scale, isPlaying, reducedMotion]);

  return (
    <div
      ref={ref}
      data-testid="arrangement-playhead"
      aria-hidden="true"
      style={{ height, willChange: "transform" }}
      className="absolute top-0 left-0 w-px bg-retro-cyan pointer-events-none z-20 shadow-[0_0_6px_var(--retro-cyan)]"
    />
  );
}
