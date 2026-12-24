"use client";

/**
 * Value Toggle device definition
 * An initiator device that outputs configurable LogicValue values, cycling through them on click
 */

import type { DeviceContext, PinConfiguration, ParsedJSONDevice, ComputeResults, LogicValue } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { getDisplayValueColor } from "@/tools/logic/lib/utils";

const WIDTH = 40;
const HEIGHT = 30;
const PIN_LENGTH = 15;

const PIN_CONFIG: PinConfiguration = {
  OUT: { x: WIDTH, y: HEIGHT / 2, direction: "output", initiator: true },
};

// Value labels for display
const VALUE_LABELS: Record<string, string> = {
  true: "H", // HIGH
  false: "L", // LOW
  null: "Z", // High-Z
  undefined: "X", // Invalid/Conflict
};

// Value colors for visual feedback
const VALUE_COLORS: Record<string, string> = {
  true: "#22c55e", // Green for HIGH
  false: "#374151", // Dark gray for LOW
  null: "#6b7280", // Gray for High-Z
  undefined: "#ef4444", // Red for Invalid
};

// Default enabled values (cycles through HIGH and LOW)
const DEFAULT_ENABLED_VALUES: LogicValue[] = [true, false];

function getValueKey(value: LogicValue): string {
  if (value === true) return "true";
  if (value === false) return "false";
  if (value === null) return "null";
  return "undefined";
}

function ValueToggleComponent({ x, y, mode, context, onClick }: DeviceComponentProps) {
  const enabledValues = (context.config.get("enabledValues") as LogicValue[] | undefined) ?? DEFAULT_ENABLED_VALUES;
  const currentIndex = (context.state.get("currentIndex") as number | undefined) ?? 0;
  const currentValue = enabledValues[currentIndex % enabledValues.length];

  const outputOpts = context.pinConfig.get("OUT") ?? {};

  const outputColor = getDisplayValueColor(currentValue, mode);
  const valueKey = getValueKey(currentValue);
  const valueLabel = VALUE_LABELS[valueKey];
  const valueColor = VALUE_COLORS[valueKey];

  const handleClick = () => {
    if (mode === "run") {
      onClick?.();
    }
  };

  const centerX = (WIDTH - PIN_LENGTH) / 2;
  const centerY = HEIGHT / 2;

  return (
    <g transform={`translate(${x}, ${y})`} style={{ cursor: mode === "run" ? "pointer" : "default" }} onClick={handleClick}>
      {/* Output wire (to right) */}
      <OutputPinLine
        bodyX={WIDTH - PIN_LENGTH}
        bodyY={centerY}
        orientation="right"
        length={PIN_LENGTH}
        inverted={outputOpts.inverted ?? false}
        openCollector={outputOpts.openCollector ?? false}
        terminated={outputOpts.terminated ?? false}
        value={currentValue}
        mode={mode}
      />

      {/* Rectangle body */}
      <rect
        x={0}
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

      {/* Connection dot at output */}
      <circle cx={WIDTH} cy={centerY} r={3} fill={outputColor} />
    </g>
  );
}

export const VALUE_TOGGLE_DEFINITION: DeviceDefinition = {
  displayName: "Value Toggle",
  description: "Click to cycle through values",
  isBasic: true,
  category: "sources",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialConfig: () => ({ enabledValues: DEFAULT_ENABLED_VALUES }),

  getConfigMetadata: (): ConfigMetadata => ({
    enabledValues: { type: "readonly", label: "Enabled Values" },
  }),

  getInitialState: () => ({ currentIndex: 0 }),

  verifyJSONConfig: (_version: number, _device: ParsedJSONDevice) => ({ success: true }),

  compute: (context: DeviceContext): ComputeResults => {
    const enabledValues = (context.config.get("enabledValues") as LogicValue[] | undefined) ?? DEFAULT_ENABLED_VALUES;
    let currentIndex = (context.state.get("currentIndex") as number | undefined) ?? 0;

    // Handle virtual click input - cycle to next value
    const clicked = context.input.get("<CLICK>");
    if (clicked) {
      currentIndex = (currentIndex + 1) % enabledValues.length;
    }

    const currentValue = enabledValues[currentIndex];

    return [
      {
        ticks: 0,
        output: { OUT: currentValue },
        state: clicked ? { currentIndex } : undefined,
      },
    ];
  },

  Component: ValueToggleComponent,

  testCases: {
    sequences: [
      {
        description: "Initial state outputs first enabled value (HIGH)",
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
        ],
      },
      {
        description: "Click cycles to next value (LOW)",
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: { "<CLICK>": true } },
          { tick: 2, inputs: {}, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "Click again cycles back to HIGH",
        steps: [
          { tick: 0, inputs: { "<CLICK>": true } },
          { tick: 1, inputs: {}, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: { "<CLICK>": true } },
          { tick: 3, inputs: {}, expectedOutputs: { OUT: true } },
        ],
      },
    ],
  },
};
