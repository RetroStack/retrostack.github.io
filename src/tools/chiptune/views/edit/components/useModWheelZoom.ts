/**
 * Mod+Wheel over a pane zooms the editor.
 *
 * Left alone, a wheel with Ctrl or Cmd held zooms the whole page, which is
 * what the browser does with it. A trackpad's pinch arrives the same way, as
 * a run of small wheels with Ctrl set, so this serves that too.
 *
 * A native listener: React's `onWheel` is passive and cannot keep the wheel
 * from the browser.
 *
 * @module tools/chiptune/views/edit/components/useModWheelZoom
 */
"use client";

import { useEffect, type RefObject } from "react";
import { useLatest } from "@/core/hooks/useLatest";

/** How far a wheel travels for one step of zoom: under a notch of any mouse, and a short pinch on a trackpad. */
const STEP_PIXELS = 40;
/** A wheel that counts in lines, as one browser's does, in pixels. */
const LINE_PIXELS = 16;

/** Calls `onZoom` with 1 to zoom in and -1 to zoom out. Without a handler the wheel is left to the browser. */
export function useModWheelZoom(pane: RefObject<HTMLElement | null>, onZoom: ((direction: 1 | -1) => void) | undefined): void {
  const latest = useLatest(onZoom);

  useEffect(() => {
    const element = pane.current;
    if (!element) return;

    let travelled = 0;
    const onWheel = (event: WheelEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.deltaY === 0 || !latest.current) return;
      event.preventDefault();
      travelled += event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * LINE_PIXELS : event.deltaY;
      if (Math.abs(travelled) < STEP_PIXELS) return;
      // Up, or a pinch outwards, is closer.
      latest.current(travelled < 0 ? 1 : -1);
      travelled = 0;
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [pane, latest]);
}
