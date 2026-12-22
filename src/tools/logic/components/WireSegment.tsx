"use client";

/**
 * WireSegment Component
 *
 * Renders a single wire segment as an SVG path.
 * Shows different colors based on mode and signal value.
 * Supports junction connections - no endpoint dots when connected to junction.
 * Supports bus wires with thicker strokes and slash indicators.
 */

import { memo, useCallback, useMemo } from "react";
import type {
  WireSegment as WireSegmentType,
  WireId,
  LogicValue,
  ComponentMode,
  SignalValue,
  BusValue,
  Point,
} from "@/tools/logic/lib/types";
import { isBusValue } from "@/tools/logic/lib/types";
import { generateWirePath, WIRE_STROKE_WIDTH } from "@/tools/logic/lib/wire-utils";
import {
  SIGNAL_COLORS,
  BUS_WIRE_STROKE_WIDTH,
  BUS_WIRE_MIXED_COLOR,
  BUS_SLASH_INTERVAL,
} from "@/tools/logic/lib/constants";

export interface WireSegmentProps {
  wire: WireSegmentType;
  mode: ComponentMode;
  signalValue?: SignalValue;
  isSelected?: boolean;
  onClick?: (wireId: WireId, e: React.MouseEvent) => void;
  onMouseDown?: (wireId: WireId, e: React.MouseEvent) => void;
  /** Whether to show the start endpoint dot (hidden when connected to junction) */
  showStartDot?: boolean;
  /** Whether to show the end endpoint dot (hidden when connected to junction) */
  showEndDot?: boolean;
  /** Whether this wire carries a bus signal */
  isBus?: boolean;
  /** Width of the bus signal (number of signals) */
  busWidth?: number;
  /** Whether wire drawing is in progress - if true, allow clicks to bubble up */
  isWireDrawing?: boolean;
}

/**
 * Get wire color based on mode and signal value (single-bit)
 */
