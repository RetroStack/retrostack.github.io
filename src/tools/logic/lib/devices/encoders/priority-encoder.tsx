"use client";

/**
 * Priority Encoder device definition
 * Outputs binary code of highest active input
 * Also provides VALID output indicating if any input is active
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

function getOutputBits(inputCount: number): number {
  return Math.ceil(Math.log2(inputCount));
}

function calculateHeight(inputCount: number): number {
  const needed = (inputCount - 1) * PIN_SPACING + PIN_SPACING;
  return Math.max(MIN_HEIGHT, needed);
}

function PriorityEncoderComponent({ x, y, mode, context }: DeviceComponentProps) {
  const inputCount = (context.config.get("inputCount") ?? 4) as number;
  const outputBits = getOutputBits(inputCount);
  const height = calculateHeight(inputCount);
  const inputStartY = -((inputCount - 1) * PIN_SPACING) / 2;
  const outputStartY = -((outputBits - 1) * PIN_SPACING) / 2 - PIN_SPACING / 2;

  // Input pins
  const inputPins = [];
  for (let i = 0; i < inputCount; i++) {
    const pinName = `D${i}`;
    const pinY = inputStartY + i * PIN_SPACING;
    const value = getRawInput(context.input, context.pinConfig, pinName);
    const opts = context.pinConfig.get(pinName) ?? {};
    inputPins.push({ pinName, pinY, value, opts, index: i });
  }

  // Output pins
  const outputPins = [];
  for (let i = 0; i < outputBits; i++) {
    const pinName = `A${i}`;
    const pinY = outputStartY + i * PIN_SPACING;
    const value = context.output.get(pinName);
    const opts = context.pinConfig.get(pinName) ?? {};
    outputPins.push({ pinName, pinY, value, opts, index: i });
  }

  // Valid output
  const validValue = context.output.get("V");
  const validOpts = context.pinConfig.get("V") ?? {};
  const validY = outputStartY + outputBits * PIN_SPACING;

  const isActive = mode === "run" && validValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input pins */}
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
            {index}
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
            A{index}
          </text>
        </g>
      ))}

      {/* Valid output */}
      <OutputPinLine
        bodyX={BODY_WIDTH}
        bodyY={validY}
        orientation="right"
        length={PIN_LENGTH}
        inverted={validOpts.inverted ?? false}
        openCollector={validOpts.openCollector ?? false}
        terminated={validOpts.terminated ?? false}
        value={validValue}
        mode={mode}
      />
      <text x={BODY_WIDTH - 10} y={validY + 3} fill="white" fontSize={8} fontFamily="monospace">
        V
      </text>

      {/* Encoder body */}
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
        fontSize={8}
        fontFamily="monospace"
        textAnchor="middle"
      >
        PENC
      </text>
    </g>
  );
}

