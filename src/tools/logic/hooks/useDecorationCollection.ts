"use client";

/**
 * useDecorationCollection
 *
 * Owns the decorations on the sheet: the map itself, the id counter, the
 * default style new decorations are drawn with, and the CRUD and z-order
 * operations on them. Gestures (draw, resize, drag) and file operations
 * live elsewhere and reach in through the returned helpers.
 */

import { useState, useCallback, useMemo, useRef } from "react";
import type { Decoration, DecorationId, DecorationStyle, SchematicData } from "@/tools/logic/lib/types";
import { formatId } from "@/tools/logic/lib/id-generators";
import { deserializeDecorations } from "@/tools/logic/lib/schematic-parser";

export interface UseDecorationCollectionReturn {
  decorations: Map<DecorationId, Decoration>;
  nextDecorationId: number;
  addDecoration: (decoration: Omit<Decoration, "id">) => DecorationId;
  removeDecoration: (decorationId: DecorationId) => void;
  updateDecoration: (decorationId: DecorationId, updates: Partial<Decoration>) => void;
  updateDecorationStyle: (decorationId: DecorationId, style: Partial<DecorationStyle>) => void;
  bringDecorationToFront: (decorationId: DecorationId) => void;
  sendDecorationToBack: (decorationId: DecorationId) => void;
  bringDecorationForward: (decorationId: DecorationId) => void;
  sendDecorationBackward: (decorationId: DecorationId) => void;
  defaultDecorationStyle: DecorationStyle;
  setDefaultDecorationStyle: (style: Partial<DecorationStyle>) => void;
}