function getSingleBitWireColor(mode: ComponentMode, signalValue: LogicValue): string {
  // Debug mode shows live signals, exactly as run mode does. This used to read
  // `mode !== "run"`, which painted every wire the flat edit grey while the
  // device symbols beside them — coloured by `getDisplayValueColor`, which
  // special-cases only "edit" — showed green and red. Debug is the mode built
  // for watching propagation, so grey wires were the one thing it must not do.
  if (mode === "edit") {
    return SIGNAL_COLORS.edit;
  }

  switch (signalValue) {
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
 * Get wire color for bus values
 * - All HIGH: green
 * - All LOW: gray
 * - Mixed: purple
 * - Any invalid: yellow
 * - All unconnected: blue
 */
function getBusWireColor(mode: ComponentMode, busValue: BusValue): string {
  if (mode === "edit") {
    return SIGNAL_COLORS.edit;
  }

  const signals = Object.values(busValue);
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

/**
 * Get wire color based on mode and signal value (handles both single-bit and bus)
 */
function getWireColor(mode: ComponentMode, signalValue: SignalValue | undefined): string {
  if (signalValue !== undefined && isBusValue(signalValue)) {
    return getBusWireColor(mode, signalValue);
  }
  return getSingleBitWireColor(mode, signalValue as LogicValue);
}

/**
 * Calculate positions for bus slash marks along the wire path
 */
function calculateBusSlashPositions(points: Point[]): Array<{ x: number; y: number; angle: number }> {
  const positions: Array<{ x: number; y: number; angle: number }> = [];
  let totalDistance = 0;
  let lastSlashDistance = BUS_SLASH_INTERVAL / 2; // Start at half interval for first slash

  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const segmentLength = Math.sqrt(dx * dx + dy * dy);

    if (segmentLength === 0) continue;

    // Determine angle perpendicular to segment for slash marks
    const segmentAngle = Math.atan2(dy, dx);
    const slashAngle = segmentAngle + Math.PI / 4; // 45 degrees relative to wire

    // Walk along this segment and place slashes
    let distanceAlongSegment = 0;

    while (lastSlashDistance - totalDistance <= segmentLength) {
      distanceAlongSegment = lastSlashDistance - totalDistance;
      if (distanceAlongSegment >= 0 && distanceAlongSegment <= segmentLength) {
        const t = distanceAlongSegment / segmentLength;
        positions.push({
          x: start.x + t * dx,
          y: start.y + t * dy,
          angle: slashAngle,
        });
      }
      lastSlashDistance += BUS_SLASH_INTERVAL;
    }

    totalDistance += segmentLength;
  }

  return positions;
}

/**
 * WireSegment component
 */
function WireSegmentComponent({
  wire,
  mode,
  signalValue,
  isSelected = false,
  onClick,
  onMouseDown,
  showStartDot = true,
  showEndDot = true,
  isBus = false,
  busWidth,
  isWireDrawing = false,
}: WireSegmentProps) {
  const path = generateWirePath(wire.points);
  const color = getWireColor(mode, signalValue);

  // Use thicker stroke for bus wires
  const strokeWidth = isBus ? BUS_WIRE_STROKE_WIDTH : WIRE_STROKE_WIDTH;

  // Calculate bus slash positions
  const slashPositions = useMemo(() => {
    if (!isBus || wire.points.length < 2) return [];
    return calculateBusSlashPositions(wire.points);
  }, [isBus, wire.points]);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      // Don't stop propagation when wire drawing is active - let the click
      // bubble up to the canvas so it can complete the wire at this point
      if (!isWireDrawing) {
        e.stopPropagation();
      }
      onClick?.(wire.id, e);
    },
    [wire.id, onClick, isWireDrawing]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      // Only handle left mouse button
      if (e.button !== 0) return;
      onMouseDown?.(wire.id, e);
    },
    [wire.id, onMouseDown]
  );

  if (!path) return null;

  // Determine if we should show endpoint dots
  // Don't show dots when connected to a junction (junction handles the visual)
  const shouldShowStartDot = showStartDot && !wire.fromJunction;
  const shouldShowEndDot = showEndDot && !wire.toJunction;

  return (
    <g className="wire-segment">
      {/* Selection highlight (rendered behind). The editor's, not the
          drawing's: an export made with the wire selected had the glow in it. */}
      {isSelected && (
        <path
          data-export-exclude
          d={path}
          fill="none"
          stroke="var(--retro-cyan)"
          strokeWidth={strokeWidth + 4}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.5}
        />
      )}

      {/* Hit area (wider for easier clicking) */}
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={strokeWidth + 8}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ cursor: mode === "edit" ? "pointer" : "default" }}
        onClick={mode === "edit" ? handleClick : undefined}
        onMouseDown={mode === "edit" ? handleMouseDown : undefined}
      />

      {/* Actual wire */}
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ pointerEvents: "none" }}
      />

      {/* Bus slash marks (// notation to indicate bus) */}
      {isBus && slashPositions.map((pos, index) => (
        <g key={index} transform={`translate(${pos.x}, ${pos.y}) rotate(${(pos.angle * 180) / Math.PI})`}>
          <line
            x1={-4}
            y1={-6}
            x2={4}
            y2={6}
            stroke={color}
            strokeWidth={1.5}
            style={{ pointerEvents: "none" }}
          />
          <line
            x1={-1}
            y1={-6}
            x2={7}
            y2={6}
            stroke={color}
            strokeWidth={1.5}
            style={{ pointerEvents: "none" }}
          />
        </g>
      ))}

      {/* Bus width label near start of wire */}
      {isBus && busWidth && wire.points.length >= 2 && (
        <text
          x={wire.points[0].x + 8}
          y={wire.points[0].y - 8}
          fill={color}
          fontSize={9}
          fontWeight="bold"
          style={{ pointerEvents: "none" }}
        >
          [{busWidth}]
        </text>
      )}

      {/* Connection dots at endpoints (hidden when connected to junction) */}
      {wire.points.length >= 2 && (
        <>
          {shouldShowStartDot && (
            <circle
              cx={wire.points[0].x}
              cy={wire.points[0].y}
              r={isBus ? 4 : 3}
              fill={color}
              style={{ pointerEvents: "none" }}
            />
          )}
          {shouldShowEndDot && (
            <circle
              cx={wire.points[wire.points.length - 1].x}
              cy={wire.points[wire.points.length - 1].y}
              r={isBus ? 4 : 3}
              fill={color}
              style={{ pointerEvents: "none" }}
            />
          )}
        </>
      )}
    </g>
  );
}

export const WireSegment = memo(WireSegmentComponent);
WireSegment.displayName = "WireSegment";
