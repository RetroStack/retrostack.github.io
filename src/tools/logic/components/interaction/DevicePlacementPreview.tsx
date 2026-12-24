"use client";

/**
 * DevicePlacementPreview Component
 *
 * Shows a preview of a device being placed at 50% opacity.
 */

import { memo } from "react";
import type { Point, DeviceId } from "@/tools/logic/lib/types";
import { getDeviceBoundsWithPins } from "@/tools/logic/lib/wire-utils";
import { getDeviceDefinition, getInitialLayout } from "@/tools/logic/lib/devices/index";
import type { DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";

export interface DevicePlacementPreviewProps {
  deviceType: string;
  position: Point;
}

function DevicePlacementPreviewComponent({
  deviceType,
  position,
}: DevicePlacementPreviewProps) {
  const definition = getDeviceDefinition(deviceType);
  if (!definition) return null;

  const Component = definition.Component as React.ComponentType<DeviceComponentProps>;

  // A device being placed has no runtime record yet: preview its initial layout
  const layout = getInitialLayout(definition);

  // Nothing on its pins yet, and the config it will be placed with: the
  // frame is sized from that config, and the device was drawn from an empty
  // one, so a part whose drawing falls back to other values did not fit it.
  const emptyContext = {
    input: new Map(),
    output: new Map(),
    state: new Map(),
    config: new Map(Object.entries(definition.getInitialConfig?.() ?? {})),
    pinConfig: new Map(),
  };

  // Calculate bounds including pins (consistent with selection highlight)
  const bounds = getDeviceBoundsWithPins(position, layout.width, layout.height, layout.pins);
  const padding = 2;

  return (
    <g style={{ pointerEvents: "none", opacity: 0.5 }}>
      {/* Render actual device component */}
      <Component
        x={position.x}
        y={position.y}
        mode="edit"
        deviceId={"D-preview" as unknown as DeviceId}
        context={emptyContext}
        onConfigChange={() => {}}
        onClick={() => {}}
      />
      {/* Dashed border highlight */}
      <rect
        x={bounds.minX - padding}
        y={bounds.minY - padding}
        width={bounds.maxX - bounds.minX + padding * 2}
        height={bounds.maxY - bounds.minY + padding * 2}
        fill="none"
        stroke="var(--retro-cyan)"
        strokeWidth={2}
        strokeDasharray="4 4"
      />
    </g>
  );
}

export const DevicePlacementPreview = memo(DevicePlacementPreviewComponent);
DevicePlacementPreview.displayName = "DevicePlacementPreview";
