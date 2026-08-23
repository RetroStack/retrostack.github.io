"use client";

/**
 * TerminatedPinMarker component for rendering X marker on terminated pins
 * Shows at the wire endpoint to indicate intentionally unconnected pins
 */

export interface TerminatedPinMarkerProps {
  /** X coordinate of the marker center */
  x: number;
  /** Y coordinate of the marker center */
  y: number;
  /** Size of the X marker (half-length of each arm) */
  size?: number;
}

/** Default size for the X marker */
const DEFAULT_SIZE = 4;

export function TerminatedPinMarker({
  x,
  y,
  size = DEFAULT_SIZE,
}: TerminatedPinMarkerProps) {
  return (
    <g>
      {/* X marker - two crossing lines */}
      <line
        x1={x - size}
        y1={y - size}
        x2={x + size}
        y2={y + size}
        stroke="white"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <line
        x1={x - size}
        y1={y + size}
        x2={x + size}
        y2={y - size}
        stroke="white"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    </g>
  );
}
