"use client";

/**
 * InputPinLine component for rendering input pin lines with optional inversion bubbles
 * and termination markers. Encapsulates line rendering and positioning for all orientations.
 */

import type { SignalValue, ComponentMode, PinOrientation } from "@/tools/logic/lib/types";
import { INPUT_BUBBLE_RADIUS } from "@/tools/logic/lib/constants";
import { getDisplayValueColor } from "@/tools/logic/lib/utils";
import { TerminatedPinMarker } from "@/tools/logic/lib/devices/shared/TerminatedPinMarker";

export interface InputPinLineProps {
  /** X coordinate of the wire connection point */
  wireX: number;
  /** Y coordinate of the wire connection point */
  wireY: number;
  /** Direction from wire to body */
  orientation: PinOrientation;
  /** Total length of the pin line */
  length: number;
  /** Whether the input is inverted (shows bubble) */
  inverted: boolean;
  /** Whether the pin is terminated (shows X marker at wire endpoint) */
  terminated?: boolean;
  /** Signal value for color (single-bit or bus) */
  value: SignalValue;
  /** Display mode */
  mode: ComponentMode;
  /** Optional custom stroke width */
  strokeWidth?: number;
}

export function InputPinLine({
  wireX,
  wireY,
  orientation,
  length,
  inverted,
  terminated = false,
  value,
  mode,
  strokeWidth = 2,
}: InputPinLineProps) {
  const color = getDisplayValueColor(value, mode);
  const bubbleRadius = INPUT_BUBBLE_RADIUS;

  // Calculate line endpoints and bubble position based on orientation
  let x1: number, y1: number, x2: number, y2: number;
  let bubbleX: number, bubbleY: number;

  switch (orientation) {
    case "left":
      // Wire is to the left, body is to the right
      x1 = wireX;
      y1 = wireY;
      x2 = inverted ? wireX + length - bubbleRadius * 2 : wireX + length;
      y2 = wireY;
      bubbleX = wireX + length - bubbleRadius;
      bubbleY = wireY;
      break;
    case "right":
      // Wire is to the right, body is to the left
      x1 = wireX;
      y1 = wireY;
      x2 = inverted ? wireX - length + bubbleRadius * 2 : wireX - length;
      y2 = wireY;
      bubbleX = wireX - length + bubbleRadius;
      bubbleY = wireY;
      break;
    case "up":
      // Wire is above, body is below
      x1 = wireX;
      y1 = wireY;
      x2 = wireX;
      y2 = inverted ? wireY + length - bubbleRadius * 2 : wireY + length;
      bubbleX = wireX;
      bubbleY = wireY + length - bubbleRadius;
      break;
    case "down":
      // Wire is below, body is above
      x1 = wireX;
      y1 = wireY;
      x2 = wireX;
      y2 = inverted ? wireY - length + bubbleRadius * 2 : wireY - length;
      bubbleX = wireX;
      bubbleY = wireY - length + bubbleRadius;
      break;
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
      {terminated && (
        <TerminatedPinMarker x={x1} y={y1} />
      )}
    </>
  );
}
