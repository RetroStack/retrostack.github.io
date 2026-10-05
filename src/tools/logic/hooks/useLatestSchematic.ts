/**
 * Every schematic slice, and the canvas's own gesture hooks, as of the last
 * render: what an agent tool reads between the steps of one call, after
 * each step's commit has rendered.
 *
 * @module tools/logic/hooks/useLatestSchematic
 */

import { useLayoutEffect, useRef } from "react";
import { useDeviceDrag } from "@/tools/logic/hooks/useDeviceDrag";
import { useWireDrawing } from "@/tools/logic/hooks/useWireDrawing";
import {
  useSchematicActions,
  useSchematicDebug,
  useSchematicDocument,
  useSchematicFile,
  useSchematicInteraction,
  useSchematicMode,
  useSchematicRuntime,
  useSchematicSelection,
} from "@/tools/logic/lib/SchematicContext";

export function useLatestSchematic() {
  const mode = useSchematicMode();
  const runtime = useSchematicRuntime();
  const document = useSchematicDocument();
  const selection = useSchematicSelection();
  const interaction = useSchematicInteraction();
  const actions = useSchematicActions();
  const debug = useSchematicDebug();
  const file = useSchematicFile();
  const wireDrawing = useWireDrawing();
  // Configured as the canvas configures its own, so a device an agent moves
  // takes its wires with it the same way.
  const deviceDrag = useDeviceDrag({
    onPositionChange: document.setDevicePosition,
    getWiresConnectedToDevice: document.getWiresConnectedToDevice,
    onWireUpdate: document.updateWirePoints,
    getDeviceType: (deviceId) => runtime.runtime.runtime.getDevice(deviceId)?.type,
    getDevicePosition: (deviceId) => document.positions.get(deviceId),
    getDeviceLayout: (deviceId) => runtime.runtime.runtime.getDeviceLayout(deviceId),
  });

  const current = { mode, runtime, document, selection, interaction, actions, debug, file, wireDrawing, deviceDrag };
  const latest = useRef(current);
  useLayoutEffect(() => {
    latest.current = current;
  });
  return latest;
}

export type LatestSchematic = ReturnType<typeof useLatestSchematic>["current"];
