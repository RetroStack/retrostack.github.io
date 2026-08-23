/**
 * useDevicePlacement Hook
 *
 * Manages device placement interactions for the schematic editor.
 * Handles ghost preview, grid snapping, and placement completion.
 */

import { useCallback, useMemo, useEffect } from "react";
import type { Point, DeviceId } from "@/tools/logic/lib/types";
import { useSchematicInteraction } from "@/tools/logic/lib/SchematicContext";
import { getDeviceDefinition } from "@/tools/logic/lib/devices";

export interface UseDevicePlacementReturn {
  /** Whether currently placing a device */
  isPlacing: boolean;
  /** The device type being placed */
  deviceType: string | null;
  /** Preview position (snapped to grid) */
  previewPosition: Point | null;
  /** Device definition for preview */
  deviceDefinition: ReturnType<typeof getDeviceDefinition> | null;

  /** Start placing a device */
  startPlacement: (deviceType: string) => void;
  /** Update preview position as mouse moves */
  updatePreview: (position: Point) => void;
  /** Complete placement at current position */
  complete: (position: Point) => DeviceId | null;
  /** Cancel placement */
  cancel: () => void;
}

/**
 * Hook for managing device placement interactions
 */
export function useDevicePlacement(): UseDevicePlacementReturn {
  const { placementState, startDevicePlacement, updatePlacementPreview, completeDevicePlacement, cancelDevicePlacement } = useSchematicInteraction();

  // Get device definition for preview
  const deviceDefinition = useMemo(() => {
    if (!placementState.deviceType) return null;
    return getDeviceDefinition(placementState.deviceType);
  }, [placementState.deviceType]);

  // Handle escape key to cancel placement
  useEffect(() => {
    if (!placementState.isPlacing) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        cancelDevicePlacement();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [placementState.isPlacing, cancelDevicePlacement]);

  return useMemo(
    () => ({
      isPlacing: placementState.isPlacing,
      deviceType: placementState.deviceType,
      previewPosition: placementState.previewPosition,
      deviceDefinition,
      startPlacement: startDevicePlacement,
      updatePreview: updatePlacementPreview,
      complete: completeDevicePlacement,
      cancel: cancelDevicePlacement,
    }),
    [
      placementState.isPlacing,
      placementState.deviceType,
      placementState.previewPosition,
      deviceDefinition,
      startDevicePlacement,
      updatePlacementPreview,
      completeDevicePlacement,
      cancelDevicePlacement,
    ]
  );
}
