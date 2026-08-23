"use client";

/**
 * InteractionLayer Component
 *
 * Overlay layer for interaction visuals:
 * - Wire preview during drawing
 * - Device placement preview
 * - Selection highlights
 * - Pin hover indicators
 */

import { memo, useState, useEffect, useRef, useCallback } from "react";
import type { Point, CompositePin, Junction, SnifferId } from "@/tools/logic/lib/types";
import { useSchematicMode, useSchematicRuntime, useSchematicDocument, useSchematicSelection, useSchematicInteraction, useSchematicDebug } from "@/tools/logic/lib/SchematicContext";
import { useWireDrawing } from "@/tools/logic/hooks/useWireDrawing";
import { generateWirePath, WIRE_STROKE_WIDTH } from "@/tools/logic/lib/wire-utils";
import { DevicePlacementPreview } from "@/tools/logic/components/interaction/DevicePlacementPreview";
import { DeviceSelectionHighlight, JunctionSelectionHighlight } from "@/tools/logic/components/interaction/SelectionHighlight";
import { RectangleSelectionFrame } from "@/tools/logic/components/interaction/RectangleSelectionFrame";
import { SnifferMarker } from "@/tools/logic/components/interaction/SnifferMarker";
import {
  PinHoverIndicator,
  HighlightedPinIndicator,
  WireConnectionTargetIndicator,
  JunctionHoverIndicator,
  HighlightedConnectionIndicator,
} from "@/tools/logic/components/interaction/PinIndicators";

export interface InteractionLayerProps {
  /** Current mouse position in SVG coordinates */
  mousePosition?: Point | null;
}

/**
 * InteractionLayer component
 */
function InteractionLayerComponent({ mousePosition }: InteractionLayerProps) {
  const { mode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  const { positions, junctions } = useSchematicDocument();
  const { selection, highlightedPin, highlightedConnection } = useSchematicSelection();
  const { wireDrawState, placementState, rectangleSelectState } = useSchematicInteraction();
  const { sniffers, selectedSniffer, setSelectedSniffer } = useSchematicDebug();
  const { findPinAtPoint, findJunctionAtPoint, getPinPosition } = useWireDrawing();

  // Track hovered pin and junction
  const [hoveredPin, setHoveredPin] = useState<CompositePin | null>(null);
  const [hoveredJunction, setHoveredJunction] = useState<Junction | null>(null);

  // Use refs to avoid frequent changes in useEffect dependencies
  const findPinAtPointRef = useRef(findPinAtPoint);
  findPinAtPointRef.current = findPinAtPoint;
  const findJunctionAtPointRef = useRef(findJunctionAtPoint);
  findJunctionAtPointRef.current = findJunctionAtPoint;

  // Update hovered pin/junction based on mouse position
  useEffect(() => {
    if (mousePosition === undefined || mousePosition === null || (mode !== "edit" && mode !== "debug")) {
      setHoveredPin(null);
      setHoveredJunction(null);
      return;
    }
    // Check for pin first (higher priority)
    const pin = findPinAtPointRef.current(mousePosition);
    if (pin) {
      setHoveredPin(pin);
      setHoveredJunction(null);
      return;
    }
    // Then check for junction
    const junction = findJunctionAtPointRef.current(mousePosition);
    setHoveredPin(null);
    setHoveredJunction(junction);
  }, [mousePosition, mode]);

  // Handle sniffer click
  const handleSnifferClick = useCallback(
    (snifferId: SnifferId) => {
      setSelectedSniffer(selectedSniffer === snifferId ? null : snifferId);
    },
    [selectedSniffer, setSelectedSniffer]
  );

  return (
    <g className="interaction-layer" data-export-exclude>
      {/* Wire preview during drawing */}
      {wireDrawState.isDrawing && wireDrawState.previewPoints.length >= 2 && (
        <path
          d={generateWirePath(wireDrawState.previewPoints)}
          fill="none"
          stroke="#60a5fa"
          strokeWidth={WIRE_STROKE_WIDTH}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="4 4"
          opacity={0.7}
          style={{ pointerEvents: "none" }}
        />
      )}

      {/* Device placement preview */}
      {placementState.isPlacing && placementState.deviceType && placementState.previewPosition && (
        <DevicePlacementPreview
          deviceType={placementState.deviceType}
          position={placementState.previewPosition}
        />
      )}

      {/* Pin hover indicator (when NOT drawing wire) */}
      {hoveredPin && !wireDrawState.isDrawing && (mode === "edit" || mode === "debug") && (
        <PinHoverIndicator pin={hoveredPin} getPinPosition={getPinPosition} isDebugMode={mode === "debug"} />
      )}

      {/* Connection target indicator (when drawing wire) */}
      {wireDrawState.isDrawing && hoveredPin && (
        <WireConnectionTargetIndicator pin={hoveredPin} getPinPosition={getPinPosition} />
      )}

      {/* Junction hover indicator (when NOT drawing wire) */}
      {hoveredJunction && !wireDrawState.isDrawing && mode === "edit" && (
        <JunctionHoverIndicator junction={hoveredJunction} />
      )}

      {/* Junction target indicator (when drawing wire) */}
      {wireDrawState.isDrawing && hoveredJunction && (
        <WireConnectionTargetIndicator junction={hoveredJunction} />
      )}

      {/* Junction selection highlight (hidden during wire drawing) */}
      {selection?.type === "junction" && !wireDrawState.isDrawing && (
        <JunctionSelectionHighlight junctionId={selection.junctionId} junctions={junctions} />
      )}

      {/* Selection highlight for single device (hidden during wire drawing) */}
      {selection?.type === "device" && !wireDrawState.isDrawing && (
        <DeviceSelectionHighlight
          deviceId={selection.deviceId}
          positions={positions}
          runtime={runtime.runtime}
        />
      )}

      {/* Selection highlight for multiple devices (hidden during wire drawing) */}
      {selection?.type === "multi" &&
        !wireDrawState.isDrawing &&
        selection.deviceIds.map((deviceId) => (
          <DeviceSelectionHighlight
            key={deviceId}
            deviceId={deviceId}
            positions={positions}
            runtime={runtime.runtime}
          />
        ))}

      {/* Rectangle selection frame */}
      {rectangleSelectState.isSelecting && rectangleSelectState.startPoint && rectangleSelectState.currentPoint && (
        <RectangleSelectionFrame
          startPoint={rectangleSelectState.startPoint}
          currentPoint={rectangleSelectState.currentPoint}
          mode={rectangleSelectState.mode}
        />
      )}

      {/* Highlighted pin indicator (for debug mode sniffer placement) */}
      {highlightedPin && mode === "debug" && (
        <HighlightedPinIndicator pin={highlightedPin} getPinPosition={getPinPosition} />
      )}

      {/* Sniffer markers (debug mode only) */}
      {mode === "debug" &&
        Array.from(sniffers.values()).map((sniffer) => (
          <SnifferMarker
            key={sniffer.id}
            sniffer={sniffer}
            isSelected={selectedSniffer === sniffer.id}
            getPinPosition={getPinPosition}
            onClick={() => handleSnifferClick(sniffer.id)}
          />
        ))}

      {/* Highlighted connection indicator (orange pins from DeviceListPanel) */}
      {highlightedConnection && (
        <HighlightedConnectionIndicator
          connection={highlightedConnection}
          getPinPosition={getPinPosition}
        />
      )}
    </g>
  );
}

export const InteractionLayer = memo(InteractionLayerComponent);
InteractionLayer.displayName = "InteractionLayer";