export const PRIORITY_ENCODER_DEFINITION: DeviceDefinition = {
  displayName: "Priority Encoder",
  description: "Outputs binary code of highest active input",
  isBasic: false,
  category: "encoders",

  getLayout: (config) => {
    const inputCount = (config.get("inputCount") as number | undefined) ?? 4;
    const outputBits = getOutputBits(inputCount);
    const height = calculateHeight(inputCount);
    const inputStartY = -((inputCount - 1) * PIN_SPACING) / 2;
    const outputStartY = -((outputBits - 1) * PIN_SPACING) / 2 - PIN_SPACING / 2;

    const pins: PinConfiguration = {};

    // Inputs
    for (let i = 0; i < inputCount; i++) {
      pins[`D${i}`] = {
        x: -PIN_LENGTH,
        y: inputStartY + i * PIN_SPACING,
        direction: "input",
      };
    }

    // Binary outputs
    for (let i = 0; i < outputBits; i++) {
      pins[`A${i}`] = {
        x: BODY_WIDTH + PIN_LENGTH,
        y: outputStartY + i * PIN_SPACING,
        direction: "output",
        initiator: false,
      };
    }

    // Valid output
    pins.V = {
      x: BODY_WIDTH + PIN_LENGTH,
      y: outputStartY + outputBits * PIN_SPACING,
      direction: "output",
      initiator: false,
    };

    return {
      width: BODY_WIDTH,
      height,
      pins,
    };
  },

  getInitialConfig: () => ({
    inputCount: 4,
  }),

  getConfigMetadata: () => ({
    inputCount: {
      type: "integer",
      min: 4,
      max: 8,
      step: 4,
      label: "Input Count",
      description: "Number of inputs (4 or 8)",
    },
  }),

  onConfigChange: (key, value) => {
    if (key === "inputCount") {
      const validCounts = [4, 8];
      const closest = validCounts.reduce((prev, curr) =>
        Math.abs(curr - (value as number)) < Math.abs(prev - (value as number)) ? curr : prev
      );
      if (closest !== value) {
        return { inputCount: closest };
      }
    }
    return undefined;
  },

  compute: (context: DeviceContext): ComputeResults => {
    const inputCount = (context.config.get("inputCount") ?? 4) as number;
    const outputBits = getOutputBits(inputCount);

    // Read all inputs
    const inputValues: LogicValue[] = [];
    for (let i = 0; i < inputCount; i++) {
      inputValues.push(getSingleInput(context.input, `D${i}`));
    }

    const output: Record<string, LogicValue> = {};

    // Check for undefined inputs
    if (inputValues.some((v) => v === undefined)) {
      for (let i = 0; i < outputBits; i++) {
        output[`A${i}`] = undefined;
      }
      output.V = undefined;
      return [{ ticks: 0, output }];
    }

    // Find highest active input (priority encoding)
    let highestActive = -1;
    for (let i = inputCount - 1; i >= 0; i--) {
      if (inputValues[i] === true) {
        highestActive = i;
        break;
      }
    }

    // Set Valid output
    output.V = highestActive >= 0;

    // Set binary outputs
    for (let i = 0; i < outputBits; i++) {
      if (highestActive < 0) {
        output[`A${i}`] = false;
      } else {
        output[`A${i}`] = ((highestActive >> i) & 1) === 1;
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: PriorityEncoderComponent,

  showcaseSchematic: {
    title: "Priority Encoder Demo",
    description: "Encodes highest active input to binary. D3 is highest priority, D0 lowest.",
    width: 400,
    height: 280,
    schematic: {
      version: 1,
      nextDeviceId: 9,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 70 },
        { id: "D1", type: "GND", x: 60, y: 110 },
        { id: "D2", type: "VCC", x: 60, y: 150 },
        { id: "D3", type: "GND", x: 60, y: 190 },
        { id: "D4", type: "PRIORITY_ENCODER", x: 150, y: 130 },
        { id: "D5", type: "LED", x: 270, y: 85 },
        { id: "D6", type: "LED", x: 270, y: 125 },
        { id: "D7", type: "LED", x: 270, y: 165 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "D0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "D1" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D4", pinName: "D2" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D4", pinName: "D3" } },
        { from: { deviceId: "D4", pinName: "A0" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "A1" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "V" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      { description: "No inputs active -> V=LOW", inputs: { D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { A0: false, A1: false, V: false } },
      { description: "D0 active -> output 0", inputs: { D0: true, D1: false, D2: false, D3: false }, expectedOutputs: { A0: false, A1: false, V: true } },
      { description: "D1 active (highest) -> output 1", inputs: { D0: true, D1: true, D2: false, D3: false }, expectedOutputs: { A0: true, A1: false, V: true } },
      { description: "D2 active (highest) -> output 2", inputs: { D0: true, D1: true, D2: true, D3: false }, expectedOutputs: { A0: false, A1: true, V: true } },
      { description: "D3 active (highest priority) -> output 3", inputs: { D0: true, D1: true, D2: true, D3: true }, expectedOutputs: { A0: true, A1: true, V: true } },
    ],
  },
};
