"use client";

/**
 * Truth Table Input device definition
 * An input device used for automated truth table evaluation
 * The value is controlled externally during truth table testing
 */

import type {
  DeviceContext,
  PinConfiguration,
  ComputeResults,
  TruthTableInputLabel,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 40;
const HEIGHT = 40;
const PIN_LENGTH = 20;

const PIN_CONFIG: PinConfiguration = {
  OUT: { x: WIDTH + PIN_LENGTH, y: HEIGHT / 2, direction: "output", initiator: true },
};

const VALID_LABELS: TruthTableInputLabel[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

function TruthTableInputComponent({ x, y, mode, context }: DeviceComponentProps) {
  const outputValue = context.output.get("OUT");
  const label = context.config.get("label") as TruthTableInputLabel ?? "A";
  const value = context.config.get("value") as boolean ?? false;

  const outputOpts = context.pinConfig.get("OUT") ?? {};

  const isActive = mode !== "edit" && outputValue === true;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Output pin line */}
      <OutputPinLine
        bodyX={WIDTH}
        bodyY={HEIGHT / 2}
        orientation="right"
        length={PIN_LENGTH}
        inverted={outputOpts.inverted ?? false}
        openCollector={outputOpts.openCollector ?? false}
        terminated={outputOpts.terminated ?? false}
        value={outputValue}
        mode={mode}
      />

      {/* Input body */}
      <rect
        x={0}
        y={0}
        width={WIDTH}
        height={HEIGHT}
        fill={isActive ? "rgba(59, 130, 246, 0.2)" : "transparent"}
        stroke={isActive ? "#3b82f6" : "white"}
        strokeWidth={2}
        rx={4}
      />

      {/* Label */}
      <text
        x={WIDTH / 2}
        y={HEIGHT / 2 + 1}
        fill={isActive ? "#3b82f6" : "#e2e8f0"}
        fontSize={20}
        fontWeight={700}
        textAnchor="middle"
        dominantBaseline="middle"
        fontFamily="monospace"
      >
        {label}
      </text>

      {/* Value indicator (when not in edit mode) */}
      {mode !== "edit" && (
        <text
          x={WIDTH / 2}
          y={HEIGHT + 10}
          fill={isActive ? "#22c55e" : "#ef4444"}
          fontSize={9}
          textAnchor="middle"
        >
          {value ? "1" : "0"}
        </text>
      )}

      {/* TT indicator */}
      <text
        x={WIDTH / 2}
        y={-6}
        fill="#64748b"
        fontSize={7}
        textAnchor="middle"
      >
        TT
      </text>
    </g>
  );
}

export const TRUTH_TABLE_INPUT_DEFINITION: DeviceDefinition = {
  displayName: "Truth Table Input",
  description: "Input for truth table testing",
  category: "generators",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialConfig: () => ({
    // The first input's letter. One placed, pasted or duplicated beside another is given the first letter free: `lib/port-labels.ts`.
    label: "A" as TruthTableInputLabel,
    value: false, // Controlled externally during evaluation
  }),

  getConfigMetadata: (): ConfigMetadata => ({
    label: { type: "select", options: VALID_LABELS, label: "Input Label" },
    value: { type: "readonly", label: "Current Value" },
  }),

  getInitialState: () => ({}),

  // The label is chosen from the eight letters. A file was refused for a
  // label that was not one of them, and could be saved and not opened again:
  // a file is taken with whatever label it has (the table goes by the labels
  // as they are), and anything else that sets one is brought to a letter here.
  onConfigChange: (key, value) => {
    if (key !== "label") return undefined;
    const typed = typeof value === "string" ? value.toUpperCase() : "";
    const label = [...typed].find((letter) => (VALID_LABELS as readonly string[]).includes(letter)) ?? "A";
    return label === value ? undefined : { label };
  },

  compute: (context: DeviceContext): ComputeResults => {
    // Output the configured value
    const value = context.config.get("value") as boolean ?? false;
    return [
      {
        ticks: 0,
        output: { OUT: value },
      },
    ];
  },

  Component: TruthTableInputComponent,

  testCases: {
    truthTable: [
      { description: "Value=false outputs LOW", config: { value: false }, inputs: {}, expectedOutputs: { OUT: false } },
      { description: "Value=true outputs HIGH", config: { value: true }, inputs: {}, expectedOutputs: { OUT: true } },
    ],
  },

  showcaseSchematic: {
    title: "Truth Table Input Demo",
    description: "Truth Table Inputs are used for automated circuit testing. Add inputs A, B, etc. and use the Truth Table panel to evaluate all combinations.",
    width: 350,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "TRUTH_TABLE_INPUT", x: 60, y: 50, config: { label: "A" } },
        { id: "D1", type: "TRUTH_TABLE_INPUT", x: 60, y: 120, config: { label: "B" } },
        { id: "D2", type: "AND", x: 180, y: 70 },
        { id: "D3", type: "LED", x: 280, y: 85 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "IN0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "IN1" } },
        { from: { deviceId: "D2", pinName: "Y" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
