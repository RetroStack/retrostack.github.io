"use client";

/**
 * Sheet Output device definition
 * External output interface for sub-schematics.
 * Captures input value to state, which is read by parent Schematic device or Sheet Test panel.
 */

import type {
  DeviceContext,
  PinConfiguration,
  ComputeResults,
  LogicValue,
} from "@/tools/logic/lib/types";
import type {
  DeviceDefinition,
  DeviceComponentProps,
  ConfigMetadata,
} from "@/tools/logic/lib/devices/device-definition";
import { getDisplayValueColor, getWireValue } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";

const WIDTH = 60;
const HEIGHT = 30;
const PIN_LENGTH = 15;

const PIN_CONFIG: PinConfiguration = {
  IN: { x: 0, y: HEIGHT / 2, direction: "input" },
};

function SheetOutputComponent({
  x,
  y,
  mode,
  context,
}: DeviceComponentProps) {
  const label = (context.config.get("label") as string) ?? "OUT";
  const capturedValue = context.state.get("capturedValue") as LogicValue;
  // The stub and its dot are the wire's side of the bubble; the body shows the value captured.
  const wireValue = getWireValue(context.input, context.pinConfig, "IN");
  const inputColor = getDisplayValueColor(wireValue, mode);

  const inputOpts = context.pinConfig.get("IN") ?? {};

  // Visual indicator for the captured value state
  const isHigh = capturedValue === true;
  const fillColor = isHigh ? "#22c55e" : "#374151";

  const bodyStartX = PIN_LENGTH;
  const bodyWidth = WIDTH - PIN_LENGTH;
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

      {/* Arrow-shaped body pointing right (output direction indicator) */}
      <polygon
        points={`
          ${bodyStartX},0
          ${bodyStartX + 10},0
          ${bodyStartX + 10},${centerY - 8}
          ${WIDTH},${centerY}
          ${bodyStartX + 10},${centerY + 8}
          ${bodyStartX + 10},${HEIGHT}
          ${bodyStartX},${HEIGHT}
        `}
        fill={fillColor}
        stroke="white"
        strokeWidth={2}
      />

      {/* Label text */}
      <text
        x={bodyStartX + bodyWidth / 2}
        y={centerY + 4}
        fill="white"
        fontSize={12}
        fontWeight="bold"
        textAnchor="middle"
        style={{ userSelect: "none" }}
      >
        {label}
      </text>

      {/* Connection dot at input */}
      <circle cx={0} cy={centerY} r={3} fill={inputColor} />
    </g>
  );
}

export const SHEET_OUTPUT_DEFINITION: DeviceDefinition = {
  displayName: "Sheet Output",
  description: "External output for sub-schematics",
  category: "sheet",
  isBasic: false, // Advanced device
  role: { kind: "sheet-output" },

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialConfig: () => ({ label: "OUT" }),

  getConfigMetadata: (): ConfigMetadata => ({
    label: { type: "string", label: "Label" },
  }),

  getInitialState: () => ({ capturedValue: null }),

  compute: (context: DeviceContext): ComputeResults => {
    const input = context.input.get("IN");
    // Capture current input value to state (read by parent after tick)
    return [{ ticks: 0, output: {}, state: { capturedValue: input } }];
  },

  Component: SheetOutputComponent,

  testCases: {
    sequences: [
      {
        description: "Captures HIGH input to state",
        steps: [
          { tick: 0, inputs: { IN: true }, expectedState: { capturedValue: true } },
        ],
      },
      {
        description: "Captures LOW input to state",
        steps: [
          { tick: 0, inputs: { IN: false }, expectedState: { capturedValue: false } },
        ],
      },
      {
        description: "Captures null input to state",
        steps: [
          { tick: 0, inputs: { IN: null }, expectedState: { capturedValue: null } },
        ],
      },
    ],
  },
};
