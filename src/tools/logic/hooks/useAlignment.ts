"use client";

/**
 * useAlignment
 *
 * Align and distribute the items of a multi-selection - devices and
 * decorations together - by their bounding boxes. Needs the selection, the
 * device positions and runtime (for device layouts), the decorations, and
 * the two movers.
 */

import { useCallback, useMemo } from "react";
import type { Decoration, DecorationId, DeviceId, DevicePosition, Point, SelectionTarget, WireId, WireSegment } from "@/tools/logic/lib/types";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import { getDecorationBounds, translateDecoration } from "@/tools/logic/lib/decoration-geometry";
import { reattachWiresToDevice } from "@/tools/logic/lib/reattach-wires";

export interface UseAlignmentReturn {
  alignSelected: (alignment: "left" | "center" | "right" | "top" | "middle" | "bottom") => void;
  distributeSelected: (axis: "horizontal" | "vertical") => void;
}

export interface UseAlignmentDeps {
  selection: SelectionTarget;
  positions: Map<DeviceId, DevicePosition>;
  runtime: UseLogicRuntimeReturn;
  decorations: Map<DecorationId, Decoration>;
  setDevicePosition: (deviceId: DeviceId, position: Point) => void;
  updateDecoration: (decorationId: DecorationId, updates: Partial<Decoration>) => void;
  /** The wires touching a device, so aligning can take them along. */
  getWiresConnectedToDevice: (deviceId: DeviceId) => WireSegment[];
  updateWirePoints: (wireId: WireId, points: Point[]) => void;
}

