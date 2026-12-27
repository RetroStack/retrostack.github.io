"use client";

import { useEffect, useRef } from "react";

import { usePrefersReducedMotion } from "@/core/hooks/useMediaQuery";
import { formatBarBeat } from "@/tools/chiptune/lib/model/position";
import type { SongTempo } from "@/tools/chiptune/lib/types";

export interface PositionReadoutProps {
  tempo: SongTempo;
  getPositionRow: () => number;
  isPlaying: boolean;
  /** What a screen reader calls it; two on a page are told apart by this. */
  label?: string;
  className?: string;
}

/**
 * The bar:beat:row readout, for the transport and for the status bar.
 *
 * Written straight into the DOM from a `rAF` loop rather than held in React
 * state. At 50 ticks a second a stateful readout would re-render the whole
 * editor header — including the toolbar — for every frame of playback.
 */
export function PositionReadout({ tempo, getPositionRow, isPlaying, label = "Playback position", className }: PositionReadoutProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const write = () => {
      element.textContent = formatBarBeat(getPositionRow(), tempo);
    };

    write();
    // Reduced motion still needs a truthful readout, just not an animated one:
    // it updates on start and stop rather than every frame.
    if (!isPlaying || reducedMotion) return;

    let handle = requestAnimationFrame(function step() {
      write();
      handle = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(handle);
  }, [getPositionRow, tempo, isPlaying, reducedMotion]);

  return <span ref={ref} className={className} aria-live="off" aria-label={label} />;
}
