/**
 * Pinch-to-Zoom Hook
 *
 * Reusable hook for handling two-finger pinch zoom gestures on touch devices.
 * Extracted from EditorCanvas for use across the application.
 *
 * Features:
 * - Two-finger pinch detection
 * - Configurable zoom range and sensitivity
 * - Snap to integer zoom values
 * - Touch event handlers ready to attach to elements
 *
 * @module core/hooks/usePinchZoom
 */
"use client";

import { useRef, useCallback, useEffect, useState } from "react";

export interface UsePinchZoomOptions {
  /** Current zoom level */
  zoom: number;
  /** Minimum zoom level (default: 1) */
  minZoom?: number;
  /** Maximum zoom level (default: 100) */
  maxZoom?: number;
  /** Callback when zoom changes */
  onZoomChange: (zoom: number) => void;
  /** Sensitivity factor - higher = more sensitive (default: 20) */
  sensitivity?: number;
  /** Whether to snap to integer values (default: true) */
  snapToInteger?: boolean;
  /** Minimum zoom change to trigger update (default: 1) */
  minZoomDelta?: number;
}

export interface UsePinchZoomResult {
  /** Touch event handlers to attach to the target element */
  handlers: {
    onTouchStart: (e: React.TouchEvent) => void;
    onTouchMove: (e: React.TouchEvent) => void;
    onTouchEnd: (e: React.TouchEvent) => void;
    /** For a touch the system takes away; wire it wherever `onTouchEnd` is wired. */
    onTouchCancel: () => void;
  };
  /** Whether a pinch gesture is currently active */
  isPinching: boolean;
  /** Ref to attach to the container for preventing default touch behavior */
  containerRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Calculate the distance between two touch points
 */
function getTouchDistance(touches: React.TouchList): number | null {
  if (touches.length < 2) return null;
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Hook for handling pinch-to-zoom gestures
 *
 * @example
 * ```tsx
 * const { handlers, isPinching, containerRef } = usePinchZoom({
 *   zoom,
 *   minZoom: 8,
 *   maxZoom: 100,
 *   onZoomChange: setZoom,
 * });
 *
 * return (
 *   <div ref={containerRef} {...handlers}>
 *     <ZoomableContent />
 *   </div>
 * );
 * ```
 */
export function usePinchZoom({
  zoom,
  minZoom = 1,
  maxZoom = 100,
  onZoomChange,
  sensitivity = 20,
  snapToInteger = true,
  minZoomDelta = 1,
}: UsePinchZoomOptions): UsePinchZoomResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastPinchDistanceRef = useRef<number | null>(null);
  const [isPinching, setIsPinching] = useState(false);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 2) {
        // Two-finger touch - start pinch zoom
        e.preventDefault();
        setIsPinching(true);
        lastPinchDistanceRef.current = getTouchDistance(e.touches);
      }
    },
    []
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 2 && lastPinchDistanceRef.current !== null) {
        // Two-finger move - pinch zoom
        e.preventDefault();
        const currentDistance = getTouchDistance(e.touches);
        if (currentDistance !== null) {
          const delta = (currentDistance - lastPinchDistanceRef.current) / sensitivity;
          const newZoom = Math.min(maxZoom, Math.max(minZoom, zoom + delta));

          // Only update if change exceeds threshold
          if (Math.abs(newZoom - zoom) >= minZoomDelta) {
            const finalZoom = snapToInteger ? Math.round(newZoom) : newZoom;
            onZoomChange(finalZoom);
            lastPinchDistanceRef.current = currentDistance;
          }
        }
      }
    },
    [zoom, minZoom, maxZoom, onZoomChange, sensitivity, snapToInteger, minZoomDelta]
  );

  const handleTouchEnd = useCallback(() => {
    lastPinchDistanceRef.current = null;
    setIsPinching(false);
  }, []);

  // Set up passive: false for touch events to allow preventDefault
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const options = { passive: false };

    const touchMoveHandler = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
      }
    };

    container.addEventListener("touchmove", touchMoveHandler, options);
    return () => {
      container.removeEventListener("touchmove", touchMoveHandler);
    };
  }, []);

  return {
    handlers: {
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd,
      // A pinch the system takes away ends with a cancel and no end.
      onTouchCancel: handleTouchEnd,
    },
    isPinching,
    containerRef,
  };
}
