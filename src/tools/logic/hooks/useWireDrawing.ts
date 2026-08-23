/**
 * useWireDrawing Hook
 *
 * Manages wire drawing interactions for the schematic editor.
 * Provides state machine for wire creation from pin to pin or junction.
 */

import { useCallback, useMemo } from "react";
import type { Point, CompositePin, DeviceId, WireId, JunctionId, Junction, WireSegment } from "@/tools/logic/lib/types";
import { useSchematicRuntime, useSchematicDocument, useSchematicInteraction } from "@/tools/logic/lib/SchematicContext";
import {
  getPinAbsolutePosition,
  snapPointToGrid,
  distance,
  PIN_HIT_RADIUS,
  findNearestPointOnWire,
  isPointNearWire,
} from "@/tools/logic/lib/wire-utils";
import { getDeviceDefinition } from "@/tools/logic/lib/devices";
import { getEffectiveTransform } from "@/tools/logic/lib/transform-utils";

export interface UseWireDrawingReturn {
  /** Whether currently drawing a wire */
  isDrawing: boolean;
  /** The starting pin of the wire being drawn */
  startPin: CompositePin | null;
  /** The starting junction of the wire being drawn */
  startJunction: JunctionId | null;
  /** Preview points for the wire being drawn */
  previewPoints: Point[];

  /** Start drawing a wire from a pin */
  startFromPin: (pin: CompositePin) => void;
  /** Start drawing a wire from a junction */
  startFromJunction: (junction: Junction) => void;
  /** Start drawing a wire from a point (will find nearest pin or junction) */
  startFromPoint: (point: Point) => void;
  /** Update the wire preview as mouse moves */
  updatePreview: (currentPoint: Point) => void;
  /** Complete the wire at a pin */
  completeAtPin: (pin: CompositePin) => WireId | null;
  /** Complete the wire at a junction */
  completeAtJunction: (junction: Junction) => WireId | null;
  /**
   * Complete the wire at a point (smart completion):
   * 1. If near a pin -> connect to pin
   * 2. If near a junction -> connect to junction
   * 3. If near a wire -> create junction on wire and connect
   * 4. Otherwise -> create floating junction (dangling endpoint)
   */
  completeAtPoint: (point: Point) => WireId | null;
  /** Cancel the current wire drawing */
  cancel: () => void;

  /** Find the pin at a given point */
  findPinAtPoint: (point: Point) => CompositePin | null;
  /** Find the junction at a given point */
  findJunctionAtPoint: (point: Point) => Junction | null;
  /** Find the wire at a given point */
  findWireAtPoint: (point: Point) => WireSegment | null;
  /** Get the absolute position of a pin */
  getPinPosition: (pin: CompositePin) => Point | null;
}

/**
 * Hook for managing wire drawing interactions
 */
