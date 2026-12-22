/**
 * useZoomPan Hook
 *
 * Zoom and pan state for any zoomable surface: wheel zoom towards the cursor,
 * drag pan, pinch zoom and single-finger pan on touch. The arithmetic lives
 * in zoom-pan-math.ts; this hook owns the React state and the DOM wiring.
 *
 * Wheel and multi-touch listeners are attached natively to `containerRef`
 * (passive: false) so they can call preventDefault - React's synthetic
 * onWheel cannot.
 */

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { clampScale, fitBoundsToRect, zoomAboutPoint, type ContentBounds } from "@/core/lib/zoomPan/zoomPanMath";

export interface ZoomPanState {
  scale: number;
  translateX: number;
  translateY: number;
  minScale: number;
  maxScale: number;
}

interface UseZoomPanOptions {
  minScale?: number;
  maxScale?: number;
  initialScale?: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

/** Standard zoom presets */
export const ZOOM_PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const;

interface ViewportPoint {
  x: number;
  y: number;
}

interface UseZoomPanReturn {
  state: ZoomPanState;
  handlers: {
    onMouseDown: (e: React.MouseEvent) => void;
    onMouseMove: (e: React.MouseEvent) => void;
    onMouseUp: () => void;
    onMouseLeave: () => void;
    onTouchStart: (e: React.TouchEvent) => void;
    onTouchMove: (e: React.TouchEvent) => void;
    onTouchEnd: () => void;
  };
  actions: {
    zoomIn: () => void;
    zoomOut: () => void;
    resetZoom: () => void;
    zoomTo: (scale: number) => void;
    fitToView: (contentWidth: number, contentHeight: number) => void;
    fitToContent: (bounds: ContentBounds) => void;
    centerOn: (x: number, y: number) => void;
  };
  isPanning: boolean;
  /** Convert screen coordinates to content (SVG) coordinates */
  screenToSvg: (screenX: number, screenY: number) => ViewportPoint;
  /** Convert content (SVG) coordinates to screen coordinates */
  svgToScreen: (svgX: number, svgY: number) => ViewportPoint;
  /** Get zoom percentage (0-100 scale) */
  zoomPercentage: number;
}

const ZOOM_STEP = 1.25;
const WHEEL_STEP = 1.1;

function getTouchDistance(touches: React.TouchList): number {
  if (touches.length < 2) return 0;
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.sqrt(dx * dx + dy * dy);
}

function getTouchCenter(touches: React.TouchList): ViewportPoint {
  if (touches.length < 2) {
    return { x: touches[0].clientX, y: touches[0].clientY };
  }
  return {
    x: (touches[0].clientX + touches[1].clientX) / 2,
    y: (touches[0].clientY + touches[1].clientY) / 2,
  };
}

/**
 * Hook for managing zoom and pan interactions.
 */
export function useZoomPan({
  minScale = 0.1,
  maxScale = 5,
  initialScale = 1,
  containerRef,
}: UseZoomPanOptions): UseZoomPanReturn {
  const [state, setState] = useState<ZoomPanState>({
    scale: initialScale,
    translateX: 0,
    translateY: 0,
    minScale,
    maxScale,
  });

  const [isPanning, setIsPanning] = useState(false);
  const lastMousePos = useRef<ViewportPoint | null>(null);
  const lastTouchDistance = useRef<number | null>(null);
  const lastTouchCenter = useRef<ViewportPoint | null>(null);

  /** Rescale about the centre of the container. */
  const zoomAboutCenter = useCallback(
    (scaleFor: (current: number) => number) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      setState((prev) => ({
        ...prev,
        ...zoomAboutPoint(prev, clampScale(scaleFor(prev.scale), prev), rect.width / 2, rect.height / 2),
      }));
    },
    [containerRef]
  );

