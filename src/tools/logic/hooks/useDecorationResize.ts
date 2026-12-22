"use client";

/**
 * useDecorationResize
 *
 * The resize gesture on a selected decoration's handles. Needs the
 * collection's map (to capture the original), `updateDecoration` (to apply
 * the registry's resize result) and `restoreDecoration` (to undo a
 * cancelled gesture).
 */

import { useState, useCallback, useMemo } from "react";
import type { Decoration, DecorationId, DecorationResizeState, Point, ResizeHandle } from "@/tools/logic/lib/types";
import { snapPointToGrid } from "@/tools/logic/lib/wire-utils";
import { resizeDrawnDecoration } from "@/tools/logic/lib/decoration-geometry";

export interface UseDecorationResizeReturn {
  decorationResizeState: DecorationResizeState;
  startDecorationResize: (decorationId: DecorationId, handle: ResizeHandle, startPoint: Point) => void;
  updateDecorationResize: (currentPoint: Point) => void;
  completeDecorationResize: () => void;
  cancelDecorationResize: () => void;
}

export interface UseDecorationResizeDeps {
  decorations: Map<DecorationId, Decoration>;
  updateDecoration: (decorationId: DecorationId, updates: Partial<Decoration>) => void;
  restoreDecoration: (decorationId: DecorationId, decoration: Decoration) => void;
}

const IDLE: DecorationResizeState = { isResizing: false, decorationId: null, handle: null, originalDecoration: null, startPoint: null };

export function useDecorationResize({ decorations, updateDecoration, restoreDecoration }: UseDecorationResizeDeps): UseDecorationResizeReturn {
  const [decorationResizeState, setDecorationResizeState] = useState<DecorationResizeState>(IDLE);

  // Start decoration resize
  const startDecorationResize = useCallback(
    (decorationId: DecorationId, handle: ResizeHandle, startPoint: Point) => {
      const decoration = decorations.get(decorationId);
      // A locked decoration is not resized, as it is not dragged.
      if (!decoration || decoration.locked) return;

      setDecorationResizeState({
        isResizing: true,
        decorationId,
        handle,
        originalDecoration: decoration,
        startPoint: snapPointToGrid(startPoint),
      });
    },
    [decorations]
  );

  // Update decoration resize
  const updateDecorationResize = useCallback(
    (currentPoint: Point) => {
      const { isResizing, originalDecoration, startPoint, handle, decorationId } = decorationResizeState;
      if (!isResizing || !originalDecoration || !startPoint || !handle || !decorationId) {
        return;
      }

      const snappedPoint = snapPointToGrid(currentPoint);
      // The drag is on the sheet; the shape may be drawn turned or flipped
      const updates = resizeDrawnDecoration(originalDecoration, handle, snappedPoint.x - startPoint.x, snappedPoint.y - startPoint.y);
      if (updates) {
        updateDecoration(decorationId, updates);
      }
    },
    [decorationResizeState, updateDecoration]
  );

  // Complete decoration resize
  const completeDecorationResize = useCallback(() => {
    setDecorationResizeState(IDLE);
  }, []);

  // Cancel decoration resize
  const cancelDecorationResize = useCallback(() => {
    // Restore original decoration
    if (decorationResizeState.decorationId && decorationResizeState.originalDecoration) {
      restoreDecoration(decorationResizeState.decorationId, decorationResizeState.originalDecoration);
    }
    setDecorationResizeState(IDLE);
  }, [decorationResizeState, restoreDecoration]);

  return useMemo<UseDecorationResizeReturn>(
    () => ({ decorationResizeState, startDecorationResize, updateDecorationResize, completeDecorationResize, cancelDecorationResize }),
    [decorationResizeState, startDecorationResize, updateDecorationResize, completeDecorationResize, cancelDecorationResize]
  );
}
