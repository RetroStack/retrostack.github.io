"use client";

/**
 * Shared base component for pull-up and pull-down resistors
 * Handles common rendering logic: resistor zigzag path, connection dot
 */

import type { ComponentMode, SignalValue } from "@/tools/logic/lib/types";
import { getDisplayValueColor } from "@/tools/logic/lib/utils";

export const RESISTOR_WIDTH = 30;
export const RESISTOR_HEIGHT = 50;

export interface ResistorBaseProps {
  x: number;
  y: number;
  mode: ComponentMode;
  outputValue: SignalValue;
  /** Whether this is a pull-up (IO at bottom) or pull-down (IO at top) resistor */
  type: "pull-up" | "pull-down";
}

export function ResistorBase({ x, y, mode, outputValue, type }: ResistorBaseProps) {
  const wireColor = getDisplayValueColor(outputValue, mode);
  const isPullUp = type === "pull-up";

  // Common zigzag path for the resistor body
  const zigzagPath = `M ${RESISTOR_WIDTH / 2} ${isPullUp ? 0 : 0}
      L ${RESISTOR_WIDTH / 2} 5
      L ${RESISTOR_WIDTH / 2 + 6} 10
      L ${RESISTOR_WIDTH / 2 - 6} 18
      L ${RESISTOR_WIDTH / 2 + 6} 26
      L ${RESISTOR_WIDTH / 2 - 6} 34
      L ${RESISTOR_WIDTH / 2} 39
      L ${RESISTOR_WIDTH / 2} ${isPullUp ? RESISTOR_HEIGHT : RESISTOR_HEIGHT - 5}`;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {isPullUp ? (
        // Pull-up: VCC symbol at top
        <>
          <line x1={RESISTOR_WIDTH / 2 - 10} y1={0} x2={RESISTOR_WIDTH / 2 + 10} y2={0} stroke="white" strokeWidth={2} />
          <text x={RESISTOR_WIDTH / 2} y={-5} fill="white" fontSize={10} textAnchor="middle">
            +
          </text>
        </>
      ) : (
        // Pull-down: Connection dot at IO (top)
        <circle cx={RESISTOR_WIDTH / 2} cy={0} r={3} fill={wireColor} />
      )}

      {/* Resistor zigzag */}
      <path d={zigzagPath} stroke={wireColor} strokeWidth={2} fill="none" />

      {isPullUp ? (
        // Pull-up: Connection dot at IO (bottom)
        <circle cx={RESISTOR_WIDTH / 2} cy={RESISTOR_HEIGHT} r={3} fill={wireColor} />
      ) : (
        // Pull-down: GND symbol at bottom
        <>
          <line x1={RESISTOR_WIDTH / 2 - 10} y1={RESISTOR_HEIGHT - 5} x2={RESISTOR_WIDTH / 2 + 10} y2={RESISTOR_HEIGHT - 5} stroke="white" strokeWidth={2} />
          <line x1={RESISTOR_WIDTH / 2 - 6} y1={RESISTOR_HEIGHT - 1} x2={RESISTOR_WIDTH / 2 + 6} y2={RESISTOR_HEIGHT - 1} stroke="white" strokeWidth={2} />
          <line x1={RESISTOR_WIDTH / 2 - 2} y1={RESISTOR_HEIGHT + 3} x2={RESISTOR_WIDTH / 2 + 2} y2={RESISTOR_HEIGHT + 3} stroke="white" strokeWidth={2} />
        </>
      )}
    </g>
  );
}
