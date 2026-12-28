"use client";

/**
 * N-to-2^N Decoder device definition
 * Activates one of 2^N outputs based on N-bit binary input
 * With EN=HIGH, Y[input] = HIGH, others = LOW
 */

import type {
  DeviceContext,
  PinConfiguration,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { getRawInput, getSingleInput } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const PIN_LENGTH = 20;
const PIN_SPACING = 16;
const BODY_WIDTH = 50;
const MIN_HEIGHT = 60;

function calculateHeight(outputCount: number, inputBits: number): number {
  const outputHeight = (outputCount - 1) * PIN_SPACING + PIN_SPACING;
  const inputHeight = (inputBits - 1) * PIN_SPACING + PIN_SPACING;
  const needed = Math.max(outputHeight, inputHeight);
  return Math.max(MIN_HEIGHT, needed);
}

function DecoderComponent({ x, y, mode, context }: DeviceComponentProps) {
  const inputBits = (context.config.get("inputBits") ?? 2) as number;
  const outputCount = Math.pow(2, inputBits);
  const height = calculateHeight(outputCount, inputBits);
  const inputStartY = -((inputBits - 1) * PIN_SPACING) / 2;
  const outputStartY = -((outputCount - 1) * PIN_SPACING) / 2;

  // Enable input
  const enValue = getRawInput(context.input, context.pinConfig, "EN");
  const enOpts = context.pinConfig.get("EN") ?? {};

  // Input pins
  const inputPins = [];
  for (let i = 0; i < inputBits; i++) {
    const pinName = `A${i}`;
    const pinY = inputStartY + i * PIN_SPACING;
    const value = getRawInput(context.input, context.pinConfig, pinName);
    const opts = context.pinConfig.get(pinName) ?? {};
    inputPins.push({ pinName, pinY, value, opts, index: i });
  }

  // Output pins
  const outputPins = [];
  for (let i = 0; i < outputCount; i++) {
    const pinName = `Y${i}`;
    const pinY = outputStartY + i * PIN_SPACING;
    const value = context.output.get(pinName);
    const opts = context.pinConfig.get(pinName) ?? {};
    outputPins.push({ pinName, pinY, value, opts, index: i });
  }

  const isActive = mode === "run" && enValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Enable pin (top) */}
      <InputPinLine
        wireX={BODY_WIDTH / 2}
        wireY={-height / 2 - PIN_LENGTH}
        orientation="up"
        length={PIN_LENGTH}
        inverted={enOpts.inverted ?? false}
        terminated={enOpts.terminated ?? false}
        value={enValue}
        mode={mode}
      />

      {/* Address input pins */}
      {inputPins.map(({ pinName, pinY, value, opts, index }) => (
        <g key={pinName}>
          <InputPinLine
            wireX={-PIN_LENGTH}
            wireY={pinY}
            orientation="left"
            length={PIN_LENGTH}
            inverted={opts.inverted ?? false}
            terminated={opts.terminated ?? false}
            value={value}
            mode={mode}
          />
          <text x={4} y={pinY + 3} fill="white" fontSize={8} fontFamily="monospace">
            A{index}
          </text>
        </g>
      ))}

      {/* Output pins */}
      {outputPins.map(({ pinName, pinY, value, opts, index }) => (
        <g key={pinName}>
          <OutputPinLine
            bodyX={BODY_WIDTH}
            bodyY={pinY}
            orientation="right"
            length={PIN_LENGTH}
            inverted={opts.inverted ?? false}
            openCollector={opts.openCollector ?? false}
            terminated={opts.terminated ?? false}
            value={value}
            mode={mode}
          />
          <text x={BODY_WIDTH - 14} y={pinY + 3} fill="white" fontSize={8} fontFamily="monospace">
            {index}
          </text>
        </g>
      ))}

      {/* Decoder body */}
      <rect
        x={0}
        y={-height / 2}
        width={BODY_WIDTH}
        height={height}
        fill={fillColor}
        stroke="white"
        strokeWidth={2}
      />

      {/* Label */}
      <text
        x={BODY_WIDTH / 2}
        y={-height / 2 + 12}
        fill="white"
        fontSize={9}
        fontFamily="monospace"
        textAnchor="middle"
      >
        DEC
      </text>
    </g>
  );
}

