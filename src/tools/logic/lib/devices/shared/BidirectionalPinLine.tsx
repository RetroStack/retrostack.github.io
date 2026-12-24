"use client";

/**
 * BidirectionalPinLine component for rendering bidirectional pin lines
 * Supports inversion bubbles, open-collector diamonds, and termination markers
 */

import type { SignalValue, ComponentMode, PinOrientation } from "@/tools/logic/lib/types";
import { INPUT_BUBBLE_RADIUS, OPEN_COLLECTOR_RADIUS } from "@/tools/logic/lib/constants";
import { getDisplayValueColor } from "@/tools/logic/lib/utils";
import { TerminatedPinMarker } from "@/tools/logic/lib/devices/shared/TerminatedPinMarker";

export interface BidirectionalPinLineProps {
  /** Start x coordinate (body side) */
  x1: number;
  /** Start y coordinate (body side) */
  y1: number;
  /** End x coordinate (wire side) */
  x2: number;
  /** End y coordinate (wire side) */
  y2: number;
  /** Signal value for color (single-bit or bus) */
  value: SignalValue;
  /** Display mode */
  mode: ComponentMode;
  /** Optional custom stroke width */
  strokeWidth?: number;
  /** Whether the pin is inverted (shows bubble near body) */
  inverted?: boolean;
  /** Whether the pin is open-collector (shows diamond near wire endpoint) */
  openCollector?: boolean;
  /** Whether the pin is terminated (shows X marker at wire endpoint) */
  terminated?: boolean;
  /** Optional orientation for proper positioning of decorators */
  orientation?: PinOrientation;
}

/** Offset from wire point for open-collector diamond */
const OC_OFFSET = 6;

export function BidirectionalPinLine({
  x1,
  y1,
  x2,
  y2,
  value,
  mode,
  strokeWidth = 2,
  inverted = false,
  openCollector = false,
  terminated = false,
  orientation,
}: BidirectionalPinLineProps) {
  const color = getDisplayValueColor(value, mode);
  const bubbleRadius = INPUT_BUBBLE_RADIUS;
  const size = OPEN_COLLECTOR_RADIUS;

  // Determine orientation from coordinates if not provided
  const isHorizontal = Math.abs(x2 - x1) > Math.abs(y2 - y1);
  const effectiveOrientation = orientation ??
    (isHorizontal ? (x2 > x1 ? "right" : "left") : (y2 > y1 ? "down" : "up"));

  // Calculate adjusted line start for inversion bubble
  let lineX1 = x1;
  let lineY1 = y1;
  let bubbleX = x1;
  let bubbleY = y1;

  if (inverted) {
    switch (effectiveOrientation) {
      case "right":
        lineX1 = x1 + bubbleRadius * 2;
        bubbleX = x1 + bubbleRadius;
        break;
      case "left":
        lineX1 = x1 - bubbleRadius * 2;
        bubbleX = x1 - bubbleRadius;
        break;
      case "down":
        lineY1 = y1 + bubbleRadius * 2;
        bubbleY = y1 + bubbleRadius;
        break;
      case "up":
        lineY1 = y1 - bubbleRadius * 2;
        bubbleY = y1 - bubbleRadius;
        break;
    }
  }

  // Calculate diamond position for open-collector
  let diamondX = x2;
  let diamondY = y2;

  if (openCollector) {
    switch (effectiveOrientation) {
      case "right":
        diamondX = x2 - OC_OFFSET;
        break;
      case "left":
        diamondX = x2 + OC_OFFSET;
        break;
      case "down":
        diamondY = y2 - OC_OFFSET;
        break;
      case "up":
        diamondY = y2 + OC_OFFSET;
        break;
    }
  }

  // Diamond shape points
  const points = `${diamondX},${diamondY - size} ${diamondX + size},${diamondY} ${diamondX},${diamondY + size} ${diamondX - size},${diamondY}`;

  // Base line for open-collector
  const lineGap = 2;
  const lineLength = size * 1.4;
  let baseLine: { x1: number; y1: number; x2: number; y2: number } | null = null;

  if (openCollector) {
    if (isHorizontal) {
      baseLine = {
        x1: diamondX - lineLength / 2,
        y1: diamondY + size + lineGap,
        x2: diamondX + lineLength / 2,
        y2: diamondY + size + lineGap,
      };
    } else {
      baseLine = {
        x1: diamondX + size + lineGap,
        y1: diamondY - lineLength / 2,
        x2: diamondX + size + lineGap,
        y2: diamondY + lineLength / 2,
      };
    }
  }

  return (
    <>
      <line
        x1={lineX1}
        y1={lineY1}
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
