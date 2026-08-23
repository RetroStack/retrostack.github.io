"use client";

/**
 * WiresLayer Component
 *
 * Renders all wire segments and junctions in the schematic.
 * Handles wire/junction selection and signal value lookups.
 * Supports bus wires with thicker rendering and slash indicators.
 */

import { memo, useCallback, useMemo } from "react";
import type {
  WireId,
  JunctionId,
  WireSegment as WireSegmentType,
  Junction as JunctionType,
  LogicValue,
  SignalValue,
} from "@/tools/logic/lib/types";
import { isBusValue, getPinWidth, isPinBus } from "@/tools/logic/lib/types";
import { WireSegment } from "@/tools/logic/components/WireSegment";
import { Junction } from "@/tools/logic/components/Junction";
import { useSchematicMode, useSchematicRuntime, useSchematicDocument, useSchematicSelection, useSchematicInteraction } from "@/tools/logic/lib/SchematicContext";
import { useRuntimeStatus, selectSignalVersion } from "@/tools/logic/hooks/useRuntimeStatus";

export interface WiresLayerProps {
  onWireClick?: (wireId: WireId) => void;
  onWireMouseDown?: (wireId: WireId, e: React.MouseEvent) => void;
  onJunctionClick?: (junctionId: JunctionId) => void;
}

/**
 * WiresLayer component
 */
function WiresLayerComponent({ onWireClick, onWireMouseDown, onJunctionClick }: WiresLayerProps) {
  const { mode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  const { wires, junctions } = useSchematicDocument();
  const { selection, setSelection } = useSchematicSelection();
  const { wireDrawState } = useSchematicInteraction();
  // The wire and junction colours below read live pin values straight from
  // the runtime, which the schematic context does not carry: subscribe so a
  // tick (or a stepped propagation level) re-renders this layer.
  useRuntimeStatus(runtime.status, selectSignalVersion);

  // Handle wire click
  const handleWireClick = useCallback(
    (wireId: WireId) => {
      if (mode === "edit") {
        setSelection({ type: "wire", wireId });
        onWireClick?.(wireId);
      }
    },
    [mode, setSelection, onWireClick]
  );

  // Handle wire mouse down (for segment dragging)
  const handleWireMouseDown = useCallback(
    (wireId: WireId, e: React.MouseEvent) => {
      if (mode === "edit") {
        onWireMouseDown?.(wireId, e);
      }
    },
    [mode, onWireMouseDown]
  );

  // Handle junction click
  const handleJunctionClick = useCallback(
    (junctionId: JunctionId) => {
      if (mode === "edit") {
        setSelection({ type: "junction", junctionId });
        onJunctionClick?.(junctionId);
      }
    },
    [mode, setSelection, onJunctionClick]
  );

  // Get signal value for a wire based on its source pin
  const getWireSignalValue = useCallback(
    (wire: WireSegmentType): SignalValue => {
      if (!wire.fromPin) return null;

      const device = runtime.runtime.getDevice(wire.fromPin.deviceId);
      if (!device) return null;

      // Get the output value from the source pin
      return device.context.output.get(wire.fromPin.pinName) ?? null;
    },
    [runtime.runtime]
  );

  // Check if a wire is a bus wire based on its source pin
  const getWireBusInfo = useCallback(
    (wire: WireSegmentType): { isBus: boolean; busWidth: number } => {
      if (!wire.fromPin) return { isBus: false, busWidth: 1 };

      const layout = runtime.runtime.getDeviceLayout(wire.fromPin.deviceId);
      if (!layout) return { isBus: false, busWidth: 1 };

      const pinDef = layout.pins[wire.fromPin.pinName];

      if (!pinDef) return { isBus: false, busWidth: 1 };

      const busWidth = getPinWidth(pinDef.width);
      return {
        isBus: isPinBus(pinDef.width),
        busWidth,
      };
    },
    [runtime.runtime]
  );

  // Get signal value for a junction based on connected wires
  const getJunctionSignalValue = useCallback(
    (junction: JunctionType): SignalValue => {
      // Find first wire with a known signal value
      for (const wireId of junction.wireIds) {
        const wire = wires.get(wireId);
        if (wire) {
          const value = getWireSignalValue(wire);
          if (value !== null && value !== undefined) return value;
        }
      }
      return null;
    },
    [wires, getWireSignalValue]
  );

  // Memoize wire entries for rendering
  const wireEntries = useMemo(() => Array.from(wires.entries()), [wires]);

  // Memoize junction entries for rendering
  const junctionEntries = useMemo(() => Array.from(junctions.entries()), [junctions]);

  return (
    <g className="wires-layer">
      {/* Render wires first */}
      {wireEntries.map(([wireId, wire]) => {
        const busInfo = getWireBusInfo(wire);
        return (
          <WireSegment
            key={wireId}
            wire={wire}
            mode={mode}
            signalValue={mode === "run" ? getWireSignalValue(wire) : undefined}
            isSelected={selection?.type === "wire" && selection.wireId === wireId}
            onClick={handleWireClick}
            onMouseDown={handleWireMouseDown}
            isBus={busInfo.isBus}
            busWidth={busInfo.busWidth}
            isWireDrawing={wireDrawState.isDrawing}
          />
        );
      })}

      {/* Render junctions on top of wires */}
      {junctionEntries.map(([junctionId, junction]) => (
        <Junction
          key={junctionId}
          junction={junction}
          mode={mode}
          signalValue={mode === "run" ? getJunctionSignalValue(junction) : undefined}
          isSelected={selection?.type === "junction" && selection.junctionId === junctionId}
          onClick={handleJunctionClick}
          isWireDrawing={wireDrawState.isDrawing}
        />
      ))}
    </g>
  );
}

export const WiresLayer = memo(WiresLayerComponent);
WiresLayer.displayName = "WiresLayer";
