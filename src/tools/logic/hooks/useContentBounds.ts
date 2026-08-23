"use client";

/**
 * useContentBounds
 *
 * The box around everything on the current schematic, computed on demand
 * from the schematic context. Fit-to-content and export both frame the
 * schematic with it, so the two can never disagree about what "everything"
 * means.
 */

import { useCallback } from "react";
import { useSchematicRuntime, useSchematicDocument } from "@/tools/logic/lib/SchematicContext";
import { computeContentBounds, type Bounds } from "@/tools/logic/lib/content-bounds";
import { JUNCTION_RADIUS } from "@/tools/logic/components/Junction";
import type { DeviceBoundsLayout } from "@/tools/logic/lib/transform-utils";
import type { DevicePosition } from "@/tools/logic/lib/types";

export function useContentBounds(): () => Bounds | null {
  const { runtime } = useSchematicRuntime();
  const { positions, wires, junctions, decorations } = useSchematicDocument();

  return useCallback(() => {
    const devices: Array<{ position: DevicePosition; layout: DeviceBoundsLayout }> = [];
    for (const [deviceId, position] of positions) {
      const layout = runtime.runtime.getDeviceLayout(deviceId);
      if (layout) devices.push({ position, layout });
    }
    return computeContentBounds({
      devices,
      wires: wires.values(),
      junctions: junctions.values(),
      junctionRadius: JUNCTION_RADIUS,
      decorations: decorations.values(),
    });
  }, [positions, runtime, wires, junctions, decorations]);
}
