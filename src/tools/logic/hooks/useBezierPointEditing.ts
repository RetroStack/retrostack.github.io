"use client";

/**
 * useBezierPointEditing
 *
 * Adding an anchor to a bezier decoration where the user clicked (splitting
 * that segment with de Casteljau so the curve keeps its shape) and removing
 * an interior anchor (merging its two segments). Needs the decorations and
 * their updater, and the bezier edit mode setter to leave "remove" mode
 * when a curve is back to two points.
 */

import { useCallback, useMemo } from "react";
import type { BezierControlPointPair, BezierDecoration, BezierEditMode, Decoration, DecorationId, Point } from "@/tools/logic/lib/types";

export interface UseBezierPointEditingReturn {
  addBezierPoint: (decorationId: DecorationId, clickPoint: Point) => void;
  removeBezierPoint: (decorationId: DecorationId, pointIndex: number) => void;
}

export interface UseBezierPointEditingDeps {
  decorations: Map<DecorationId, Decoration>;
  updateDecoration: (decorationId: DecorationId, updates: Partial<Decoration>) => void;
  setBezierEditMode: (mode: BezierEditMode) => void;
}

// Linear interpolation between two points
function lerp(p0: Point, p1: Point, t: number): Point {
  return {
    x: p0.x + (p1.x - p0.x) * t,
    y: p0.y + (p1.y - p0.y) * t,
  };
}

// A point on a cubic bezier curve at parameter t
function bezierPoint(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const mt3 = mt2 * mt;
  const t2 = t * t;
  const t3 = t2 * t;

  return {
    x: mt3 * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t3 * p3.x,
    y: mt3 * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t3 * p3.y,
  };
}

/** The curve in its multi-segment form (a two-point curve is one segment). */
function segmentsOf(bezier: BezierDecoration): { points: Point[]; controlPoints: BezierControlPointPair[] } {
  const points: Point[] = bezier.points && bezier.points.length >= 2 ? [...bezier.points] : [bezier.start, bezier.end];
  const controlPoints: BezierControlPointPair[] =
    bezier.controlPoints && bezier.controlPoints.length > 0
      ? bezier.controlPoints.map((cp) => ({ cp1: { ...cp.cp1 }, cp2: { ...cp.cp2 } }))
      : [{ cp1: { ...bezier.controlPoint1 }, cp2: { ...bezier.controlPoint2 } }];
  return { points, controlPoints };
}

export function useBezierPointEditing({ decorations, updateDecoration, setBezierEditMode }: UseBezierPointEditingDeps): UseBezierPointEditingReturn {
  /**
   * Add a point to a bezier curve at a specific position along the curve
   * @param decorationId The bezier decoration to modify
   * @param clickPoint The point where the user clicked (used to determine which segment to split)
   */
  const addBezierPoint = useCallback(
    (decorationId: DecorationId, clickPoint: Point) => {
      const decoration = decorations.get(decorationId);
      if (!decoration || decoration.type !== "bezier") return;

      const { points, controlPoints } = segmentsOf(decoration);

      // Find the segment and the parameter t closest to the click
      let closestSegmentIndex = 0;
      let closestT = 0.5;
      let minDistance = Infinity;

      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i];
        const p3 = points[i + 1];
        const cp = controlPoints[i];
        const p1 = cp.cp1;
        const p2 = cp.cp2;

        for (let t = 0; t <= 1; t += 0.02) {
          const pt = bezierPoint(p0, p1, p2, p3, t);
          const dist = Math.sqrt(Math.pow(pt.x - clickPoint.x, 2) + Math.pow(pt.y - clickPoint.y, 2));
          if (dist < minDistance) {
            minDistance = dist;
            closestSegmentIndex = i;
            closestT = t;
          }
        }
      }

      // Split that segment at t (de Casteljau), keeping the curve's shape
      const p0 = points[closestSegmentIndex];
      const p3 = points[closestSegmentIndex + 1];
      const origCp = controlPoints[closestSegmentIndex];
      const p1 = origCp.cp1;
      const p2 = origCp.cp2;

      const q0 = lerp(p0, p1, closestT);
      const q1 = lerp(p1, p2, closestT);
      const q2 = lerp(p2, p3, closestT);
      const r0 = lerp(q0, q1, closestT);
      const r1 = lerp(q1, q2, closestT);
      const newPoint = lerp(r0, r1, closestT);

      points.splice(closestSegmentIndex + 1, 0, newPoint);

      const newCp1: BezierControlPointPair = { cp1: q0, cp2: r0 };
      const newCp2: BezierControlPointPair = { cp1: r1, cp2: q2 };
      controlPoints.splice(closestSegmentIndex, 1, newCp1, newCp2);

      updateDecoration(decorationId, {
        points,
        controlPoints,
        start: points[0],
        end: points[points.length - 1],
        controlPoint1: controlPoints[0].cp1,
        controlPoint2: controlPoints[0].cp2,
      });
    },
    [decorations, updateDecoration]
  );

  /**
   * Remove an interior point from a bezier curve, merging its two segments
   * @param decorationId The bezier decoration to modify
   * @param pointIndex The index of the point to remove (never the first or last)
   */
  const removeBezierPoint = useCallback(
    (decorationId: DecorationId, pointIndex: number) => {
      const decoration = decorations.get(decorationId);
      if (!decoration || decoration.type !== "bezier") return;

      const { points, controlPoints } = segmentsOf(decoration);

      if (pointIndex <= 0 || pointIndex >= points.length - 1 || points.length < 3) return;

      const leftCp = controlPoints[pointIndex - 1];
      const rightCp = controlPoints[pointIndex];

      const mergedCp: BezierControlPointPair = {
        cp1: leftCp.cp1,
        cp2: rightCp.cp2,
      };

      points.splice(pointIndex, 1);

      controlPoints.splice(pointIndex - 1, 2, mergedCp);

      updateDecoration(decorationId, {
        points,
        controlPoints,
        start: points[0],
        end: points[points.length - 1],
        controlPoint1: controlPoints[0].cp1,
        controlPoint2: controlPoints[0].cp2,
      });

      if (points.length <= 2) {
        setBezierEditMode("normal");
      }
    },
    [decorations, updateDecoration, setBezierEditMode]
  );

  return useMemo<UseBezierPointEditingReturn>(() => ({ addBezierPoint, removeBezierPoint }), [addBezierPoint, removeBezierPoint]);
}
