"use client";

/**
 * Junction Component
 *
 * Renders a junction point where multiple wires meet.
 * Shows as a small filled circle, colored based on signal state.
 */

import { memo, useCallback } from "react";
import type { Junction as JunctionType, JunctionId, LogicValue, SignalValue, ComponentMode } from "@/tools/logic/lib/types";
import { isBusValue } from "@/tools/logic/lib/types";
import { SIGNAL_COLORS, BUS_WIRE_MIXED_COLOR } from "@/tools/logic/lib/constants";

/** Junction visual size */
export const JUNCTION_RADIUS = 4;

/** Larger radius for bus junctions */
export const BUS_JUNCTION_RADIUS = 5;

export interface JunctionProps {
  junction: JunctionType;
  mode: ComponentMode;
  signalValue?: SignalValue;
  isSelected?: boolean;
  onClick?: (junctionId: JunctionId, e: React.MouseEvent) => void;
  /** Whether wire drawing is in progress - if true, allow clicks to bubble up */
  isWireDrawing?: boolean;
}

/**
 * Get junction color based on mode and signal value
 */
function getJunctionColor(mode: ComponentMode, signalValue: SignalValue | undefined): string {
  // Debug mode shows live signals, exactly as run mode does — see WireSegment.
  if (mode === "edit") {
    return SIGNAL_COLORS.edit;
  }

  // Handle bus values
  if (signalValue !== undefined && isBusValue(signalValue)) {
    const signals = Object.values(signalValue);
    if (signals.length === 0) return SIGNAL_COLORS.highZ;
    const hasInvalid = signals.some((s) => s === undefined);
    if (hasInvalid) return SIGNAL_COLORS.invalid;
    const hasHigh = signals.some((s) => s === true);
    const hasLow = signals.some((s) => s === false);
    const allHighZ = signals.every((s) => s === null);
    if (allHighZ) return SIGNAL_COLORS.highZ;
    if (hasHigh && hasLow) return BUS_WIRE_MIXED_COLOR;
    if (hasHigh) return SIGNAL_COLORS.high;
    if (hasLow) return SIGNAL_COLORS.low;
    return SIGNAL_COLORS.highZ;
  }

  // Handle single-bit values
  switch (signalValue as LogicValue) {
    case true:
      return SIGNAL_COLORS.high;
    case false:
      return SIGNAL_COLORS.low;
    case null:
      return SIGNAL_COLORS.highZ;
    case undefined:
      return SIGNAL_COLORS.invalid;
    default:
      return SIGNAL_COLORS.edit;
  }
}

/**
 * Junction component
 */
function JunctionComponent({
  junction,
  mode,
  signalValue,
  isSelected = false,
  onClick,
  isWireDrawing = false,
}: JunctionProps) {
  const color = getJunctionColor(mode, signalValue);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      // Don't stop propagation when wire drawing is active - let the click
      // bubble up to the canvas so it can complete the wire at this junction
      if (!isWireDrawing) {
        e.stopPropagation();
      }
      onClick?.(junction.id, e);
    },
    [junction.id, onClick, isWireDrawing]
  );

  return (
    <g className="junction">
      {/* Selection highlight (rendered behind); left out of an export, as the wire's is */}
      {isSelected && (
        <circle
          data-export-exclude
          cx={junction.position.x}
          cy={junction.position.y}
          r={JUNCTION_RADIUS + 4}
          fill="none"
          stroke="var(--retro-cyan)"
          strokeWidth={2}
          opacity={0.5}
        />
      )}

      {/* Hit area (larger for easier clicking) */}
      <circle
        cx={junction.position.x}
        cy={junction.position.y}
        r={JUNCTION_RADIUS + 6}
        fill="transparent"
        style={{ cursor: mode === "edit" ? "pointer" : "default" }}
        onClick={mode === "edit" ? handleClick : undefined}
      />

      {/* Actual junction dot */}
      <circle
        cx={junction.position.x}
        cy={junction.position.y}
        r={JUNCTION_RADIUS}
        fill={color}
        style={{ pointerEvents: "none" }}
      />
    </g>
  );
}

export const Junction = memo(JunctionComponent);
Junction.displayName = "Junction";
