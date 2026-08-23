"use client";

/**
 * SnifferMarker Component
 *
 * Visual marker shown on pins in debug mode for signal monitoring.
 */

import { memo } from "react";
import type { Point, CompositePin, Sniffer, SnifferId } from "@/tools/logic/lib/types";

export interface SnifferMarkerProps {
  sniffer: Sniffer;
  isSelected: boolean;
  getPinPosition: (pin: CompositePin) => Point | null;
  onClick: () => void;
}

function SnifferMarkerComponent({
  sniffer,
  isSelected,
  getPinPosition,
  onClick,
}: SnifferMarkerProps) {
  const position = getPinPosition(sniffer.target);
  if (!position) return null;

  const markerSize = 8;
  const selectedScale = isSelected ? 1.3 : 1;

  return (
    <g
      transform={`translate(${position.x}, ${position.y})`}
      style={{ cursor: "pointer" }}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {/* Selection glow */}
      {isSelected && (
        <circle
          r={markerSize + 4}
          fill="none"
          stroke={sniffer.color}
          strokeWidth={2}
          opacity={0.5}
        >
          <animate
            attributeName="r"
            values={`${markerSize + 2};${markerSize + 6};${markerSize + 2}`}
            dur="1s"
            repeatCount="indefinite"
          />
        </circle>
      )}
      {/* Probe marker (oscilloscope-style) */}
      <g transform={`scale(${selectedScale})`}>
        {/* Outer ring */}
        <circle
          r={markerSize}
          fill={sniffer.color}
          fillOpacity={0.2}
          stroke={sniffer.color}
          strokeWidth={2}
        />
        {/* Inner dot */}
        <circle r={3} fill={sniffer.color} />
        {/* Probe tip indicator */}
        <line
          x1={0}
          y1={markerSize}
          x2={0}
          y2={markerSize + 5}
          stroke={sniffer.color}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </g>
      {/* Sniffer name label */}
      <text
        x={markerSize + 6}
        y={4}
        fill={sniffer.color}
        fontSize={10}
        fontWeight={isSelected ? 600 : 400}
        fontFamily="system-ui, sans-serif"
        style={{ pointerEvents: "none" }}
      >
        {sniffer.name}
      </text>
    </g>
  );
}

export const SnifferMarker = memo(SnifferMarkerComponent);
SnifferMarker.displayName = "SnifferMarker";