export const DECODER_DEFINITION: DeviceDefinition = {
  displayName: "Decoder",
  description: "N-to-2^N decoder (1-to-2, 2-to-4, 3-to-8, 4-to-16)",
  isBasic: false,
  category: "encoders",

  getLayout: (config) => {
    const inputBits = (config.get("inputBits") as number | undefined) ?? 2;
    const outputCount = Math.pow(2, inputBits);
    const height = calculateHeight(outputCount, inputBits);
    const inputStartY = -((inputBits - 1) * PIN_SPACING) / 2;
    const outputStartY = -((outputCount - 1) * PIN_SPACING) / 2;

    const pins: PinConfiguration = {
      EN: { x: BODY_WIDTH / 2, y: -height / 2 - PIN_LENGTH, direction: "input" },
    };

    // Address inputs
    for (let i = 0; i < inputBits; i++) {
      pins[`A${i}`] = {
        x: -PIN_LENGTH,
        y: inputStartY + i * PIN_SPACING,
        direction: "input",
      };
    }

    // Outputs
    for (let i = 0; i < outputCount; i++) {
      pins[`Y${i}`] = {
        x: BODY_WIDTH + PIN_LENGTH,
        y: outputStartY + i * PIN_SPACING,
        direction: "output",
        initiator: false,
      };
    }

    return {
      width: BODY_WIDTH,
      height,
      pins,
    };
  },

  getInitialConfig: () => ({
    inputBits: 2,
    activeLow: false, // When true, selected output is LOW, others HIGH
  }),

  getConfigMetadata: () => ({
    inputBits: {
      type: "integer",
      min: 1,
      max: 4,
      label: "Input Bits",
      description: "Number of address bits (1-4, producing 2-16 outputs)",
    },
    activeLow: {
      type: "boolean",
      label: "Active Low Outputs",
      description: "When enabled, selected output is LOW (inverted)",
    },
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const inputBits = (context.config.get("inputBits") ?? 2) as number;
    const activeLow = (context.config.get("activeLow") ?? false) as boolean;
    const outputCount = Math.pow(2, inputBits);

    const en = getSingleInput(context.input, "EN");
    const output: Record<string, LogicValue> = {};

    // Handle disabled state
    if (en !== true) {
      const disabledValue = activeLow ? true : false;
      for (let i = 0; i < outputCount; i++) {
        output[`Y${i}`] = en === undefined ? undefined : disabledValue;
      }
      return [{ ticks: 0, output }];
    }

    // Read address bits
    const addressValues: LogicValue[] = [];
    for (let i = 0; i < inputBits; i++) {
      addressValues.push(getSingleInput(context.input, `A${i}`));
    }

    // Check for invalid address
    if (addressValues.some((v) => v === undefined)) {
      for (let i = 0; i < outputCount; i++) {
        output[`Y${i}`] = undefined;
      }
      return [{ ticks: 0, output }];
    }
    if (addressValues.some((v) => v === null)) {
      for (let i = 0; i < outputCount; i++) {
        output[`Y${i}`] = null;
      }
      return [{ ticks: 0, output }];
    }

    // Calculate address
    let address = 0;
    for (let i = 0; i < inputBits; i++) {
      if (addressValues[i] === true) {
        address |= 1 << i;
      }
    }

    // Set outputs
    for (let i = 0; i < outputCount; i++) {
      if (activeLow) {
        output[`Y${i}`] = i === address ? false : true;
      } else {
        output[`Y${i}`] = i === address ? true : false;
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: DecoderComponent,

  showcaseSchematic: {
    title: "Decoder Demo",
    description: "2-to-4 decoder. Address inputs select which output goes HIGH.",
    width: 400,
    height: 280,
    schematic: {
      version: 1,
      nextDeviceId: 9,
      devices: [
        { id: "D0", type: "VCC", x: 120, y: 30 },
        { id: "D1", type: "VCC", x: 60, y: 100 },
        { id: "D2", type: "GND", x: 60, y: 150 },
        { id: "D3", type: "DECODER", x: 140, y: 125, config: { inputBits: 2 } },
        { id: "D4", type: "LED", x: 260, y: 65 },
        { id: "D5", type: "LED", x: 260, y: 105 },
        { id: "D6", type: "LED", x: 260, y: 145 },
        { id: "D7", type: "LED", x: 260, y: 185 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "EN" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "A0" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "A1" } },
        { from: { deviceId: "D3", pinName: "Y0" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Y1" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Y2" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Y3" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      { description: "Address 0 -> Y0 active", inputs: { EN: true, A0: false, A1: false }, expectedOutputs: { Y0: true, Y1: false, Y2: false, Y3: false } },
      { description: "Address 1 -> Y1 active", inputs: { EN: true, A0: true, A1: false }, expectedOutputs: { Y0: false, Y1: true, Y2: false, Y3: false } },
      { description: "Address 2 -> Y2 active", inputs: { EN: true, A0: false, A1: true }, expectedOutputs: { Y0: false, Y1: false, Y2: true, Y3: false } },
      { description: "Address 3 -> Y3 active", inputs: { EN: true, A0: true, A1: true }, expectedOutputs: { Y0: false, Y1: false, Y2: false, Y3: true } },
      { description: "EN=LOW disables all outputs", inputs: { EN: false, A0: true, A1: true }, expectedOutputs: { Y0: false, Y1: false, Y2: false, Y3: false } },
    ],
  },
};
