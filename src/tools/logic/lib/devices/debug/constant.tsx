"use client";

/**
 * Constant (multi-bit constant source) device definition
 * Configurable bit width and value
 * Outputs the constant value on D0-Dx pins
 */

import type {
  DeviceContext,
  PinConfiguration,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const PIN_LENGTH = 20;
const PIN_SPACING = 16;
const BODY_WIDTH = 50;
const MIN_HEIGHT = 50;

function calculateHeight(bits: number): number {
  return Math.max(MIN_HEIGHT, bits * PIN_SPACING + 20);
}

function ConstantComponent({ x, y, mode, context }: DeviceComponentProps) {
  const bits = (context.config.get("bits") ?? 4) as number;
  const value = (context.config.get("value") ?? 0) as number;
  const height = calculateHeight(bits);
  const startY = -((bits - 1) * PIN_SPACING) / 2;

  // Output pins
  const outputPins = [];
  for (let i = 0; i < bits; i++) {
    const pinY = startY + i * PIN_SPACING;
    const bitValue = context.output.get(`D${i}`);
    const opts = context.pinConfig.get(`D${i}`) ?? {};
    outputPins.push({ index: i, pinY, bitValue, opts });
  }

  // What the pins drive: the value's low bits, as many as there are pins. A
  // file may set a value past them, and the body read all of it.
  const hexValue = (value & ((1 << bits) - 1)).toString(16).toUpperCase().padStart(Math.ceil(bits / 4), "0");

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Output pins (right side) */}
      {outputPins.map(({ index, pinY, bitValue, opts }) => (
        <g key={`D${index}`}>
          <OutputPinLine bodyX={BODY_WIDTH} bodyY={pinY} orientation="right" length={PIN_LENGTH}
            inverted={opts.inverted ?? false} openCollector={opts.openCollector ?? false}
            terminated={opts.terminated ?? false} value={bitValue} mode={mode} />
          <text x={BODY_WIDTH - 14} y={pinY + 3} fill="white" fontSize={7} fontFamily="monospace">D{index}</text>
        </g>
      ))}

      {/* Body */}
      <rect x={0} y={-height / 2} width={BODY_WIDTH} height={height}
        fill="transparent" stroke="white" strokeWidth={2} />

      {/* Label */}
      <text x={BODY_WIDTH / 2} y={-4} fill="white" fontSize={8} fontFamily="monospace" textAnchor="middle">
        CONST
      </text>
      <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
        0x{hexValue}
      </text>
    </g>
  );
}

export const CONSTANT_DEFINITION: DeviceDefinition = {
  displayName: "Constant",
  description: "Multi-bit constant value source",
  isBasic: false,
  category: "debug",

  getLayout: (config) => {
    const bits = (config.get("bits") as number | undefined) ?? 4;
    const height = calculateHeight(bits);
    const startY = -((bits - 1) * PIN_SPACING) / 2;

    const pins: PinConfiguration = {};

    // Output pins
    for (let i = 0; i < bits; i++) {
      pins[`D${i}`] = { x: BODY_WIDTH + PIN_LENGTH, y: startY + i * PIN_SPACING, direction: "output", initiator: true };
    }

    return { width: BODY_WIDTH, height, pins };
  },

  getInitialConfig: () => ({
    bits: 4,
    value: 0,
  }),

  getConfigMetadata: (): ConfigMetadata => ({
    bits: { type: "integer", min: 1, max: 8, label: "Bits", description: "Number of output bits" },
    value: { type: "integer", min: 0, max: 255, label: "Value", description: "Constant value (0-255)" },
  }),

  onConfigChange: (key, value, currentConfig) => {
    // The value is kept to the bits the device has, which is what its pins
    // drive: whether the width was narrowed under it or it was set past the
    // width. It was clamped, and at a narrowing only: 16 at 5 bits became 15
    // at 4, so four pins went from 0000 to 1111, and 200 at 4 bits stayed 200.
    const bits = ((key === "bits" ? value : currentConfig.get("bits")) as number | undefined) ?? 4;
    const stored = ((key === "value" ? value : currentConfig.get("value")) as number | undefined) ?? 0;
    const kept = stored & ((1 << bits) - 1);
    return kept === stored ? undefined : { value: kept };
  },

  compute: (context: DeviceContext): ComputeResults => {
    const bits = (context.config.get("bits") ?? 4) as number;
    const value = (context.config.get("value") ?? 0) as number;

    const output: Record<string, LogicValue> = {};
    for (let i = 0; i < bits; i++) {
      output[`D${i}`] = ((value >> i) & 1) === 1;
    }

    return [{ ticks: 0, output }];
  },

  Component: ConstantComponent,

  testCases: {
    truthTable: [
      {
        description: "4-bit constant value 0 outputs all LOW",
        config: { bits: 4, value: 0 },
        inputs: {},
        expectedOutputs: { D0: false, D1: false, D2: false, D3: false },
      },
      {
        description: "4-bit constant value 15 outputs all HIGH",
        config: { bits: 4, value: 15 },
        inputs: {},
        expectedOutputs: { D0: true, D1: true, D2: true, D3: true },
      },
      {
        description: "4-bit constant value 5 (0101) outputs alternating pattern",
        config: { bits: 4, value: 5 },
        inputs: {},
        expectedOutputs: { D0: true, D1: false, D2: true, D3: false },
      },
      {
        description: "2-bit constant value 3 outputs all HIGH",
        config: { bits: 2, value: 3 },
        inputs: {},
        expectedOutputs: { D0: true, D1: true },
      },
    ],
  },

  showcaseSchematic: {
    title: "Constant Demo",
    description: "4-bit constant source outputting value 0xA (1010 binary).",
    width: 300,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "CONSTANT", x: 80, y: 100, config: { bits: 4, value: 10 } },
        { id: "D1", type: "LED", x: 200, y: 60 },
        { id: "D2", type: "LED", x: 200, y: 90 },
        { id: "D3", type: "LED", x: 200, y: 120 },
        { id: "D4", type: "LED", x: 200, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "D0" }, to: { deviceId: "D1", pinName: "IN" } },
        { from: { deviceId: "D0", pinName: "D1" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D0", pinName: "D2" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D0", pinName: "D3" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
