"use client";

/**
 * Sheet Input device definition
 * External input interface for sub-schematics.
 * Value is set externally by parent Schematic device or Sheet Test panel.
 */

import type {
  DeviceContext,
  PinConfiguration,
  ComputeResults,
  SignalValue,
} from "@/tools/logic/lib/types";
import type {
  DeviceDefinition,
  DeviceComponentProps,
  ConfigMetadata,
} from "@/tools/logic/lib/devices/device-definition";
import { getDisplayValueColor, readPinValue } from "@/tools/logic/lib/utils";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 60;
const HEIGHT = 30;
const PIN_LENGTH = 15;

const PIN_CONFIG: PinConfiguration = {
  OUT: { x: WIDTH, y: HEIGHT / 2, direction: "output", initiator: true },
};

function SheetInputComponent({
  x,
  y,
  mode,
  context,
}: DeviceComponentProps) {
  const label = (context.config.get("label") as string) ?? "IN";
  const value = (context.state.get("value") as boolean | undefined) ?? false;
  // The stub and its dot are the wire's side of the bubble: what the pin drives. The body shows the value set.
  const drivenValue = readPinValue(context, "output", "OUT");
  const outputColor = getDisplayValueColor(drivenValue, mode);

  const outputOpts = context.pinConfig.get("OUT") ?? {};

  // Visual indicator for the value state
  const isHigh = value === true;
  const fillColor = isHigh ? "#22c55e" : "#374151";

  const bodyWidth = WIDTH - PIN_LENGTH;
  const centerY = HEIGHT / 2;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Output wire (to right) */}
      <OutputPinLine
        bodyX={bodyWidth}
        bodyY={centerY}
        orientation="right"
        length={PIN_LENGTH}
        inverted={outputOpts.inverted ?? false}
        openCollector={outputOpts.openCollector ?? false}
        terminated={outputOpts.terminated ?? false}
        value={drivenValue}
        mode={mode}
      />

      {/* Arrow-shaped body pointing right (input direction indicator) */}
      <polygon
        points={`
          0,0
          ${bodyWidth - 10},0
          ${bodyWidth},${centerY}
          ${bodyWidth - 10},${HEIGHT}
          0,${HEIGHT}
        `}
        fill={fillColor}
        stroke="white"
        strokeWidth={2}
      />

      {/* Label text */}
      <text
        x={(bodyWidth - 10) / 2}
        y={centerY + 4}
        fill="white"
        fontSize={12}
        fontWeight="bold"
        textAnchor="middle"
        style={{ userSelect: "none" }}
      >
        {label}
      </text>

      {/* Connection dot at output */}
      <circle cx={WIDTH} cy={centerY} r={3} fill={outputColor} />
    </g>
  );
}

export const SHEET_INPUT_DEFINITION: DeviceDefinition = {
  displayName: "Sheet Input",
  description: "External input for sub-schematics",
  category: "sheet",
  isBasic: false, // Advanced device
  role: { kind: "sheet-input" },

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialConfig: () => ({ label: "IN" }),

  getConfigMetadata: (): ConfigMetadata => ({
    label: { type: "string", label: "Label" },
  }),

  getInitialState: () => ({ value: false }),

  compute: (context: DeviceContext): ComputeResults => {
    // High-Z reads LOW at the boundary, as a floating input does, and so does
    // a port nothing has driven yet. Invalid stays Invalid: it was a clean
    // LOW too, and the sheet then answered with confidence from a fault.
    const held = context.state.has("value") ? (context.state.get("value") as SignalValue) : false;
    return [{ ticks: 0, output: { OUT: held === null ? false : held } }];
  },

  Component: SheetInputComponent,

  testCases: {
    sequences: [
      {
        description: "Outputs value from state (default false)",
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "Outputs HIGH when state value is true",
        initialState: { value: true },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
        ],
      },
      {
        description: "Outputs LOW when state value is false",
        initialState: { value: false },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: false } },
        ],
      },
    ],
  },
};
