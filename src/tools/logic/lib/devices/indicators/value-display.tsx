"use client";

/**
 * Value Display device definition
 * An input-only device that displays the received LogicValue
 */

import type { DeviceContext, PinConfiguration, ComputeResults, SignalValue } from "@/tools/logic/lib/types";
import { isBusValue } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { getDisplayValueColor, getWireValue } from "@/tools/logic/lib/utils";

const WIDTH = 40;
const HEIGHT = 30;
const PIN_LENGTH = 15;

const PIN_CONFIG: PinConfiguration = {
  IN: { x: 0, y: HEIGHT / 2, direction: "input" },
};

// Value labels for display
const VALUE_LABELS: Record<string, string> = {
  true: "H", // HIGH
  false: "L", // LOW
  null: "Z", // High-Z
  undefined: "X", // Invalid/Conflict
  bus: "B", // Bus value
};

// Value colors for visual feedback
const VALUE_COLORS: Record<string, string> = {
  true: "#22c55e", // Green for HIGH
  false: "#374151", // Dark gray for LOW
  null: "#6b7280", // Gray for High-Z
  undefined: "#ef4444", // Red for Invalid
  bus: "#a855f7", // Purple for Bus
};

function getValueKey(value: SignalValue): string {
  if (isBusValue(value)) return "bus";
  if (value === true) return "true";
  if (value === false) return "false";
  if (value === null) return "null";
  return "undefined";
}

function ValueDisplayComponent({ x, y, mode, context }: DeviceComponentProps) {
  const inputValue = context.input.get("IN");
  // The stub and its dot are the wire's side of the bubble; the face shows what the device reads.
  const wireValue = getWireValue(context.input, context.pinConfig, "IN");
  const inputColor = getDisplayValueColor(wireValue, mode);
  const valueKey = getValueKey(inputValue);
  const valueLabel = VALUE_LABELS[valueKey];
  const valueColor = VALUE_COLORS[valueKey];

  const inputOpts = context.pinConfig.get("IN") ?? {};

  const centerX = PIN_LENGTH + (WIDTH - PIN_LENGTH) / 2;
  const centerY = HEIGHT / 2;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input wire (from left) */}
      <InputPinLine
        wireX={0}
        wireY={centerY}
        orientation="left"
        length={PIN_LENGTH}
        inverted={inputOpts.inverted ?? false}
        terminated={inputOpts.terminated ?? false}
        value={wireValue}
        mode={mode}
      />

      {/* Rectangle body */}
      <rect
        x={PIN_LENGTH}
        y={0}
        width={WIDTH - PIN_LENGTH}
        height={HEIGHT}
        fill={valueColor}
        stroke="white"
        strokeWidth={2}
        rx={4}
        ry={4}
      />

      {/* Value label */}
      <text
        x={centerX}
        y={centerY + 5}
        fill="white"
        fontSize={16}
        fontWeight="bold"
        textAnchor="middle"
        style={{ userSelect: "none" }}
      >
        {valueLabel}
      </text>

      {/* Connection dot at input */}
      <circle cx={0} cy={centerY} r={3} fill={inputColor} />
    </g>
  );
}

export const VALUE_DISPLAY_DEFINITION: DeviceDefinition = {
  displayName: "Value Display",
  description: "Shows signal value as text",
  category: "indicators",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  compute: (_context: DeviceContext): ComputeResults => {
    // Value Display has no outputs - it's just a display device
    return null;
  },

  Component: ValueDisplayComponent,

  testCases: {
    truthTable: [
      { description: "Display-only device (no outputs)", inputs: { IN: true }, expectedOutputs: {} },
      { description: "Display-only device with LOW input", inputs: { IN: false }, expectedOutputs: {} },
      { description: "Display-only device with High-Z input", inputs: { IN: null }, expectedOutputs: {} },
    ],
  },
};
