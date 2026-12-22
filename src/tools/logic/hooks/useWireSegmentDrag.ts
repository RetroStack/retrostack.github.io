"use client";

/**
 * useWireSegmentDrag
 *
 * The drag of one horizontal or vertical segment of a wire. While the
 * segment moves, the wire is re-routed so its pin ends stay attached; on
 * release the path is simplified. Needs the wire map and its setter, the
 * device positions and runtime (to find pin positions) and `updateWirePoints`.
 */

import { useState, useCallback, useMemo, type Dispatch, type SetStateAction } from "react";
import type { DeviceId, DevicePosition, Point, WireId, WireSegment, WireSegmentDragState } from "@/tools/logic/lib/types";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import { getEffectiveTransform } from "@/tools/logic/lib/transform-utils";
import {
  distance,
  findClickedWireSegment,
  getPinAbsolutePosition,
  simplifyWirePathAfterDrag,
  snapPointToGrid,
  updateWirePointsOnDrag,
} from "@/tools/logic/lib/wire-utils";

/**
 * How far an end may be from its pin and still be on it. An end was put back
 * on its pin only past the pin's click radius, 8: one moved the 8 or less
 * from an off-grid pin to the next grid row stayed there, beside the pin.
 */
const OFF_PIN = 0.01;

export interface UseWireSegmentDragReturn {
  wireSegmentDragState: WireSegmentDragState;
  startWireSegmentDrag: (wireId: WireId, point: Point) => boolean;
  updateWireSegmentDrag: (point: Point) => void;
  completeWireSegmentDrag: () => void;
  cancelWireSegmentDrag: () => void;
  /** Ends the drag and touches no wire: for when the document was replaced under it. */
  releaseWireSegmentDrag: () => void;
}

export interface UseWireSegmentDragDeps {
  wires: Map<WireId, WireSegment>;
  setWires: Dispatch<SetStateAction<Map<WireId, WireSegment>>>;
  positions: Map<DeviceId, DevicePosition>;
  runtime: UseLogicRuntimeReturn;
  updateWirePoints: (wireId: WireId, points: Point[]) => void;
}

const IDLE: WireSegmentDragState = {
  isDragging: false,
  wireId: null,
  segmentIndex: -1,
  axis: null,
  originalPoints: [],
  dragStartPoint: null,
};

