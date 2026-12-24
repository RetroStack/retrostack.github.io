"use client";

/**
 * D Flip-Flop device definition
 * Edge-triggered on rising clock edge
 * Supports both synchronous and asynchronous clear/preset
 */

import type {
  DeviceContext,
  PinConfiguration,
  LogicValue,
  ParsedJSONDevice,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { isRisingEdge, getRawInput, getSingleInput } from "@/tools/logic/lib/utils";
import { generateTextCounterTransformAtPosition } from "@/tools/logic/lib/transform-utils";

const WIDTH = 60;
const HEIGHT = 80;
const PIN_LENGTH = 20;
const PIN_SPACING = 16;

const PIN_CONFIG: PinConfiguration = {
  D: { x: -PIN_LENGTH, y: -PIN_SPACING * 1.5, direction: "input" },
  CLK: { x: -PIN_LENGTH, y: -PIN_SPACING * 0.5, direction: "input" },
  CLR: { x: -PIN_LENGTH, y: PIN_SPACING * 0.5, direction: "input" },
  PRE: { x: -PIN_LENGTH, y: PIN_SPACING * 1.5, direction: "input" },
  Q: { x: WIDTH + PIN_LENGTH, y: -PIN_SPACING * 0.5, direction: "output", initiator: false },
  QB: { x: WIDTH + PIN_LENGTH, y: PIN_SPACING * 0.5, direction: "output", initiator: false },
};

function DFlipFlopComponent({ x, y, mode, context, transform }: DeviceComponentProps) {
  const qValue = context.output.get("Q");
  const isActive = mode === "run" && qValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  const inputPins = [
    { name: "D", y: -PIN_SPACING * 1.5 },
    { name: "CLK", y: -PIN_SPACING * 0.5 },
    { name: "CLR", y: PIN_SPACING * 0.5 },
    { name: "PRE", y: PIN_SPACING * 1.5 },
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
        const textX = 8;
        const textY = pin.y + 4;
        // Apply counter-rotation to keep text upright when device is transformed
        const textTransform = transform ? generateTextCounterTransformAtPosition(textX, textY, transform) : undefined;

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
            <text x={textX} y={textY} fill="white" fontSize={9} transform={textTransform}>
              {pin.name}
            </text>
          </g>
        );
      })}

      {/* Output pins */}
      {outputPins.map((pin) => {
        const value = context.output.get(pin.name);
        const pinOpts = context.pinConfig.get(pin.name) ?? {};
        const textX = WIDTH - 15;
        const textY = pin.y + 4;
        // Apply counter-rotation to keep text upright when device is transformed
        const textTransform = transform ? generateTextCounterTransformAtPosition(textX, textY, transform) : undefined;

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
            <text x={textX} y={textY} fill="white" fontSize={9} textAnchor="end" transform={textTransform}>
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

export const D_FLIP_FLOP_DEFINITION: DeviceDefinition = {
  displayName: "D Flip-Flop",
  description: "Edge-triggered data latch",
  isBasic: true,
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
    const d = getSingleInput(context.input, "D");
    const clk = getSingleInput(context.input, "CLK");
    const clear = getSingleInput(context.input, "CLR");
    const preset = getSingleInput(context.input, "PRE");

    let q = context.state.get("q") as boolean;
    const prevClk = context.state.get("prevClk") as LogicValue;
    const asyncClearPreset = (context.config.get("asyncClearPreset") as boolean) ?? true;

    if (asyncClearPreset) {
      // Async clear takes priority
      if (clear === true) {
        q = false;
      }
      // Async preset
      else if (preset === true) {
        q = true;
      }
      // Rising edge triggered
      else if (isRisingEdge(prevClk, clk)) {
        if (d === true) q = true;
        else if (d === false) q = false;
        // If D is null/undefined, hold state
      }
    } else {
      // Synchronous mode - clear/preset only on clock edge
      if (isRisingEdge(prevClk, clk)) {
        if (clear === true) {
          q = false;
        } else if (preset === true) {
          q = true;
        } else if (d === true) {
          q = true;
        } else if (d === false) {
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

  Component: DFlipFlopComponent,

  showcaseSchematic: {
    title: "D Flip-Flop Demo",
    description: "Edge-triggered flip-flop. Click CLK button to capture D input. With D=HIGH (VCC), Q becomes HIGH on clock edge.",
    width: 500,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 90, y: 60 },
        { id: "D1", type: "VCC", x: 60, y: 120 },
        { id: "D2", type: "PUSH_BUTTON", x: 120, y: 150 },
        { id: "D3", type: "GND", x: 90, y: 220 },
        { id: "D4", type: "GND", x: 90, y: 280 },
        { id: "D5", type: "D_FLIP_FLOP", x: 250, y: 175 },
        { id: "D6", type: "LED", x: 380, y: 145 },
        { id: "D7", type: "LED", x: 380, y: 185 },
        // A released button drives nothing: without the pull-down the clock rests at High-Z,
        // and a step from High-Z to HIGH is no rising edge, so a click never clocked the part.
        { id: "D8", type: "PULL_DOWN_RESISTOR", x: 190, y: 280 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D5", pinName: "D" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "B" }, to: { deviceId: "D5", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D5", pinName: "CLR" } },
        { from: { deviceId: "D4", pinName: "OUT" }, to: { deviceId: "D5", pinName: "PRE" } },
        { from: { deviceId: "D5", pinName: "Q" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D5", pinName: "QB" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D8", pinName: "IO" }, to: { deviceId: "D5", pinName: "CLK" } },
      ],
    },
  },

  testCases: {
    sequences: [
      {
        description: "Rising edge captures D=HIGH",
        steps: [
          { tick: 0, inputs: { D: true, CLK: false, CLR: false, PRE: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: true, QB: false } },
        ],
      },
      {
        description: "Rising edge captures D=LOW",
        steps: [
          { tick: 0, inputs: { D: false, CLK: false, CLR: false, PRE: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: false, QB: true } },
        ],
      },
      {
        description: "Async clear resets Q to LOW",
        steps: [
          { tick: 0, inputs: { D: true, CLK: false, CLR: false, PRE: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: true } },
          { tick: 2, inputs: { CLK: false } },
          { tick: 3, inputs: { CLR: true }, expectedOutputs: { Q: false, QB: true } },
        ],
      },
      {
        description: "Async preset sets Q to HIGH",
        steps: [
          { tick: 0, inputs: { D: false, CLK: false, CLR: false, PRE: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { Q: false } },
          { tick: 2, inputs: { CLK: false } },
          { tick: 3, inputs: { PRE: true }, expectedOutputs: { Q: true, QB: false } },
        ],
      },
    ],
  },
};
