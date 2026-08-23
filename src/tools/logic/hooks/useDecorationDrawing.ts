"use client";

/**
 * useDecorationDrawing
 *
 * The draw gesture: the active decoration tool and the drag from the first
 * click to the release that creates the decoration. Needs the default style
 * new decorations get, the collection's `addDecoration`, and the selection
 * setter so the new decoration ends up selected.
 */

import { useState, useCallback, useMemo } from "react";
import type { Decoration, DecorationDrawState, DecorationId, DecorationStyle, DecorationTool, Point, SelectionTarget } from "@/tools/logic/lib/types";
import { snapPointToGrid } from "@/tools/logic/lib/wire-utils";
import { createDecorationFromDraw } from "@/tools/logic/lib/decoration-geometry";

export interface UseDecorationDrawingReturn {
  activeDecorationTool: DecorationTool;
  setActiveDecorationTool: (tool: DecorationTool) => void;
  decorationDrawState: DecorationDrawState;
  startDecorationDraw: (tool: DecorationTool, startPoint: Point) => void;
  updateDecorationDraw: (currentPoint: Point) => void;
  completeDecorationDraw: (endPoint: Point) => DecorationId | null;
  cancelDecorationDraw: () => void;
}

export interface UseDecorationDrawingDeps {
  defaultDecorationStyle: DecorationStyle;
  addDecoration: (decoration: Omit<Decoration, "id">) => DecorationId;
  setSelection: (target: SelectionTarget) => void;
}

const IDLE: DecorationDrawState = { isDrawing: false, tool: null, startPoint: null, currentPoint: null };

export function useDecorationDrawing({ defaultDecorationStyle, addDecoration, setSelection }: UseDecorationDrawingDeps): UseDecorationDrawingReturn {
  const [activeDecorationTool, setActiveDecorationTool] = useState<DecorationTool>(null);
  const [decorationDrawState, setDecorationDrawState] = useState<DecorationDrawState>(IDLE);

  // Start decoration drawing
  const startDecorationDraw = useCallback((tool: DecorationTool, startPoint: Point) => {
    setDecorationDrawState({
      isDrawing: true,
      tool,
      startPoint: snapPointToGrid(startPoint),
      currentPoint: snapPointToGrid(startPoint),
    });
  }, []);

  // Update decoration drawing preview
  const updateDecorationDraw = useCallback((currentPoint: Point) => {
    setDecorationDrawState((prev) => {
      if (!prev.isDrawing) return prev;
      return { ...prev, currentPoint: snapPointToGrid(currentPoint) };
    });
  }, []);

  // Complete decoration drawing
  const completeDecorationDraw = useCallback(
    (endPoint: Point): DecorationId | null => {
      if (!decorationDrawState.isDrawing || !decorationDrawState.startPoint || !decorationDrawState.tool) {
        return null;
      }

      const start = decorationDrawState.startPoint;
      const end = snapPointToGrid(endPoint);
      const tool = decorationDrawState.tool;

      // Reset drawing state
      setDecorationDrawState(IDLE);

      // Calculate dimensions
      const width = Math.abs(end.x - start.x);
      const height = Math.abs(end.y - start.y);

      // Skip if too small
      if (tool !== "text" && width < 5 && height < 5) {
        return null;
      }

      const decoration = createDecorationFromDraw(tool, start, end, defaultDecorationStyle);

      const decorationId = addDecoration(decoration);
      setSelection({ type: "decoration", decorationId });
      return decorationId;
    },
    [decorationDrawState, defaultDecorationStyle, addDecoration, setSelection]
  );

  // Cancel decoration drawing
  const cancelDecorationDraw = useCallback(() => {
    setDecorationDrawState(IDLE);
  }, []);

  return useMemo<UseDecorationDrawingReturn>(
    () => ({
      activeDecorationTool,
      setActiveDecorationTool,
      decorationDrawState,
      startDecorationDraw,
      updateDecorationDraw,
      completeDecorationDraw,
      cancelDecorationDraw,
    }),
    [activeDecorationTool, decorationDrawState, startDecorationDraw, updateDecorationDraw, completeDecorationDraw, cancelDecorationDraw]
  );
}
