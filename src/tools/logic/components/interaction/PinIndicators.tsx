"use client";

/**
 * Pin Indicator Components
 *
 * Visual indicators for pins - hover states, highlights, and connection targets.
 */

import { memo } from "react";
import type { Point, CompositePin, Junction, HighlightedConnection } from "@/tools/logic/lib/types";
import { PIN_HIT_RADIUS } from "@/tools/logic/lib/wire-utils";
import { JUNCTION_RADIUS } from "@/tools/logic/components/Junction";

// ============================================================================
// Pin Hover Indicator
// ============================================================================

export interface PinHoverIndicatorProps {
  pin: CompositePin;
  getPinPosition: (pin: CompositePin) => Point | null;
  isDebugMode?: boolean;
}

function PinHoverIndicatorComponent({
  pin,
  getPinPosition,
  isDebugMode,
}: PinHoverIndicatorProps) {
  const position = getPinPosition(pin);
  if (!position) return null;

  // Use different colors for edit mode (blue) and debug mode (yellow)
  const color = isDebugMode ? "var(--status-warn)" : "var(--retro-cyan)";

  return (
    <circle
      cx={position.x}
      cy={position.y}
      r={PIN_HIT_RADIUS}
      fill={color}
      fillOpacity={0.3}
      stroke={color}
      strokeWidth={2}
      style={{ pointerEvents: "none" }}
    />
  );
}

export const PinHoverIndicator = memo(PinHoverIndicatorComponent);
PinHoverIndicator.displayName = "PinHoverIndicator";

// ============================================================================
// Highlighted Pin Indicator (for debug mode sniffer placement)
// ============================================================================

export interface HighlightedPinIndicatorProps {
  pin: CompositePin;
  getPinPosition: (pin: CompositePin) => Point | null;
}

function HighlightedPinIndicatorComponent({
  pin,
  getPinPosition,
}: HighlightedPinIndicatorProps) {
  const position = getPinPosition(pin);
  if (!position) return null;

  return (
    <g style={{ pointerEvents: "none" }}>
      {/* Pulsing ring */}
      <circle
        cx={position.x}
        cy={position.y}
        r={PIN_HIT_RADIUS + 4}
        fill="none"
        stroke="var(--status-warn)"
        strokeWidth={2}
        opacity={0.8}
      >
        <animate
          attributeName="r"
          values={`${PIN_HIT_RADIUS + 2};${PIN_HIT_RADIUS + 6};${PIN_HIT_RADIUS + 2}`}
          dur="1s"
          repeatCount="indefinite"
        />
        <animate
          attributeName="opacity"
          values="0.8;0.4;0.8"
          dur="1s"
          repeatCount="indefinite"
        />
      </circle>
      {/* Inner circle */}
      <circle
        cx={position.x}
        cy={position.y}
        r={PIN_HIT_RADIUS}
        fill="var(--status-warn)"
        fillOpacity={0.3}
        stroke="var(--status-warn)"
        strokeWidth={2}
      />
    </g>
  );
}

export const HighlightedPinIndicator = memo(HighlightedPinIndicatorComponent);
HighlightedPinIndicator.displayName = "HighlightedPinIndicator";

// ============================================================================
// Wire Connection Target Indicator
// ============================================================================

export interface WireConnectionTargetIndicatorProps {
  pin?: CompositePin;
  junction?: Junction;
  getPinPosition?: (pin: CompositePin) => Point | null;
}

function WireConnectionTargetIndicatorComponent({
  pin,
  junction,
  getPinPosition,
}: WireConnectionTargetIndicatorProps) {
  let position: Point | null = null;

  if (pin && getPinPosition) {
    position = getPinPosition(pin);
  } else if (junction) {
    position = junction.position;
  }

  if (!position) return null;

  const targetColor = "var(--status-ok)"; // Green for valid connection target

  return (
    <g style={{ pointerEvents: "none" }}>
      {/* Pulsing outer ring */}
      <circle
        cx={position.x}
        cy={position.y}
        r={PIN_HIT_RADIUS + 6}
        fill="none"
        stroke={targetColor}
        strokeWidth={2}
        opacity={0.8}
      >
        <animate
          attributeName="r"
          values={`${PIN_HIT_RADIUS + 4};${PIN_HIT_RADIUS + 8};${PIN_HIT_RADIUS + 4}`}
          dur="0.8s"
          repeatCount="indefinite"
        />
        <animate
          attributeName="opacity"
          values="0.9;0.5;0.9"
          dur="0.8s"
          repeatCount="indefinite"
        />
      </circle>
      {/* Inner filled circle */}
      <circle
        cx={position.x}
        cy={position.y}
        r={PIN_HIT_RADIUS}
        fill={targetColor}
        fillOpacity={0.4}
        stroke={targetColor}
        strokeWidth={2}
      />
      {/* Center dot */}
      <circle
        cx={position.x}
        cy={position.y}
        r={3}
        fill={targetColor}
      />
    </g>
  );
}