  const panBy = useCallback((dx: number, dy: number) => {
    setState((prev) => ({ ...prev, translateX: prev.translateX + dx, translateY: prev.translateY + dy }));
  }, []);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsPanning(true);
    lastMousePos.current = { x: e.clientX, y: e.clientY };
  }, []);

  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isPanning || !lastMousePos.current) return;
      panBy(e.clientX - lastMousePos.current.x, e.clientY - lastMousePos.current.y);
      lastMousePos.current = { x: e.clientX, y: e.clientY };
    },
    [isPanning, panBy]
  );

  const onMouseUp = useCallback(() => {
    setIsPanning(false);
    lastMousePos.current = null;
  }, []);

  const onMouseLeave = onMouseUp;

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsPanning(true);
      lastMousePos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if (e.touches.length === 2) {
      lastTouchDistance.current = getTouchDistance(e.touches);
      lastTouchCenter.current = getTouchCenter(e.touches);
    }
  }, []);

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      e.preventDefault();

      if (e.touches.length === 1 && isPanning && lastMousePos.current) {
        panBy(e.touches[0].clientX - lastMousePos.current.x, e.touches[0].clientY - lastMousePos.current.y);
        lastMousePos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        return;
      }

      if (e.touches.length === 2 && lastTouchDistance.current !== null && lastTouchCenter.current !== null) {
        const container = containerRef.current;
        if (!container) return;

        const rect = container.getBoundingClientRect();
        const newDistance = getTouchDistance(e.touches);
        const newCenter = getTouchCenter(e.touches);
        const scaleDelta = newDistance / lastTouchDistance.current;
        const centerDrift = { x: newCenter.x - lastTouchCenter.current.x, y: newCenter.y - lastTouchCenter.current.y };

        // Pinch: zoom about the finger midpoint, then follow the midpoint.
        setState((prev) => {
          const zoomed = zoomAboutPoint(prev, clampScale(prev.scale * scaleDelta, prev), newCenter.x - rect.left, newCenter.y - rect.top);
          return { ...prev, ...zoomed, translateX: zoomed.translateX + centerDrift.x, translateY: zoomed.translateY + centerDrift.y };
        });

        lastTouchDistance.current = newDistance;
        lastTouchCenter.current = newCenter;
      }
    },
    [containerRef, isPanning, panBy]
  );

  const onTouchEnd = useCallback(() => {
    setIsPanning(false);
    lastMousePos.current = null;
    lastTouchDistance.current = null;
    lastTouchCenter.current = null;
  }, []);

  const zoomIn = useCallback(() => zoomAboutCenter((scale) => scale * ZOOM_STEP), [zoomAboutCenter]);
  const zoomOut = useCallback(() => zoomAboutCenter((scale) => scale / ZOOM_STEP), [zoomAboutCenter]);
  const zoomTo = useCallback((targetScale: number) => zoomAboutCenter(() => targetScale), [zoomAboutCenter]);

  const resetZoom = useCallback(() => {
    setState({ scale: initialScale, translateX: 0, translateY: 0, minScale, maxScale });
  }, [initialScale, minScale, maxScale]);

  const fitToContent = useCallback(
    (bounds: ContentBounds) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const fitted = fitBoundsToRect(bounds, { width: rect.width, height: rect.height }, { minScale, maxScale });
      if (!fitted) {
        resetZoom();
        return;
      }
      setState({ ...fitted, minScale, maxScale });
    },
    [containerRef, minScale, maxScale, resetZoom]
  );

  const fitToView = useCallback(
    (contentWidth: number, contentHeight: number) => fitToContent({ minX: 0, minY: 0, maxX: contentWidth, maxY: contentHeight }),
    [fitToContent]
  );

  const centerOn = useCallback(
    (x: number, y: number) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      setState((prev) => ({
        ...prev,
        translateX: rect.width / 2 - x * prev.scale,
        translateY: rect.height / 2 - y * prev.scale,
      }));
    },
    [containerRef]
  );

  const screenToSvg = useCallback(
    (screenX: number, screenY: number): ViewportPoint => {
      const container = containerRef.current;
      if (!container) return { x: screenX, y: screenY };
      const rect = container.getBoundingClientRect();
      return {
        x: (screenX - rect.left - state.translateX) / state.scale,
        y: (screenY - rect.top - state.translateY) / state.scale,
      };
    },
    [containerRef, state.scale, state.translateX, state.translateY]
  );

  const svgToScreen = useCallback(
    (svgX: number, svgY: number): ViewportPoint => {
      const container = containerRef.current;
      if (!container) return { x: svgX, y: svgY };
      const rect = container.getBoundingClientRect();
      return {
        x: svgX * state.scale + state.translateX + rect.left,
        y: svgY * state.scale + state.translateY + rect.top,
      };
    },
    [containerRef, state.scale, state.translateX, state.translateY]
  );

  // Multi-touch must not scroll the page; React's synthetic touchmove is passive.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const preventDefaultTouch = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    };

    container.addEventListener("touchmove", preventDefaultTouch, { passive: false });
    return () => container.removeEventListener("touchmove", preventDefaultTouch);
  }, [containerRef]);

  // Wheel zoom towards the cursor; native so preventDefault stops page scroll.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      // A sideways wheel - a swipe across a trackpad, or Shift with a mouse
      // wheel - moves the view sideways. Its deltaY is 0, which was read as
      // "zoom in": every such event zoomed in a step. The default stays
      // prevented, so the swipe does not take the browser back a page.
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) {
        if (e.deltaX !== 0) setState((prev) => ({ ...prev, translateX: prev.translateX - e.deltaX }));
        return;
      }
      const rect = container.getBoundingClientRect();
      const delta = e.deltaY > 0 ? 1 / WHEEL_STEP : WHEEL_STEP;
      setState((prev) => ({
        ...prev,
        ...zoomAboutPoint(prev, clampScale(prev.scale * delta, prev), e.clientX - rect.left, e.clientY - rect.top),
      }));
    };

    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, [containerRef]);

  const handlers = useMemo(
    () => ({ onMouseDown, onMouseMove, onMouseUp, onMouseLeave, onTouchStart, onTouchMove, onTouchEnd }),
    [onMouseDown, onMouseMove, onMouseUp, onMouseLeave, onTouchStart, onTouchMove, onTouchEnd]
  );

  const actions = useMemo(
    () => ({ zoomIn, zoomOut, resetZoom, zoomTo, fitToView, fitToContent, centerOn }),
    [zoomIn, zoomOut, resetZoom, zoomTo, fitToView, fitToContent, centerOn]
  );

  return {
    state,
    handlers,
    actions,
    isPanning,
    screenToSvg,
    svgToScreen,
    zoomPercentage: Math.round(state.scale * 100),
  };
}
