"use client";

/**
 * JK Flip-Flop device definition
 * Edge-triggered on rising clock edge
 * J=K=0: Hold, J=1,K=0: Set, J=0,K=1: Reset, J=K=1: Toggle
 */

import type { DeviceContext, PinConfiguration, LogicValue, ParsedJSONDevice, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { isRisingEdge, getRawInput, getSingleInput } from "@/tools/logic/lib/utils";

const WIDTH = 60;
const HEIGHT = 100;
const PIN_LENGTH = 20;
const PIN_SPACING = 16;

const PIN_CONFIG: PinConfiguration = {
  J: { x: -PIN_LENGTH, y: -PIN_SPACING * 2, direction: "input" },
  CLK: { x: -PIN_LENGTH, y: -PIN_SPACING, direction: "input" },
  K: { x: -PIN_LENGTH, y: 0, direction: "input" },
  CLR: { x: -PIN_LENGTH, y: PIN_SPACING, direction: "input" },
  PRE: { x: -PIN_LENGTH, y: PIN_SPACING * 2, direction: "input" },
  Q: { x: WIDTH + PIN_LENGTH, y: -PIN_SPACING * 0.5, direction: "output", initiator: false },
  QB: { x: WIDTH + PIN_LENGTH, y: PIN_SPACING * 0.5, direction: "output", initiator: false },
};

function JKFlipFlopComponent({ x, y, mode, context }: DeviceComponentProps) {
  const qValue = context.output.get("Q");
  const isActive = mode === "run" && qValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  const inputPins = [
    { name: "J", y: -PIN_SPACING * 2 },
    { name: "CLK", y: -PIN_SPACING },
    { name: "K", y: 0 },
    { name: "CLR", y: PIN_SPACING },
    { name: "PRE", y: PIN_SPACING * 2 },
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

      {/* Flip-flop body - rectangle */}
      <rect x={0} y={-HEIGHT / 2} width={WIDTH} height={HEIGHT} fill={fillColor} stroke="white" strokeWidth={2} />
    </g>
  );
}

export const JK_FLIP_FLOP_DEFINITION: DeviceDefinition = {
  displayName: "JK Flip-Flop",
  description: "Versatile edge-triggered flip-flop",
  category: "flip-flops",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialConfig: () => ({ asyncClearPreset: true }),

  getConfigMetadata: (): ConfigMetadata => ({
    asyncClearPreset: { type: "boolean", label: "Async Clear/Preset" },
  }),

  getInitialState: () => ({ q: false, prevClk: false }),

  verifyJSONConfig: (_version: number, _device: ParsedJSONDevice) => ({ success: true }),

  compute: (context: DeviceContext): ComputeResults => {
    const j = getSingleInput(context.input, "J");
    const k = getSingleInput(context.input, "K");
    const clk = getSingleInput(context.input, "CLK");
    const clear = getSingleInput(context.input, "CLR");
    const preset = getSingleInput(context.input, "PRE");

    let q = context.state.get("q") as boolean;
    const prevClk = context.state.get("prevClk") as LogicValue;
    const asyncClearPreset = (context.config.get("asyncClearPreset") as boolean) ?? true;

    if (asyncClearPreset) {
      if (clear === true) {
        q = false;
      } else if (preset === true) {
        q = true;
      } else if (isRisingEdge(prevClk, clk)) {
        // JK logic
        if (j === true && k === true) {
          q = !q; // Toggle
        } else if (j === true) {
          q = true; // Set
        } else if (k === true) {
          q = false; // Reset
        }
        // J=K=0 or invalid: Hold state
      }
    } else {
      if (isRisingEdge(prevClk, clk)) {
        if (clear === true) {
          q = false;
        } else if (preset === true) {
          q = true;
        } else if (j === true && k === true) {
          q = !q;
        } else if (j === true) {
          q = true;
        } else if (k === true) {
          q = false;
        }
      }
    }

    return [
      {
        ticks: 0,
        output: { Q: q, QB: !q },
        state: { q, prevClk: clk },
      },
    ];
  },

  Component: JKFlipFlopComponent,

  showcaseSchematic: {
    title: "JK Flip-Flop Demo",
    description: "Edge-triggered JK flip-flop. With J=K=HIGH, output toggles on each clock edge. Click CLK to toggle the LEDs.",
    width: 500,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 11,
      devices: [
        { id: "D0", type: "VCC", x: 90, y: 30 },
        { id: "D1", type: "VCC", x: 60, y: 90 },
        { id: "D2", type: "PUSH_BUTTON", x: 120, y: 115 },
        { id: "D3", type: "VCC", x: 90, y: 165 },
        { id: "D4", type: "GND", x: 90, y: 225 },
        { id: "D5", type: "GND", x: 90, y: 285 },
        { id: "D6", type: "JK_FLIP_FLOP", x: 250, y: 160 },
        { id: "D7", type: "LED", x: 380, y: 140 },
        { id: "D8", type: "LED", x: 380, y: 180 },
        // A released button drives nothing: without the pull-down the clock rests at High-Z,
        // and a step from High-Z to HIGH is no rising edge, so a click never clocked the part.
        { id: "D9", type: "PULL_DOWN_RESISTOR", x: 190, y: 280 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D6", pinName: "J" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "B" }, to: { deviceId: "D6", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D6", pinName: "K" } },
        { from: { deviceId: "D4", pinName: "OUT" }, to: { deviceId: "D6", pinName: "CLR" } },
        { from: { deviceId: "D5", pinName: "OUT" }, to: { deviceId: "D6", pinName: "PRE" } },
        { from: { deviceId: "D6", pinName: "Q" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D6", pinName: "QB" }, to: { deviceId: "D8", pinName: "IN" } },
        { from: { deviceId: "D9", pinName: "IO" }, to: { deviceId: "D6", pinName: "CLK" } },
      ],
    },
  },

  testCases: {
    sequences: [
      {
        description: "J=HIGH, K=LOW -> Set on clock edge",
        steps: [
          { tick: 0, inputs: { J: true, K: false, CLK: false, CLR: false, PRE: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: true, QB: false } },
        ],
      },
      {
        description: "J=LOW, K=HIGH -> Reset on clock edge",
        steps: [
          { tick: 0, inputs: { J: false, K: true, CLK: false, CLR: false, PRE: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: false, QB: true } },
        ],
      },
      {
        description: "J=K=HIGH -> Toggle on clock edge",
        steps: [
          { tick: 0, inputs: { J: true, K: true, CLK: false, CLR: false, PRE: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: true, QB: false } },
          { tick: 2, inputs: { CLK: false } },
          { tick: 3, inputs: { CLK: true }, expectedOutputs: { Q: false, QB: true } },
        ],
      },
      {
        description: "J=K=LOW -> Hold state",
        steps: [
          { tick: 0, inputs: { J: true, K: false, CLK: false, CLR: false, PRE: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: true } },
          { tick: 2, inputs: { CLK: false, J: false, K: false } },
          { tick: 3, inputs: { CLK: true }, expectedOutputs: { Q: true, QB: false } },
        ],
      },
      {
        description: "Async clear resets Q",
        steps: [
          { tick: 0, inputs: { J: true, K: false, CLK: false, CLR: false, PRE: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: true } },
          { tick: 2, inputs: { CLK: false } },
          { tick: 3, inputs: { CLR: true }, expectedOutputs: { Q: false, QB: true } },
        ],
      },
      {
        description: "Async preset sets Q",
        steps: [
          { tick: 0, inputs: { J: false, K: true, CLK: false, CLR: false, PRE: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: false } },
          { tick: 2, inputs: { CLK: false } },
          { tick: 3, inputs: { PRE: true }, expectedOutputs: { Q: true, QB: false } },
        ],
      },
    ],
  },
};
