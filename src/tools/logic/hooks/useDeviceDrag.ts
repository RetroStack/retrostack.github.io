/**
 * useDeviceDrag Hook
 *
 * Manages device drag-and-drop functionality with optional grid snapping.
 * Handles:
 * - Starting drag on mouse down
 * - Updating device position during drag
 * - Snapping to grid (configurable)
 * - Updating connected wires
 * - Canceling drag with escape
 */

import { useState, useCallback, useRef, useMemo } from "react";
import type { DeviceId, Point, WireSegment, WireId, DevicePosition } from "@/tools/logic/lib/types";
import { snapPointToGrid, GRID_SIZE, getPinAbsolutePosition, updateWireForDeviceMove } from "@/tools/logic/lib/wire-utils";
import { getDeviceDefinition, getInitialLayout, type DeviceLayout } from "@/tools/logic/lib/devices";
import { getEffectiveTransform } from "@/tools/logic/lib/transform-utils";

export interface DeviceDragState {
  /** Whether a device is currently being dragged */
  isDragging: boolean;
  /** ID of the device being dragged */
  draggedDeviceId: DeviceId | null;
  /** Offset from cursor to device origin when drag started */
  dragOffset: Point;
  /** Original position before drag started (for cancel) */
  originalPosition: Point | null;
}

export interface UseDeviceDragOptions {
  /** Grid size for snapping (default: 10, use 0 for free movement) */
  gridSize?: number;
  /** Enable/disable grid snapping (default: true) */
  snapToGrid?: boolean;
  /** Callback when device position changes during drag */
  onPositionChange?: (deviceId: DeviceId, position: Point) => void;
  /** Callback to get wires connected to a device */
  getWiresConnectedToDevice?: (deviceId: DeviceId) => WireSegment[];
  /** Callback to update wire points */
  onWireUpdate?: (wireId: WireId, points: Point[]) => void;
  /** Get device type for checking if it should snap to grid */
  getDeviceType?: (deviceId: DeviceId) => string | undefined;
  /** Get device position (including optional transform) */
  getDevicePosition?: (deviceId: DeviceId) => DevicePosition | undefined;
  /**
   * Layout of the registered device (LogicRuntime.getDeviceLayout). Without
   * it wires follow the definition's initial layout, which is wrong for a
   * device whose config added pins.
   */
  getDeviceLayout?: (deviceId: DeviceId) => DeviceLayout | undefined;
}

export interface UseDeviceDragReturn {
  /** Current drag state */
  state: DeviceDragState;
  /** Start dragging a device */
  startDrag: (deviceId: DeviceId, mousePosition: Point) => void;
  /** Update drag position (call on mouse move) */
  updateDrag: (mousePosition: Point, shiftKey?: boolean) => void;
  /** End the drag operation */
  endDrag: () => void;
  /** Cancel drag and revert to original position */
  cancelDrag: () => void;
  /** Check if a specific device is being dragged */
  isDraggingDevice: (deviceId: DeviceId) => boolean;
}

// Wire-related device types that don't snap to grid
const FREE_POSITIONING_TYPES = new Set([
  "BIDIRECTIONAL_WIRE",
  "WIRE_CROSS",
]);

/**
 * Hook for managing device drag-and-drop
 */
