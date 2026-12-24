"use client";

/**
 * OutputPinLine component for rendering output pin lines with optional inversion bubbles,
 * open-collector diamonds, and termination markers.
 * Encapsulates line rendering and positioning for all orientations.
 */

import type { SignalValue, ComponentMode, PinOrientation } from "@/tools/logic/lib/types";
import { OPEN_COLLECTOR_RADIUS, INPUT_BUBBLE_RADIUS } from "@/tools/logic/lib/constants";
import { getDisplayValueColor } from "@/tools/logic/lib/utils";
import { TerminatedPinMarker } from "@/tools/logic/lib/devices/shared/TerminatedPinMarker";

export interface OutputPinLineProps {
  /** X coordinate of the body edge (where the line starts) */
  bodyX: number;
  /** Y coordinate of the body edge (where the line starts) */
  bodyY: number;
  /** Direction from body to wire */
  orientation: PinOrientation;
  /** Total length of the pin line */
  length: number;
  /** Whether the output is inverted (shows bubble near body) */
  inverted?: boolean;
  /** Whether the output is open-collector (shows diamond near wire endpoint) */
  openCollector: boolean;
  /** Whether the pin is terminated (shows X marker at wire endpoint) */
  terminated?: boolean;
  /** Signal value for color (single-bit or bus) */
  value: SignalValue;
  /** Display mode */
  mode: ComponentMode;
  /** Optional custom stroke width */
  strokeWidth?: number;
}

/** Offset from wire point for open-collector diamond */
const OC_OFFSET = 6;

export function OutputPinLine({
  bodyX,
  bodyY,
  orientation,
  length,
  inverted = false,
  openCollector,
  terminated = false,
  value,
  mode,
  strokeWidth = 2,
}: OutputPinLineProps) {
  const color = getDisplayValueColor(value, mode);
  const size = OPEN_COLLECTOR_RADIUS;
  const bubbleRadius = INPUT_BUBBLE_RADIUS;

  // Calculate line endpoints, bubble position, and diamond position based on orientation
  let x1: number, y1: number, x2: number, y2: number;
  let bubbleX: number, bubbleY: number;
  let diamondX: number, diamondY: number;

  switch (orientation) {
    case "right":
      // Body is to the left, wire is to the right
      x1 = inverted ? bodyX + bubbleRadius * 2 : bodyX;
      y1 = bodyY;
      x2 = bodyX + length;
      y2 = bodyY;
      bubbleX = bodyX + bubbleRadius;
      bubbleY = bodyY;
      diamondX = bodyX + length - OC_OFFSET;
      diamondY = bodyY;
      break;
    case "left":
      // Body is to the right, wire is to the left
      x1 = inverted ? bodyX - bubbleRadius * 2 : bodyX;
      y1 = bodyY;
      x2 = bodyX - length;
      y2 = bodyY;
      bubbleX = bodyX - bubbleRadius;
      bubbleY = bodyY;
      diamondX = bodyX - length + OC_OFFSET;
      diamondY = bodyY;
      break;
    case "down":
      // Body is above, wire is below
      x1 = bodyX;
      y1 = inverted ? bodyY + bubbleRadius * 2 : bodyY;
      x2 = bodyX;
      y2 = bodyY + length;
      bubbleX = bodyX;
      bubbleY = bodyY + bubbleRadius;
      diamondX = bodyX;
      diamondY = bodyY + length - OC_OFFSET;
      break;
    case "up":
      // Body is below, wire is above
      x1 = bodyX;
      y1 = inverted ? bodyY - bubbleRadius * 2 : bodyY;
      x2 = bodyX;
      y2 = bodyY - length;
      bubbleX = bodyX;
      bubbleY = bodyY - bubbleRadius;
      diamondX = bodyX;
      diamondY = bodyY - length + OC_OFFSET;
      break;
  }

  // Diamond shape points (rotated 45 degrees square)
  const points = `${diamondX},${diamondY - size} ${diamondX + size},${diamondY} ${diamondX},${diamondY + size} ${diamondX - size},${diamondY}`;

  // Calculate the base line position (line at bottom of diamond symbol)
  // The line is perpendicular to the pin direction, positioned below the diamond tip
  const lineGap = 2; // Gap between diamond tip and line
  const lineLength = size * 1.4; // Length of the base line
  let baseLine: { x1: number; y1: number; x2: number; y2: number } | null = null;

  if (openCollector) {
    switch (orientation) {
      case "right":
      case "left":
        // Horizontal pin: line is horizontal, below the diamond
        baseLine = {
          x1: diamondX - lineLength / 2,
          y1: diamondY + size + lineGap,
          x2: diamondX + lineLength / 2,
          y2: diamondY + size + lineGap,
        };
        break;
      case "down":
        // Vertical pin going down: line is vertical, to the right of diamond
        baseLine = {
          x1: diamondX + size + lineGap,
          y1: diamondY - lineLength / 2,
          x2: diamondX + size + lineGap,
          y2: diamondY + lineLength / 2,
        };
        break;
      case "up":
        // Vertical pin going up: line is vertical, to the right of diamond
        baseLine = {
          x1: diamondX + size + lineGap,
          y1: diamondY - lineLength / 2,
          x2: diamondX + size + lineGap,
          y2: diamondY + lineLength / 2,
        };
        break;
    }
  }

  return (
    <>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {inverted && (
        <circle
          cx={bubbleX}
          cy={bubbleY}
          r={bubbleRadius}
          fill="transparent"
          stroke="white"
          strokeWidth={1.5}
        />
      )}
      {openCollector && (
        <>
          <polygon
            points={points}
            fill="transparent"
            stroke="white"
            strokeWidth={1.5}
          />
          {baseLine && (
            <line
              x1={baseLine.x1}
              y1={baseLine.y1}
              x2={baseLine.x2}
              y2={baseLine.y2}
              stroke="white"
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          )}
        </>
      )}
      {terminated && (
        <TerminatedPinMarker x={x2} y={y2} />
      )}
    </>
  );
}
