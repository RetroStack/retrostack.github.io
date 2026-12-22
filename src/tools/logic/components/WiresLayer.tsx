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
  LogicValue,
} from "@/tools/logic/lib/types";
import { isBusValue, getPinWidth, isPinBus } from "@/tools/logic/lib/types";
import { WireSegment } from "@/tools/logic/components/WireSegment";
import { Junction } from "@/tools/logic/components/Junction";
import { useSchematicMode, useSchematicRuntime, useSchematicDocument, useSchematicSelection, useSchematicInteraction } from "@/tools/logic/lib/SchematicContext";
import { useRuntimeStatus, selectSignalVersion } from "@/tools/logic/hooks/useRuntimeStatus";
import { wireSignals } from "@/tools/logic/lib/wire-signals";
import { selectionItems, selectionModifierOf } from "@/tools/logic/lib/selection";

export interface WiresLayerProps {
  onWireClick?: (wireId: WireId) => void;
  onWireMouseDown?: (wireId: WireId, e: React.MouseEvent) => void;
  onJunctionClick?: (junctionId: JunctionId) => void;
}

/**
 * WiresLayer component
 */
function WiresLayerComponent({ onWireClick, onWireMouseDown, onJunctionClick }: WiresLayerProps) {
  const { mode, touchSelectMode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  const { wires, junctions } = useSchematicDocument();
  const { selection, selectWith } = useSchematicSelection();
  const { wireDrawState } = useSchematicInteraction();
  // The wire and junction colours below read live pin values straight from
  // the runtime, which the schematic context does not carry: subscribe so a
  // tick (or a stepped propagation level) re-renders this layer.
  useRuntimeStatus(runtime.status, selectSignalVersion);

  // Handle wire click
  const handleWireClick = useCallback(
    (wireId: WireId, e: React.MouseEvent) => {
      if (mode === "edit") {
        // With Shift, Ctrl or the Multi-Select mode as for a device: a click
        // on a wire took the place of whatever was selected.
        selectWith([{ type: "wire", wireId }], selectionModifierOf(e, touchSelectMode));
        onWireClick?.(wireId);
      }
    },
    [mode, selectWith, touchSelectMode, onWireClick]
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
    (junctionId: JunctionId, e: React.MouseEvent) => {
      if (mode === "edit") {
        selectWith([{ type: "junction", junctionId }], selectionModifierOf(e, touchSelectMode));
        onJunctionClick?.(junctionId);
      }
    },
    [mode, selectWith, touchSelectMode, onJunctionClick]
  );

  // What each wire and junction carries, by net. Read afresh on every
  // render, which the subscription above brings about on every tick: the
  // values live in the runtime. They are shown in Run and in Debug alike.
  // Debug got none, which a wire draws as the yellow of a conflict; and a
  // wire took its value from the output of the pin it was drawn from, so one
  // begun at an input, or the far half of one split by a junction, was High-Z.
  const signals = mode === "edit" ? null : wireSignals(wires, junctions, runtime.runtime);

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

  // Memoize wire entries for rendering
  const wireEntries = useMemo(() => Array.from(wires.entries()), [wires]);

  // Memoize junction entries for rendering
  const junctionEntries = useMemo(() => Array.from(junctions.entries()), [junctions]);

  // The wires and junctions that are selected, alone or among several
  const { selectedWires, selectedJunctions } = useMemo(() => {
    const items = selectionItems(selection);
    return {
      selectedWires: new Set(items.flatMap((item) => (item.type === "wire" ? [item.wireId] : []))),
      selectedJunctions: new Set(items.flatMap((item) => (item.type === "junction" ? [item.junctionId] : []))),
    };
  }, [selection]);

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
            signalValue={signals?.wires.get(wireId)}
            isSelected={selectedWires.has(wireId)}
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
          signalValue={signals?.junctions.get(junctionId)}
          isSelected={selectedJunctions.has(junctionId)}
          onClick={handleJunctionClick}
          isWireDrawing={wireDrawState.isDrawing}
        />
      ))}
    </g>
  );
}

export const WiresLayer = memo(WiresLayerComponent);
WiresLayer.displayName = "WiresLayer";
