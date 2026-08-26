"use client";

/**
 * useSelectionTransforms
 *
 * Rotate and flip the selection - devices through their transform (with
 * the wires on their pins re-attached), decorations through their own
 * rotation and flip flags. Needs the selection, positions, wires and
 * runtime, the decorations and their updater, the wire-point updater and
 * the device transform accessors.
 */

import { useCallback, useMemo } from "react";
import type { Decoration, DecorationId, DeviceId, DevicePosition, DeviceTransform, Point, RotationAngle, SelectionTarget, WireId, WireSegment } from "@/tools/logic/lib/types";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import { flipTransformH, flipTransformV, rotateTransform } from "@/tools/logic/lib/transform-utils";
import { reattachWiresToDevice } from "@/tools/logic/lib/reattach-wires";

export interface UseSelectionTransformsReturn {
  rotateSelected: (direction: "cw" | "ccw") => void;
  flipSelected: (axis: "horizontal" | "vertical") => void;
}

export interface UseSelectionTransformsDeps {
  selection: SelectionTarget;
  positions: Map<DeviceId, DevicePosition>;
  wires: Map<WireId, WireSegment>;
  runtime: UseLogicRuntimeReturn;
  decorations: Map<DecorationId, Decoration>;
  updateDecoration: (decorationId: DecorationId, updates: Partial<Decoration>) => void;
  updateWirePoints: (wireId: WireId, points: Point[]) => void;
  getDeviceTransform: (deviceId: DeviceId) => DeviceTransform;
  setDeviceTransform: (deviceId: DeviceId, transform: DeviceTransform) => void;
}

export function useSelectionTransforms({
  selection,
  positions,
  wires,
  runtime,
  decorations,
  updateDecoration,
  updateWirePoints,
  getDeviceTransform,
  setDeviceTransform,
}: UseSelectionTransformsDeps): UseSelectionTransformsReturn {
  /**
   * Put a device's wires back on its pins after it has been rotated or flipped.
   *
   * Takes the new transform explicitly rather than reading it back from state,
   * which has not been committed yet at this point.
   *
   * This used to move only the endpoint — `points[0] = pinPos` — and leave the
   * intermediate points where they were, so a rotated device left its wires
   * running diagonally across the sheet. Reshaping the whole path is what
   * dragging has always done.
   */
  const updateWiresForDeviceTransform = useCallback((deviceId: DeviceId, newTransform: DeviceTransform) => {
    const position = positions.get(deviceId);
    if (!position) return;

    reattachWiresToDevice({
      deviceId,
      position,
      layout: runtime.runtime.getDeviceLayout(deviceId),
      transform: newTransform,
      wires: [...wires.values()].filter(
        (wire) => wire.fromPin?.deviceId === deviceId || wire.toPin?.deviceId === deviceId,
      ),
      onWireUpdate: updateWirePoints,
    });
  }, [runtime, positions, wires, updateWirePoints]);

  const rotateSelected = useCallback((direction: "cw" | "ccw") => {
    const delta = direction === "cw" ? 90 : -90;

    // Handle single device selection
    if (selection?.type === "device") {
      const currentTransform = getDeviceTransform(selection.deviceId);
      const newTransform = rotateTransform(currentTransform, direction);
      setDeviceTransform(selection.deviceId, newTransform);
      updateWiresForDeviceTransform(selection.deviceId, newTransform);
    }
    // Handle single decoration selection
    else if (selection?.type === "decoration") {
      const decoration = decorations.get(selection.decorationId);
      if (decoration) {
        const currentRotation = decoration.rotation ?? 0;
        const newRotation = ((currentRotation + delta + 360) % 360) as RotationAngle;
        updateDecoration(selection.decorationId, { rotation: newRotation });
      }
    }
    // Handle multi-selection
    else if (selection?.type === "multi") {
      // Rotate devices
      for (const deviceId of selection.deviceIds) {
        const currentTransform = getDeviceTransform(deviceId);
        const newTransform = rotateTransform(currentTransform, direction);
        setDeviceTransform(deviceId, newTransform);
        updateWiresForDeviceTransform(deviceId, newTransform);
      }
      // Rotate decorations
      if (selection.decorationIds) {
        for (const decorationId of selection.decorationIds) {
          const decoration = decorations.get(decorationId);
          if (decoration) {
            const currentRotation = decoration.rotation ?? 0;
            const newRotation = ((currentRotation + delta + 360) % 360) as RotationAngle;
            updateDecoration(decorationId, { rotation: newRotation });
          }
        }
      }
    }
  }, [selection, decorations, updateDecoration, getDeviceTransform, setDeviceTransform, updateWiresForDeviceTransform]);

  // ============================================================================
  // Flip Function (Devices and Decorations)
  // ============================================================================

  const flipSelected = useCallback((axis: "horizontal" | "vertical") => {
    // Get all selected devices and decorations
    const selectedDeviceIds: DeviceId[] = [];
    const selectedDecorationIds: DecorationId[] = [];

    if (selection?.type === "device") {
      selectedDeviceIds.push(selection.deviceId);
    } else if (selection?.type === "decoration") {
      selectedDecorationIds.push(selection.decorationId);
    } else if (selection?.type === "multi") {
      selectedDeviceIds.push(...selection.deviceIds);
      if (selection.decorationIds) {
        selectedDecorationIds.push(...selection.decorationIds);
      }
    }

    // Flip devices
    for (const deviceId of selectedDeviceIds) {
      const currentTransform = getDeviceTransform(deviceId);
      const newTransform = axis === "horizontal"
        ? flipTransformH(currentTransform)
        : flipTransformV(currentTransform);
      setDeviceTransform(deviceId, newTransform);
      updateWiresForDeviceTransform(deviceId, newTransform);
    }

    // Flip decorations
    for (const decorationId of selectedDecorationIds) {
      const decoration = decorations.get(decorationId);
      if (!decoration) continue;

      if (axis === "horizontal") {
        updateDecoration(decorationId, { flipH: !decoration.flipH });
      } else {
        updateDecoration(decorationId, { flipV: !decoration.flipV });
      }
    }
  }, [selection, decorations, updateDecoration, getDeviceTransform, setDeviceTransform, updateWiresForDeviceTransform]);

  return useMemo<UseSelectionTransformsReturn>(() => ({ rotateSelected, flipSelected }), [rotateSelected, flipSelected]);
}