export const WireConnectionTargetIndicator = memo(WireConnectionTargetIndicatorComponent);
WireConnectionTargetIndicator.displayName = "WireConnectionTargetIndicator";

// ============================================================================
// Junction Hover Indicator
// ============================================================================

export interface JunctionHoverIndicatorProps {
  junction: Junction;
}

function JunctionHoverIndicatorComponent({ junction }: JunctionHoverIndicatorProps) {
  return (
    <circle
      cx={junction.position.x}
      cy={junction.position.y}
      r={JUNCTION_RADIUS + 4}
      fill="var(--retro-cyan)"
      fillOpacity={0.3}
      stroke="var(--retro-cyan)"
      strokeWidth={2}
      style={{ pointerEvents: "none" }}
    />
  );
}

export const JunctionHoverIndicator = memo(JunctionHoverIndicatorComponent);
JunctionHoverIndicator.displayName = "JunctionHoverIndicator";

// ============================================================================
// Highlighted Connection Indicator
// ============================================================================

export interface HighlightedConnectionIndicatorProps {
  connection: HighlightedConnection;
  getPinPosition: (pin: CompositePin) => Point | null;
}

function HighlightedConnectionIndicatorComponent({
  connection,
  getPinPosition,
}: HighlightedConnectionIndicatorProps) {
  const fromPosition = getPinPosition(connection.fromPin);
  const toPosition = getPinPosition(connection.toPin);
  const connectionColor = "var(--status-warn)";

  return (
    <g style={{ pointerEvents: "none" }}>
      {/* From pin highlight */}
      {fromPosition && (
        <>
          {/* Pulsing outer ring */}
          <circle
            cx={fromPosition.x}
            cy={fromPosition.y}
            r={PIN_HIT_RADIUS + 4}
            fill="none"
            stroke={connectionColor}
            strokeWidth={2}
            opacity={0.8}
          >
            <animate
              attributeName="r"
              values={`${PIN_HIT_RADIUS + 2};${PIN_HIT_RADIUS + 6};${PIN_HIT_RADIUS + 2}`}
              dur="1s"
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="0.8;0.4;0.8"
              dur="1s"
              repeatCount="indefinite"
            />
          </circle>
          {/* Inner filled circle */}
          <circle
            cx={fromPosition.x}
            cy={fromPosition.y}
            r={PIN_HIT_RADIUS}
            fill={connectionColor}
            fillOpacity={0.3}
            stroke={connectionColor}
            strokeWidth={2}
          />
        </>
      )}

      {/* To pin highlight */}
      {toPosition && (
        <>
          {/* Pulsing outer ring */}
          <circle
            cx={toPosition.x}
            cy={toPosition.y}
            r={PIN_HIT_RADIUS + 4}
            fill="none"
            stroke={connectionColor}
            strokeWidth={2}
            opacity={0.8}
          >
            <animate
              attributeName="r"
              values={`${PIN_HIT_RADIUS + 2};${PIN_HIT_RADIUS + 6};${PIN_HIT_RADIUS + 2}`}
              dur="1s"
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="0.8;0.4;0.8"
              dur="1s"
              repeatCount="indefinite"
            />
          </circle>
          {/* Inner filled circle */}
          <circle
            cx={toPosition.x}
            cy={toPosition.y}
            r={PIN_HIT_RADIUS}
            fill={connectionColor}
            fillOpacity={0.3}
            stroke={connectionColor}
            strokeWidth={2}
          />
        </>
      )}

      {/* Connecting line between pins */}
      {fromPosition && toPosition && (
        <line
          x1={fromPosition.x}
          y1={fromPosition.y}
          x2={toPosition.x}
          y2={toPosition.y}
          stroke={connectionColor}
          strokeWidth={1.5}
          strokeDasharray="4 4"
          opacity={0.5}
        />
      )}
    </g>
  );
}

export const HighlightedConnectionIndicator = memo(HighlightedConnectionIndicatorComponent);
HighlightedConnectionIndicator.displayName = "HighlightedConnectionIndicator";
