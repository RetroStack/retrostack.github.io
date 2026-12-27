"use client";

/**
 * useDecorationDrag
 *
 * The move gesture on a decoration. Needs the collection's map (to capture
 * the original and respect `locked`), `updateDecoration` (to apply the
 * registry's translation) and `restoreDecoration` (to undo a cancelled
 * gesture).
 */

import { useState, useCallback, useMemo } from "react";
import type { Decoration, DecorationDragState, DecorationId, Point } from "@/tools/logic/lib/types";
import { snapPointToGrid } from "@/tools/logic/lib/wire-utils";
import { translateDecoration } from "@/tools/logic/lib/decoration-geometry";

export interface UseDecorationDragReturn {
  decorationDragState: DecorationDragState;
  startDecorationDrag: (decorationId: DecorationId, startPoint: Point) => void;
  /** Returns how far the decoration has come from where it was, or null when none is held. */
  updateDecorationDrag: (currentPoint: Point) => Point | null;
  completeDecorationDrag: () => void;
  cancelDecorationDrag: () => void;
}

export interface UseDecorationDragDeps {
  decorations: Map<DecorationId, Decoration>;
  updateDecoration: (decorationId: DecorationId, updates: Partial<Decoration>) => void;
  restoreDecoration: (decorationId: DecorationId, decoration: Decoration) => void;
}

const IDLE: DecorationDragState = { isDragging: false, decorationId: null, startPoint: null, originalDecoration: null };

export function useDecorationDrag({ decorations, updateDecoration, restoreDecoration }: UseDecorationDragDeps): UseDecorationDragReturn {
  const [decorationDragState, setDecorationDragState] = useState<DecorationDragState>(IDLE);

  // Start decoration drag
  const startDecorationDrag = useCallback(
    (decorationId: DecorationId, startPoint: Point) => {
      const decoration = decorations.get(decorationId);
      if (!decoration || decoration.locked) return;

      setDecorationDragState({
        isDragging: true,
        decorationId,
        startPoint: snapPointToGrid(startPoint),
        originalDecoration: decoration,
      });
    },
    [decorations]
  );

  // Update decoration drag
  const updateDecorationDrag = useCallback(
    (currentPoint: Point): Point | null => {
      if (!decorationDragState.isDragging || !decorationDragState.originalDecoration || !decorationDragState.startPoint || !decorationDragState.decorationId) {
        return null;
      }

      const original = decorationDragState.originalDecoration;
      const snappedPoint = snapPointToGrid(currentPoint);
      const dx = snappedPoint.x - decorationDragState.startPoint.x;
      const dy = snappedPoint.y - decorationDragState.startPoint.y;

      updateDecoration(decorationDragState.decorationId, translateDecoration(original, dx, dy));
      return { x: dx, y: dy };
    },
    [decorationDragState, updateDecoration]
  );

  // Complete decoration drag
  const completeDecorationDrag = useCallback(() => {
    setDecorationDragState(IDLE);
  }, []);

  // Cancel decoration drag
  const cancelDecorationDrag = useCallback(() => {
    // Restore original decoration
    if (decorationDragState.decorationId && decorationDragState.originalDecoration) {
      restoreDecoration(decorationDragState.decorationId, decorationDragState.originalDecoration);
    }
    setDecorationDragState(IDLE);
  }, [decorationDragState, restoreDecoration]);

  return useMemo<UseDecorationDragReturn>(
    () => ({ decorationDragState, startDecorationDrag, updateDecorationDrag, completeDecorationDrag, cancelDecorationDrag }),
    [decorationDragState, startDecorationDrag, updateDecorationDrag, completeDecorationDrag, cancelDecorationDrag]
  );
}