export function useWireDrawing(): UseWireDrawingReturn {
  const { runtime } = useSchematicRuntime();
  const { positions, wires, getJunctionAtPoint, createJunctionOnWire, addJunction } = useSchematicDocument();
  const { wireDrawState, startWireDraw, startWireDrawFromJunction, updateWirePreview, completeWireDraw, cancelWireDraw } = useSchematicInteraction();

  // Find pin at a given point
  const findPinAtPoint = useCallback(
    (point: Point): CompositePin | null => {
      const snapped = snapPointToGrid(point);

      for (const deviceId of runtime.runtime.getAllDevices()) {
        const position = positions.get(deviceId);
        if (!position) continue;

        const layout = runtime.runtime.getDeviceLayout(deviceId);
        if (!layout) continue;

        const transform = getEffectiveTransform(position.transform);

        for (const [pinName, pinDef] of Object.entries(layout.pins)) {
          const pinPos = getPinAbsolutePosition(
            position,
            layout.pins,
            pinName,
            layout.width,
            layout.height,
            transform
          );
          if (pinPos && distance(snapped, pinPos) <= PIN_HIT_RADIUS) {
            return { deviceId, pinName };
          }
        }
      }

      return null;
    },
    [positions, runtime.runtime]
  );

  // Find junction at a given point
  const findJunctionAtPoint = useCallback(
    (point: Point): Junction | null => {
      return getJunctionAtPoint(point);
    },
    [getJunctionAtPoint]
  );

  // Find wire at a given point
  const findWireAtPoint = useCallback(
    (point: Point): WireSegment | null => {
      for (const wire of wires.values()) {
        if (isPointNearWire(point, wire, PIN_HIT_RADIUS)) {
          return wire;
        }
      }
      return null;
    },
    [wires]
  );

  // Get absolute position of a pin
  const getPinPosition = useCallback(
    (pin: CompositePin): Point | null => {
      const position = positions.get(pin.deviceId);
      if (!position) return null;

      const layout = runtime.runtime.getDeviceLayout(pin.deviceId);
      if (!layout) return null;

      const transform = getEffectiveTransform(position.transform);

      return getPinAbsolutePosition(
        position,
        layout.pins,
        pin.pinName,
        layout.width,
        layout.height,
        transform
      );
    },
    [positions, runtime.runtime]
  );

  // Start drawing from a pin
  const startFromPin = useCallback(
    (pin: CompositePin) => {
      const pinPos = getPinPosition(pin);
      if (pinPos) {
        startWireDraw(pin, pinPos);
      }
    },
    [getPinPosition, startWireDraw]
  );

  // Start drawing from a junction
  const startFromJunction = useCallback(
    (junction: Junction) => {
      startWireDrawFromJunction(junction.id, junction.position);
    },
    [startWireDrawFromJunction]
  );

  // Start drawing from a point (finds nearest pin or junction)
  const startFromPoint = useCallback(
    (point: Point) => {
      // First check for pin
      const pin = findPinAtPoint(point);
      if (pin) {
        const pinPos = getPinPosition(pin);
        if (pinPos) {
          startWireDraw(pin, pinPos);
          return;
        }
      }

      // Then check for junction
      const junction = findJunctionAtPoint(point);
      if (junction) {
        startWireDrawFromJunction(junction.id, junction.position);
        return;
      }

      // Otherwise don't start (no valid start point)
    },
    [findPinAtPoint, findJunctionAtPoint, getPinPosition, startWireDraw, startWireDrawFromJunction]
  );

  // Complete at a pin
  const completeAtPin = useCallback(
    (pin: CompositePin): WireId | null => {
      const pinPos = getPinPosition(pin);
      if (pinPos) {
        return completeWireDraw(pin, pinPos, null);
      }
      return null;
    },
    [getPinPosition, completeWireDraw]
  );

  // Complete at a junction
  const completeAtJunction = useCallback(
    (junction: Junction): WireId | null => {
      return completeWireDraw(null, junction.position, junction.id);
    },
    [completeWireDraw]
  );

  // Complete at a point (smart completion)
  const completeAtPoint = useCallback(
    (point: Point): WireId | null => {
      // 1. Check for pin within hit radius
      const pin = findPinAtPoint(point);
      if (pin) {
        const pinPos = getPinPosition(pin);
        if (pinPos) {
          return completeWireDraw(pin, pinPos, null);
        }
      }

      // 2. Check for existing junction within hit radius
      const junction = findJunctionAtPoint(point);
      if (junction) {
        return completeWireDraw(null, junction.position, junction.id);
      }

      // 3. Check for existing wire within hit radius (create T-junction)
      const wire = findWireAtPoint(point);
      if (wire) {
        // Create a junction on the wire
        const result = createJunctionOnWire(point, wire.id);
        if (result) {
          return completeWireDraw(null, result.position, result.junctionId);
        }
      }

      // 4. Otherwise, create a floating junction (dangling wire endpoint)
      const snappedPoint = snapPointToGrid(point);
      const floatingJunctionId = addJunction(snappedPoint, []);
      return completeWireDraw(null, snappedPoint, floatingJunctionId);
    },
    [findPinAtPoint, findJunctionAtPoint, findWireAtPoint, getPinPosition, completeWireDraw, createJunctionOnWire, addJunction]
  );

  return useMemo(
    () => ({
      isDrawing: wireDrawState.isDrawing,
      startPin: wireDrawState.startPin,
      startJunction: wireDrawState.startJunction,
      previewPoints: wireDrawState.previewPoints,
      startFromPin,
      startFromJunction,
      startFromPoint,
      updatePreview: updateWirePreview,
      completeAtPin,
      completeAtJunction,
      completeAtPoint,
      cancel: cancelWireDraw,
      findPinAtPoint,
      findJunctionAtPoint,
      findWireAtPoint,
      getPinPosition,
    }),
    [
      wireDrawState.isDrawing,
      wireDrawState.startPin,
      wireDrawState.startJunction,
      wireDrawState.previewPoints,
      startFromPin,
      startFromJunction,
      startFromPoint,
      updateWirePreview,
      completeAtPin,
      completeAtJunction,
      completeAtPoint,
      cancelWireDraw,
      findPinAtPoint,
      findJunctionAtPoint,
      findWireAtPoint,
      getPinPosition,
    ]
  );
}