export function useAlignment({ selection, positions, runtime, decorations, setDevicePosition, updateDecoration, getWiresConnectedToDevice, updateWirePoints }: UseAlignmentDeps): UseAlignmentReturn {
  /**
   * Move a device and bring its wires with it.
   *
   * Align and Distribute used to call `setDevicePosition` alone. Dragging the
   * same device re-routes its wires; these did not, so the wires stayed exactly
   * where they were while the devices moved out from under them. The logical
   * connections survive, so the simulation stays correct and the status bar
   * still says "No issues" — only the drawing is wrong, which is the hardest
   * kind of wrong to notice.
   */
  const moveDevice = useCallback(
    (deviceId: DeviceId, position: Point) => {
      setDevicePosition(deviceId, position);
      reattachWiresToDevice({
        deviceId,
        position,
        layout: runtime.runtime.getDeviceLayout(deviceId),
        transform: positions.get(deviceId)?.transform,
        wires: getWiresConnectedToDevice(deviceId),
        onWireUpdate: updateWirePoints,
      });
    },
    [setDevicePosition, runtime, positions, getWiresConnectedToDevice, updateWirePoints]
  );

  // Move a decoration so its bounding box's top-left lands on a point
  const moveDecorationTo = useCallback(
    (decorationId: DecorationId, newTopLeft: Point) => {
      const decoration = decorations.get(decorationId);
      if (!decoration) return;

      const currentBox = getDecorationBounds(decoration);
      updateDecoration(decorationId, translateDecoration(decoration, newTopLeft.x - currentBox.x, newTopLeft.y - currentBox.y));
    },
    [decorations, updateDecoration]
  );

  const alignSelected = useCallback((alignment: "left" | "center" | "right" | "top" | "middle" | "bottom") => {
    if (selection?.type !== "multi") return;
    const { deviceIds, decorationIds = [] } = selection;
    if (deviceIds.length + decorationIds.length < 2) return;

    // Collect bounding boxes
    type BoundingBox = { id: string; type: "device" | "decoration"; x: number; y: number; width: number; height: number };
    const boxes: BoundingBox[] = [];

    // Get device bounding boxes
    for (const deviceId of deviceIds) {
      const pos = positions.get(deviceId);
      if (!pos) continue;
      const layout = runtime.runtime.getDeviceLayout(deviceId);
      if (!layout) continue;
      boxes.push({
        id: deviceId,
        type: "device",
        x: pos.x,
        y: pos.y,
        width: layout.width,
        height: layout.height,
      });
    }

    // Get decoration bounding boxes
    for (const decorationId of decorationIds) {
      const decoration = decorations.get(decorationId);
      if (!decoration) continue;
      const box = getDecorationBounds(decoration);
      boxes.push({
        id: decorationId,
        type: "decoration",
        ...box,
      });
    }

    if (boxes.length < 2) return;

    // Calculate alignment target
    let targetValue: number;
    switch (alignment) {
      case "left":
        targetValue = Math.min(...boxes.map(b => b.x));
        break;
      case "right":
        targetValue = Math.max(...boxes.map(b => b.x + b.width));
        break;
      case "center":
        const minX = Math.min(...boxes.map(b => b.x));
        const maxX = Math.max(...boxes.map(b => b.x + b.width));
        targetValue = (minX + maxX) / 2;
        break;
      case "top":
        targetValue = Math.min(...boxes.map(b => b.y));
        break;
      case "bottom":
        targetValue = Math.max(...boxes.map(b => b.y + b.height));
        break;
      case "middle":
        const minY = Math.min(...boxes.map(b => b.y));
        const maxY = Math.max(...boxes.map(b => b.y + b.height));
        targetValue = (minY + maxY) / 2;
        break;
    }

    // Apply alignment
    for (const box of boxes) {
      let newX = box.x;
      let newY = box.y;

      switch (alignment) {
        case "left":
          newX = targetValue;
          break;
        case "right":
          newX = targetValue - box.width;
          break;
        case "center":
          newX = targetValue - box.width / 2;
          break;
        case "top":
          newY = targetValue;
          break;
        case "bottom":
          newY = targetValue - box.height;
          break;
        case "middle":
          newY = targetValue - box.height / 2;
          break;
      }

      // Snap to grid
      newX = Math.round(newX / 10) * 10;
      newY = Math.round(newY / 10) * 10;

      if (box.type === "device") {
        moveDevice(box.id as DeviceId, { x: newX, y: newY });
      } else {
        moveDecorationTo(box.id as DecorationId, { x: newX, y: newY });
      }
    }
  }, [selection, positions, runtime, decorations, moveDevice, moveDecorationTo]);

  const distributeSelected = useCallback((axis: "horizontal" | "vertical") => {
    if (selection?.type !== "multi") return;
    const { deviceIds, decorationIds = [] } = selection;
    if (deviceIds.length + decorationIds.length < 3) return;

    // Collect bounding boxes with position info
    type BoundingBox = { id: string; type: "device" | "decoration"; x: number; y: number; width: number; height: number };
    const boxes: BoundingBox[] = [];

    for (const deviceId of deviceIds) {
      const pos = positions.get(deviceId);
      if (!pos) continue;
      const layout = runtime.runtime.getDeviceLayout(deviceId);
      if (!layout) continue;
      boxes.push({
        id: deviceId,
        type: "device",
        x: pos.x,
        y: pos.y,
        width: layout.width,
        height: layout.height,
      });
    }

    for (const decorationId of decorationIds) {
      const decoration = decorations.get(decorationId);
      if (!decoration) continue;
      const box = getDecorationBounds(decoration);
      boxes.push({
        id: decorationId,
        type: "decoration",
        ...box,
      });
    }

    if (boxes.length < 3) return;

    // Sort by position on the axis
    if (axis === "horizontal") {
      boxes.sort((a, b) => a.x - b.x);
    } else {
      boxes.sort((a, b) => a.y - b.y);
    }

    // Calculate total span and spacing
    const first = boxes[0];
    const last = boxes[boxes.length - 1];
    const totalItems = boxes.length;

    if (axis === "horizontal") {
      const startX = first.x;
      const endX = last.x;
      const totalWidth = boxes.reduce((sum, b) => sum + b.width, 0);
      const availableSpace = endX - startX + last.width - totalWidth;
      const gap = availableSpace / (totalItems - 1);

      let currentX = startX;
      for (const box of boxes) {
        const newX = Math.round(currentX / 10) * 10;
        if (box.type === "device") {
          moveDevice(box.id as DeviceId, { x: newX, y: box.y });
        } else {
          moveDecorationTo(box.id as DecorationId, { x: newX, y: box.y });
        }
        currentX += box.width + gap;
      }
    } else {
      const startY = first.y;
      const endY = last.y;
      const totalHeight = boxes.reduce((sum, b) => sum + b.height, 0);
      const availableSpace = endY - startY + last.height - totalHeight;
      const gap = availableSpace / (totalItems - 1);

      let currentY = startY;
      for (const box of boxes) {
        const newY = Math.round(currentY / 10) * 10;
        if (box.type === "device") {
          moveDevice(box.id as DeviceId, { x: box.x, y: newY });
        } else {
          moveDecorationTo(box.id as DecorationId, { x: box.x, y: newY });
        }
        currentY += box.height + gap;
      }
    }
  }, [selection, positions, runtime, decorations, moveDevice, moveDecorationTo]);

  return useMemo<UseAlignmentReturn>(() => ({ alignSelected, distributeSelected }), [alignSelected, distributeSelected]);
}
