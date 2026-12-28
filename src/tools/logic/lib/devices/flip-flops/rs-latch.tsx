"use client";

/**
 * RS Latch device definition
 * Asynchronous Set-Reset latch
 * S=1: Set (Q=1), R=1: Reset (Q=0), S=R=1: Invalid
 */

import type { DeviceContext, PinConfiguration, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { getRawInput } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 50;
const HEIGHT = 60;
const PIN_LENGTH = 20;
const PIN_SPACING = 16;

const PIN_CONFIG: PinConfiguration = {
  S: { x: -PIN_LENGTH, y: -PIN_SPACING * 0.5, direction: "input" },
  R: { x: -PIN_LENGTH, y: PIN_SPACING * 0.5, direction: "input" },
  Q: { x: WIDTH + PIN_LENGTH, y: -PIN_SPACING * 0.5, direction: "output", initiator: false },
  QB: { x: WIDTH + PIN_LENGTH, y: PIN_SPACING * 0.5, direction: "output", initiator: false },
};

function RSLatchComponent({ x, y, mode, context }: DeviceComponentProps) {
  const qValue = context.output.get("Q");
  const isActive = mode === "run" && qValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  const inputPins = [
    { name: "S", y: -PIN_SPACING * 0.5 },
    { name: "R", y: PIN_SPACING * 0.5 },
  ];

  const outputPins = [
    { name: "Q", y: -PIN_SPACING * 0.5 },
    { name: "QB", y: PIN_SPACING * 0.5 },
  ];

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input pins */}
      {inputPins.map((pin) => {
        const value = getRawInput(context.input, context.pinConfig, pin.name);
        const pinOpts = context.pinConfig.get(pin.name) ?? {};

        return (
          <g key={pin.name}>
            <InputPinLine
              wireX={-PIN_LENGTH}
              wireY={pin.y}
              orientation="left"
              length={PIN_LENGTH}
              inverted={pinOpts.inverted ?? false}
              terminated={pinOpts.terminated ?? false}
              value={value}
              mode={mode}
            />
            <text x={8} y={pin.y + 4} fill="white" fontSize={9}>
              {pin.name}
            </text>
          </g>
        );
      })}

      {/* Output pins */}
      {outputPins.map((pin) => {
        const value = context.output.get(pin.name);
        const pinOpts = context.pinConfig.get(pin.name) ?? {};

        return (
          <g key={pin.name}>
            <OutputPinLine
              bodyX={WIDTH}
              bodyY={pin.y}
              orientation="right"
              length={PIN_LENGTH}
              inverted={pinOpts.inverted ?? false}
              openCollector={pinOpts.openCollector ?? false}
              terminated={pinOpts.terminated ?? false}
              value={value}
              mode={mode}
            />
            <text x={WIDTH - 15} y={pin.y + 4} fill="white" fontSize={9} textAnchor="end">
              {pin.name}
            </text>
          </g>
        );
      })}

      {/* Latch body - rectangle */}
      <rect x={0} y={-HEIGHT / 2} width={WIDTH} height={HEIGHT} fill={fillColor} stroke="white" strokeWidth={2} />
    </g>
  );
}

export const RS_LATCH_DEFINITION: DeviceDefinition = {
  displayName: "RS Latch",
  description: "Basic set/reset memory",
  category: "flip-flops",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialState: () => ({ q: false }),

  compute: (context: DeviceContext): ComputeResults => {
    const s = context.input.get("S");
    const r = context.input.get("R");
    let q = context.state.get("q") as boolean;

    let qOutput: LogicValue;
    let qbOutput: LogicValue;
    let newState: Record<string, unknown> | undefined;

    if (s === undefined || r === undefined) {
      qOutput = undefined;
      qbOutput = undefined;
    } else if (s === true && r === true) {
      // Invalid state - both outputs undefined
      qOutput = undefined;
      qbOutput = undefined;
    } else if (s === true) {
      // Set
      q = true;
      qOutput = true;
      qbOutput = false;
      newState = { q: true };
    } else if (r === true) {
      // Reset
      q = false;
      qOutput = false;
      qbOutput = true;
      newState = { q: false };
    } else {
      // Hold state
      qOutput = q;
      qbOutput = !q;
    }

    return [
      {
        ticks: 0,
        output: { Q: qOutput, QB: qbOutput },
        state: newState,
      },
    ];
  },

  Component: RSLatchComponent,

  showcaseSchematic: {
    title: "RS Latch Demo",
    description: "Set-Reset latch. Click the S button to SET (Q=1, LED on), R button to RESET (Q=0, LED off). Holds state until changed.",
    width: 500,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "PUSH_BUTTON", x: 120, y: 130 },
        { id: "D2", type: "VCC", x: 60, y: 200 },
        { id: "D3", type: "PUSH_BUTTON", x: 120, y: 180 },
        { id: "D4", type: "RS_LATCH", x: 250, y: 160 },
        { id: "D5", type: "LED", x: 370, y: 130 },
        { id: "D6", type: "LED", x: 370, y: 170 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D4", pinName: "S" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D3", pinName: "B" }, to: { deviceId: "D4", pinName: "R" } },
        { from: { deviceId: "D4", pinName: "Q" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "QB" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    sequences: [
      {
        description: "Set: S=HIGH, R=LOW -> Q=HIGH",
        steps: [
          { tick: 0, inputs: { S: true, R: false }, expectedOutputs: { Q: true, QB: false } },
        ],
      },
      {
        description: "Reset: S=LOW, R=HIGH -> Q=LOW",
        steps: [
          { tick: 0, inputs: { S: false, R: true }, expectedOutputs: { Q: false, QB: true } },
        ],
      },
      {
        description: "Hold: S=LOW, R=LOW -> maintains previous state",
        steps: [
          { tick: 0, inputs: { S: true, R: false }, expectedOutputs: { Q: true } },
          { tick: 1, inputs: { S: false, R: false }, expectedOutputs: { Q: true, QB: false } },
        ],
      },
      {
        // The step asserted nothing. A pin that is Invalid reads undefined, and one with no value null, so the two are told apart.
        description: "Invalid: S=HIGH, R=HIGH -> both outputs Invalid",
        steps: [
          { tick: 0, inputs: { S: true, R: true }, expectedOutputs: { Q: undefined, QB: undefined } },
        ],
      },
    ],
  },
};