export function useDeviceDrag(options: UseDeviceDragOptions = {}): UseDeviceDragReturn {
  const {
    gridSize = GRID_SIZE,
    snapToGrid: snapToGridEnabled = true,
    onPositionChange,
    getWiresConnectedToDevice,
    onWireUpdate,
    getDeviceType,
    getDevicePosition,
    getDeviceLayout,
  } = options;

  const [state, setState] = useState<DeviceDragState>({
    isDragging: false,
    draggedDeviceId: null,
    dragOffset: { x: 0, y: 0 },
    originalPosition: null,
  });

  // Store original wire states for cancel
  const originalWiresRef = useRef<Map<WireId, Point[]>>(new Map());

  const startDrag = useCallback(
    (deviceId: DeviceId, mousePosition: Point) => {
      const position = getDevicePosition?.(deviceId);
      if (!position) return;

      // Calculate offset from cursor to device origin
      const offset = {
        x: mousePosition.x - position.x,
        y: mousePosition.y - position.y,
      };

      // Store original wire states
      originalWiresRef.current.clear();
      if (getWiresConnectedToDevice) {
        const connectedWires = getWiresConnectedToDevice(deviceId);
        for (const wire of connectedWires) {
          originalWiresRef.current.set(wire.id, [...wire.points]);
        }
      }

      setState({
        isDragging: true,
        draggedDeviceId: deviceId,
        dragOffset: offset,
        originalPosition: { ...position },
      });
    },
    [getDevicePosition, getWiresConnectedToDevice]
  );

  const updateDrag = useCallback(
    (mousePosition: Point, shiftKey = false) => {
      if (!state.isDragging || !state.draggedDeviceId) return;

      const deviceId = state.draggedDeviceId;
      const deviceType = getDeviceType?.(deviceId);
      const definition = deviceType ? getDeviceDefinition(deviceType) : undefined;

      // Calculate new position (accounting for drag offset)
      let newPosition = {
        x: mousePosition.x - state.dragOffset.x,
        y: mousePosition.y - state.dragOffset.y,
      };

      // Determine if this device should snap to grid
      const isFreePositioning = deviceType && FREE_POSITIONING_TYPES.has(deviceType);
      const shouldSnap = snapToGridEnabled && !shiftKey && !isFreePositioning;

      // Snap to grid if enabled
      if (shouldSnap && gridSize > 0) {
        newPosition = snapPointToGrid(newPosition, gridSize);
      }

      // Update device position
      onPositionChange?.(deviceId, newPosition);

      // Update connected wires
      if (getWiresConnectedToDevice && onWireUpdate && definition) {
        const connectedWires = getWiresConnectedToDevice(deviceId);
        // The live layout follows the device's config (a gate may have more
        // inputs than its initial layout); the initial layout is the fallback
        // for callers without a runtime. Config does not change during a drag.
        const layout = getDeviceLayout?.(deviceId) ?? getInitialLayout(definition);

        // Get the transform from the current device position (transform doesn't change during drag)
        const currentDevicePosition = getDevicePosition?.(deviceId);
        const transform = getEffectiveTransform(currentDevicePosition?.transform);

        for (const wire of connectedWires) {
          const isFromPin = wire.fromPin?.deviceId === deviceId;
          const isToPin = wire.toPin?.deviceId === deviceId;

          if (isFromPin && wire.fromPin) {
            // Get new pin position with transform
            const pinPos = getPinAbsolutePosition(
              newPosition,
              layout.pins,
              wire.fromPin.pinName,
              layout.width,
              layout.height,
              transform
            );
            if (pinPos) {
              const newPoints = updateWireForDeviceMove(wire, deviceId, pinPos, true);
              onWireUpdate(wire.id, newPoints);
            }
          } else if (isToPin && wire.toPin) {
            // Get new pin position with transform
            const pinPos = getPinAbsolutePosition(
              newPosition,
              layout.pins,
              wire.toPin.pinName,
              layout.width,
              layout.height,
              transform
            );
            if (pinPos) {
              const newPoints = updateWireForDeviceMove(wire, deviceId, pinPos, false);
              onWireUpdate(wire.id, newPoints);
            }
          }
        }
      }
    },
    [
      state.isDragging,
      state.draggedDeviceId,
      state.dragOffset,
      snapToGridEnabled,
      gridSize,
      onPositionChange,
      getDeviceType,
      getDevicePosition,
      getDeviceLayout,
      getWiresConnectedToDevice,
      onWireUpdate,
    ]
  );

  const endDrag = useCallback(() => {
    originalWiresRef.current.clear();
    setState({
      isDragging: false,
      draggedDeviceId: null,
      dragOffset: { x: 0, y: 0 },
      originalPosition: null,
    });
  }, []);

  const cancelDrag = useCallback(() => {
    if (!state.isDragging || !state.draggedDeviceId || !state.originalPosition) {
      endDrag();
      return;
    }

    // Revert device position
    onPositionChange?.(state.draggedDeviceId, state.originalPosition);

    // Revert wire positions
    if (onWireUpdate) {
      for (const [wireId, points] of originalWiresRef.current) {
        onWireUpdate(wireId, points);
      }
    }

    originalWiresRef.current.clear();
    setState({
      isDragging: false,
      draggedDeviceId: null,
      dragOffset: { x: 0, y: 0 },
      originalPosition: null,
    });
  }, [state.isDragging, state.draggedDeviceId, state.originalPosition, onPositionChange, onWireUpdate, endDrag]);

  const isDraggingDevice = useCallback(
    (deviceId: DeviceId) => state.isDragging && state.draggedDeviceId === deviceId,
    [state.isDragging, state.draggedDeviceId]
  );

  return useMemo(
    () => ({
      state,
      startDrag,
      updateDrag,
      endDrag,
      cancelDrag,
      isDraggingDevice,
    }),
    [state, startDrag, updateDrag, endDrag, cancelDrag, isDraggingDevice]
  );
}