export function useWireSegmentDrag({ wires, setWires, positions, runtime, updateWirePoints }: UseWireSegmentDragDeps): UseWireSegmentDragReturn {
  const [wireSegmentDragState, setWireSegmentDragState] = useState<WireSegmentDragState>(IDLE);

  const startWireSegmentDrag = useCallback(
    (wireId: WireId, point: Point): boolean => {
      const wire = wires.get(wireId);
      if (!wire) return false;

      const segmentInfo = findClickedWireSegment(point, wire);
      if (!segmentInfo) return false;

      setWireSegmentDragState({
        isDragging: true,
        wireId,
        segmentIndex: segmentInfo.segmentIndex,
        axis: segmentInfo.axis,
        originalPoints: [...wire.points],
        dragStartPoint: snapPointToGrid(point),
      });

      return true;
    },
    [wires]
  );

  const updateWireSegmentDrag = useCallback(
    (point: Point) => {
      if (!wireSegmentDragState.isDragging || !wireSegmentDragState.wireId || !wireSegmentDragState.dragStartPoint) {
        return;
      }

      const wire = wires.get(wireSegmentDragState.wireId);
      if (!wire) return;

      const snappedPoint = snapPointToGrid(point);
      const dragDelta = {
        x: snappedPoint.x - wireSegmentDragState.dragStartPoint.x,
        y: snappedPoint.y - wireSegmentDragState.dragStartPoint.y,
      };

      let newPoints = updateWirePointsOnDrag(
        wireSegmentDragState.originalPoints,
        wireSegmentDragState.segmentIndex,
        wireSegmentDragState.axis!,
        dragDelta
      );

      // Extend wire at fromPin if endpoint moved away
      if (wire.fromPin) {
        const devicePos = positions.get(wire.fromPin.deviceId);
        const layout = runtime.runtime.getDeviceLayout(wire.fromPin.deviceId);
        if (devicePos && layout) {
          const transform = getEffectiveTransform(devicePos.transform);
          const pinPos = getPinAbsolutePosition(devicePos, layout.pins, wire.fromPin.pinName, layout.width, layout.height, transform);
          if (pinPos) {
            const endpointPos = newPoints[0];
            const dist = distance(endpointPos, pinPos);
            if (dist > OFF_PIN) {
              // Create orthogonal path from pin to current endpoint
              const dx = Math.abs(endpointPos.x - pinPos.x);
              const dy = Math.abs(endpointPos.y - pinPos.y);

              if (pinPos.x === endpointPos.x || pinPos.y === endpointPos.y) {
                newPoints = [pinPos, ...newPoints];
              } else if (dx >= dy) {
                const corner: Point = { x: endpointPos.x, y: pinPos.y };
                newPoints = [pinPos, corner, ...newPoints];
              } else {
                const corner: Point = { x: pinPos.x, y: endpointPos.y };
                newPoints = [pinPos, corner, ...newPoints];
              }
            }
          }
        }
      }

      // Extend wire at toPin if endpoint moved away
      if (wire.toPin) {
        const devicePos = positions.get(wire.toPin.deviceId);
        const layout = runtime.runtime.getDeviceLayout(wire.toPin.deviceId);
        if (devicePos && layout) {
          const transform = getEffectiveTransform(devicePos.transform);
          const pinPos = getPinAbsolutePosition(devicePos, layout.pins, wire.toPin.pinName, layout.width, layout.height, transform);
          if (pinPos) {
            const endpointPos = newPoints[newPoints.length - 1];
            const dist = distance(endpointPos, pinPos);
            if (dist > OFF_PIN) {
              // Create orthogonal path from current endpoint to pin
              const dx = Math.abs(pinPos.x - endpointPos.x);
              const dy = Math.abs(pinPos.y - endpointPos.y);

              if (pinPos.x === endpointPos.x || pinPos.y === endpointPos.y) {
                newPoints = [...newPoints, pinPos];
              } else if (dx >= dy) {
                const corner: Point = { x: pinPos.x, y: endpointPos.y };
                newPoints = [...newPoints, corner, pinPos];
              } else {
                const corner: Point = { x: endpointPos.x, y: pinPos.y };
                newPoints = [...newPoints, corner, pinPos];
              }
            }
          }
        }
      }

      updateWirePoints(wireSegmentDragState.wireId, newPoints);
    },
    [wireSegmentDragState, updateWirePoints, wires, positions, runtime]
  );

  const completeWireSegmentDrag = useCallback(() => {
    if (!wireSegmentDragState.isDragging || !wireSegmentDragState.wireId) {
      return;
    }

    const wire = wires.get(wireSegmentDragState.wireId);
    if (wire) {
      // Simplify the path to remove redundant points
      let currentPoints = simplifyWirePathAfterDrag(wire.points);
      let needsUpdate = currentPoints.length !== wire.points.length;

      // Check if fromPin endpoint has moved away from its pin - extend wire to keep connection
      if (wire.fromPin) {
        const devicePos = positions.get(wire.fromPin.deviceId);
        const layout = runtime.runtime.getDeviceLayout(wire.fromPin.deviceId);
        if (devicePos && layout) {
          const transform = getEffectiveTransform(devicePos.transform);
          const pinPos = getPinAbsolutePosition(devicePos, layout.pins, wire.fromPin.pinName, layout.width, layout.height, transform);
          if (pinPos) {
            const endpointPos = currentPoints[0];
            const dist = distance(endpointPos, pinPos);
            // If endpoint moved away from pin, extend wire to maintain connection
            if (dist > OFF_PIN) {
              // Create orthogonal path from pin to current endpoint
              const dx = Math.abs(endpointPos.x - pinPos.x);
              const dy = Math.abs(endpointPos.y - pinPos.y);

              if (pinPos.x === endpointPos.x || pinPos.y === endpointPos.y) {
                // Already aligned - just prepend the pin position
                currentPoints = [pinPos, ...currentPoints];
              } else if (dx >= dy) {
                // H then V: pin -> corner -> endpoint
                const corner: Point = { x: endpointPos.x, y: pinPos.y };
                currentPoints = [pinPos, corner, ...currentPoints];
              } else {
                // V then H: pin -> corner -> endpoint
                const corner: Point = { x: pinPos.x, y: endpointPos.y };
                currentPoints = [pinPos, corner, ...currentPoints];
              }
              needsUpdate = true;
            }
          }
        }
      }

      // Check if toPin endpoint has moved away from its pin - extend wire to keep connection
      if (wire.toPin) {
        const devicePos = positions.get(wire.toPin.deviceId);
        const layout = runtime.runtime.getDeviceLayout(wire.toPin.deviceId);
        if (devicePos && layout) {
          const transform = getEffectiveTransform(devicePos.transform);
          const pinPos = getPinAbsolutePosition(devicePos, layout.pins, wire.toPin.pinName, layout.width, layout.height, transform);
          if (pinPos) {
            const endpointPos = currentPoints[currentPoints.length - 1];
            const dist = distance(endpointPos, pinPos);
            // If endpoint moved away from pin, extend wire to maintain connection
            if (dist > OFF_PIN) {
              // Create orthogonal path from current endpoint to pin
              const dx = Math.abs(pinPos.x - endpointPos.x);
              const dy = Math.abs(pinPos.y - endpointPos.y);

              if (pinPos.x === endpointPos.x || pinPos.y === endpointPos.y) {
                // Already aligned - just append the pin position
                currentPoints = [...currentPoints, pinPos];
              } else if (dx >= dy) {
                // H then V: endpoint -> corner -> pin
                const corner: Point = { x: pinPos.x, y: endpointPos.y };
                currentPoints = [...currentPoints, corner, pinPos];
              } else {
                // V then H: endpoint -> corner -> pin
                const corner: Point = { x: endpointPos.x, y: pinPos.y };
                currentPoints = [...currentPoints, corner, pinPos];
              }
              needsUpdate = true;
            }
          }
        }
      }

      // Final simplification to remove any redundant points created
      const finalPoints = simplifyWirePathAfterDrag(currentPoints);

      // Apply updates if needed
      if (needsUpdate || finalPoints.length !== wire.points.length) {
        setWires((prev) => {
          const next = new Map(prev);
          next.set(wireSegmentDragState.wireId!, { ...wire, points: finalPoints });
          return next;
        });
      }
    }

    setWireSegmentDragState(IDLE);
  }, [wireSegmentDragState, wires, setWires, positions, runtime]);

  const cancelWireSegmentDrag = useCallback(() => {
    if (wireSegmentDragState.isDragging && wireSegmentDragState.wireId) {
      // Restore original points
      updateWirePoints(wireSegmentDragState.wireId, wireSegmentDragState.originalPoints);
    }

    setWireSegmentDragState(IDLE);
  }, [wireSegmentDragState, updateWirePoints]);

  const releaseWireSegmentDrag = useCallback(() => setWireSegmentDragState(IDLE), []);

  return useMemo<UseWireSegmentDragReturn>(
    () => ({ wireSegmentDragState, startWireSegmentDrag, updateWireSegmentDrag, completeWireSegmentDrag, cancelWireSegmentDrag, releaseWireSegmentDrag }),
    [wireSegmentDragState, startWireSegmentDrag, updateWireSegmentDrag, completeWireSegmentDrag, cancelWireSegmentDrag, releaseWireSegmentDrag]
  );
}