export function useDecorationCollection(initial: Pick<SchematicData, "decorations" | "nextDecorationId">): {
  collection: UseDecorationCollectionReturn;
  /** Put a decoration back as it was (a cancelled resize or drag). */
  restoreDecoration: (decorationId: DecorationId, decoration: Decoration) => void;
  /** Replace every decoration and the id counter (open, new). */
  replaceDecorations: (decorations: Map<DecorationId, Decoration>, nextId: number) => void;
} {
  // Decoration state - initialize from schematicData if present
  const [decorations, setDecorations] = useState<Map<DecorationId, Decoration>>(() => {
    if (initial.decorations) {
      return deserializeDecorations(initial.decorations);
    }
    return new Map();
  });
  const [nextDecorationId, setNextDecorationId] = useState(initial.nextDecorationId ?? 0);
  // The counter as it is now, for ids made several to an event: a duplicate
  // or a paste of three decorations adds three before the next render. Taken
  // from the state, all three got one id and each replaced the one before.
  const nextDecorationIdRef = useRef(nextDecorationId);
  const [defaultDecorationStyle, setDefaultDecorationStyleState] = useState<DecorationStyle>({
    strokeColor: "#64748b",
    strokeWidth: 2,
    opacity: 1,
  });

  // Generate decoration ID
  const generateDecorationId = useCallback((num: number): DecorationId => {
    return formatId("R", num);
  }, []);

  // Add decoration
  const addDecoration = useCallback(
    (decoration: Omit<Decoration, "id">): DecorationId => {
      const id = generateDecorationId(nextDecorationIdRef.current);
      nextDecorationIdRef.current += 1;
      const newDecoration = { ...decoration, id } as Decoration;
      setDecorations((prev) => {
        const next = new Map(prev);
        next.set(id, newDecoration);
        return next;
      });
      setNextDecorationId(nextDecorationIdRef.current);
      return id;
    },
    [generateDecorationId]
  );

  // Remove decoration
  const removeDecoration = useCallback((decorationId: DecorationId) => {
    setDecorations((prev) => {
      const next = new Map(prev);
      next.delete(decorationId);
      return next;
    });
  }, []);

  // Update decoration
  const updateDecoration = useCallback((decorationId: DecorationId, updates: Partial<Decoration>) => {
    setDecorations((prev) => {
      const decoration = prev.get(decorationId);
      if (!decoration) return prev;
      const next = new Map(prev);
      next.set(decorationId, { ...decoration, ...updates } as Decoration);
      return next;
    });
  }, []);

  // Update decoration style
  const updateDecorationStyle = useCallback((decorationId: DecorationId, style: Partial<DecorationStyle>) => {
    setDecorations((prev) => {
      const decoration = prev.get(decorationId);
      if (!decoration) return prev;
      const next = new Map(prev);
      next.set(decorationId, {
        ...decoration,
        style: { ...decoration.style, ...style },
      } as Decoration);
      return next;
    });
  }, []);

  // Z-ordering functions
  const bringDecorationToFront = useCallback((decorationId: DecorationId) => {
    setDecorations((prev) => {
      const decoration = prev.get(decorationId);
      if (!decoration) return prev;

      // Find max zIndex
      let maxZIndex = 0;
      for (const dec of prev.values()) {
        if (dec.zIndex !== undefined && dec.zIndex > maxZIndex) {
          maxZIndex = dec.zIndex;
        }
      }

      const next = new Map(prev);
      next.set(decorationId, { ...decoration, zIndex: maxZIndex + 1 } as Decoration);
      return next;
    });
  }, []);

  const sendDecorationToBack = useCallback((decorationId: DecorationId) => {
    setDecorations((prev) => {
      const decoration = prev.get(decorationId);
      if (!decoration) return prev;

      // Find min zIndex
      let minZIndex = 0;
      for (const dec of prev.values()) {
        if (dec.zIndex !== undefined && dec.zIndex < minZIndex) {
          minZIndex = dec.zIndex;
        }
      }

      const next = new Map(prev);
      next.set(decorationId, { ...decoration, zIndex: minZIndex - 1 } as Decoration);
      return next;
    });
  }, []);

  const bringDecorationForward = useCallback((decorationId: DecorationId) => {
    setDecorations((prev) => {
      const decoration = prev.get(decorationId);
      if (!decoration) return prev;

      const currentZIndex = decoration.zIndex ?? 0;

      // Find the decoration with the next higher zIndex
      let nextHigherZIndex: number | undefined;
      let nextHigherId: DecorationId | undefined;

      for (const [id, dec] of prev) {
        if (id === decorationId) continue;
        const decZIndex = dec.zIndex ?? 0;
        if (decZIndex > currentZIndex) {
          if (nextHigherZIndex === undefined || decZIndex < nextHigherZIndex) {
            nextHigherZIndex = decZIndex;
            nextHigherId = id;
          }
        }
      }

      if (nextHigherId === undefined) {
        // Already at front, just increment
        const next = new Map(prev);
        next.set(decorationId, { ...decoration, zIndex: currentZIndex + 1 } as Decoration);
        return next;
      }

      // Swap zIndex values
      const next = new Map(prev);
      const otherDecoration = prev.get(nextHigherId)!;
      next.set(decorationId, { ...decoration, zIndex: nextHigherZIndex } as Decoration);
      next.set(nextHigherId, { ...otherDecoration, zIndex: currentZIndex } as Decoration);
      return next;
    });
  }, []);

  const sendDecorationBackward = useCallback((decorationId: DecorationId) => {
    setDecorations((prev) => {
      const decoration = prev.get(decorationId);
      if (!decoration) return prev;

      const currentZIndex = decoration.zIndex ?? 0;

      // Find the decoration with the next lower zIndex
      let nextLowerZIndex: number | undefined;
      let nextLowerId: DecorationId | undefined;

      for (const [id, dec] of prev) {
        if (id === decorationId) continue;
        const decZIndex = dec.zIndex ?? 0;
        if (decZIndex < currentZIndex) {
          if (nextLowerZIndex === undefined || decZIndex > nextLowerZIndex) {
            nextLowerZIndex = decZIndex;
            nextLowerId = id;
          }
        }
      }

      if (nextLowerId === undefined) {
        // Already at back, just decrement
        const next = new Map(prev);
        next.set(decorationId, { ...decoration, zIndex: currentZIndex - 1 } as Decoration);
        return next;
      }

      // Swap zIndex values
      const next = new Map(prev);
      const otherDecoration = prev.get(nextLowerId)!;
      next.set(decorationId, { ...decoration, zIndex: nextLowerZIndex } as Decoration);
      next.set(nextLowerId, { ...otherDecoration, zIndex: currentZIndex } as Decoration);
      return next;
    });
  }, []);

  // Set default decoration style
  const setDefaultDecorationStyle = useCallback((style: Partial<DecorationStyle>) => {
    setDefaultDecorationStyleState((prev) => ({ ...prev, ...style }));
  }, []);

  const restoreDecoration = useCallback((decorationId: DecorationId, decoration: Decoration) => {
    setDecorations((prev) => {
      const next = new Map(prev);
      next.set(decorationId, decoration);
      return next;
    });
  }, []);

  const replaceDecorations = useCallback((next: Map<DecorationId, Decoration>, nextId: number) => {
    setDecorations(next);
    setNextDecorationId(nextId);
    nextDecorationIdRef.current = nextId;
  }, []);

  const collection = useMemo<UseDecorationCollectionReturn>(
    () => ({
      decorations,
      nextDecorationId,
      addDecoration,
      removeDecoration,
      updateDecoration,
      updateDecorationStyle,
      bringDecorationToFront,
      sendDecorationToBack,
      bringDecorationForward,
      sendDecorationBackward,
      defaultDecorationStyle,
      setDefaultDecorationStyle,
    }),
    [
      decorations,
      nextDecorationId,
      addDecoration,
      removeDecoration,
      updateDecoration,
      updateDecorationStyle,
      bringDecorationToFront,
      sendDecorationToBack,
      bringDecorationForward,
      sendDecorationBackward,
      defaultDecorationStyle,
      setDefaultDecorationStyle,
    ]
  );

  return { collection, restoreDecoration, replaceDecorations };
}
