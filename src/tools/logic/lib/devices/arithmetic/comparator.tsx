"use client";

/**
 * N-bit Magnitude Comparator device definition
 * Compares two N-bit unsigned values A and B
 * Outputs: GT (A > B), EQ (A = B), LT (A < B)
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
const BODY_WIDTH = 60;
const MIN_HEIGHT = 80;

function calculateHeight(bits: number): number {
  const needed = bits * PIN_SPACING * 2 + PIN_SPACING; // A and B inputs
  return Math.max(MIN_HEIGHT, needed);
}

function ComparatorComponent({ x, y, mode, context }: DeviceComponentProps) {
  const bits = (context.config.get("bits") ?? 4) as number;
  const height = calculateHeight(bits);
  const aStartY = -((bits - 1) * PIN_SPACING) / 2 - height / 4;
  const bStartY = -((bits - 1) * PIN_SPACING) / 2 + height / 4;

  const gtValue = context.output.get("GT");
  const eqValue = context.output.get("EQ");
  const ltValue = context.output.get("LT");

  const gtOpts = context.pinConfig.get("GT") ?? {};
  const eqOpts = context.pinConfig.get("EQ") ?? {};
  const ltOpts = context.pinConfig.get("LT") ?? {};

  // A input pins
  const aPins = [];
  for (let i = 0; i < bits; i++) {
    const pinName = `A${i}`;
    const pinY = aStartY + i * PIN_SPACING;
    const value = getRawInput(context.input, context.pinConfig, pinName);
    const opts = context.pinConfig.get(pinName) ?? {};
    aPins.push({ pinName, pinY, value, opts, index: i });
  }

  // B input pins
  const bPins = [];
  for (let i = 0; i < bits; i++) {
    const pinName = `B${i}`;
    const pinY = bStartY + i * PIN_SPACING;
    const value = getRawInput(context.input, context.pinConfig, pinName);
    const opts = context.pinConfig.get(pinName) ?? {};
    bPins.push({ pinName, pinY, value, opts, index: i });
  }

  const isActive = mode === "run" && (gtValue === true || eqValue === true || ltValue === true);
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* A input pins */}
      {aPins.map(({ pinName, pinY, value, opts, index }) => (
        <g key={pinName}>
          <InputPinLine wireX={-PIN_LENGTH} wireY={pinY} orientation="left" length={PIN_LENGTH}
            inverted={opts.inverted ?? false} terminated={opts.terminated ?? false} value={value} mode={mode} />
          <text x={4} y={pinY + 3} fill="white" fontSize={7} fontFamily="monospace">A{index}</text>
        </g>
      ))}

      {/* B input pins */}
      {bPins.map(({ pinName, pinY, value, opts, index }) => (
        <g key={pinName}>
          <InputPinLine wireX={-PIN_LENGTH} wireY={pinY} orientation="left" length={PIN_LENGTH}
            inverted={opts.inverted ?? false} terminated={opts.terminated ?? false} value={value} mode={mode} />
          <text x={4} y={pinY + 3} fill="white" fontSize={7} fontFamily="monospace">B{index}</text>
        </g>
      ))}

      {/* Output pins */}
      <OutputPinLine bodyX={BODY_WIDTH} bodyY={-16} orientation="right" length={PIN_LENGTH}
        inverted={gtOpts.inverted ?? false} openCollector={gtOpts.openCollector ?? false}
        terminated={gtOpts.terminated ?? false} value={gtValue} mode={mode} />
      <text x={BODY_WIDTH - 18} y={-13} fill="white" fontSize={8} fontFamily="monospace">GT</text>

      <OutputPinLine bodyX={BODY_WIDTH} bodyY={0} orientation="right" length={PIN_LENGTH}
        inverted={eqOpts.inverted ?? false} openCollector={eqOpts.openCollector ?? false}
        terminated={eqOpts.terminated ?? false} value={eqValue} mode={mode} />
      <text x={BODY_WIDTH - 18} y={3} fill="white" fontSize={8} fontFamily="monospace">EQ</text>

      <OutputPinLine bodyX={BODY_WIDTH} bodyY={16} orientation="right" length={PIN_LENGTH}
        inverted={ltOpts.inverted ?? false} openCollector={ltOpts.openCollector ?? false}
        terminated={ltOpts.terminated ?? false} value={ltValue} mode={mode} />
      <text x={BODY_WIDTH - 16} y={19} fill="white" fontSize={8} fontFamily="monospace">LT</text>

      {/* Device body */}
      <rect x={0} y={-height / 2} width={BODY_WIDTH} height={height}
        fill={fillColor} stroke="white" strokeWidth={2} />

      {/* Separator line between A and B */}
      <line x1={0} y1={0} x2={20} y2={0} stroke="white" strokeWidth={1} strokeDasharray="2,2" opacity={0.5} />

      {/* Label */}
      <text x={BODY_WIDTH / 2} y={-height / 2 + 12} fill="white" fontSize={8} fontFamily="monospace" textAnchor="middle">
        COMP
      </text>
    </g>
  );
}

export const COMPARATOR_DEFINITION: DeviceDefinition = {
  displayName: "Comparator",
  description: "N-bit magnitude comparator (GT, EQ, LT outputs)",
  isBasic: false,
  category: "arithmetic",

  getLayout: (config) => {
    const bits = (config.get("bits") as number | undefined) ?? 4;
    const height = calculateHeight(bits);
    const aStartY = -((bits - 1) * PIN_SPACING) / 2 - height / 4;
    const bStartY = -((bits - 1) * PIN_SPACING) / 2 + height / 4;

    const pins: PinConfiguration = {
      GT: { x: BODY_WIDTH + PIN_LENGTH, y: -16, direction: "output", initiator: false },
      EQ: { x: BODY_WIDTH + PIN_LENGTH, y: 0, direction: "output", initiator: false },
      LT: { x: BODY_WIDTH + PIN_LENGTH, y: 16, direction: "output", initiator: false },
    };

    // A inputs
    for (let i = 0; i < bits; i++) {
      pins[`A${i}`] = {
        x: -PIN_LENGTH,
        y: aStartY + i * PIN_SPACING,
        direction: "input",
      };
    }

    // B inputs
    for (let i = 0; i < bits; i++) {
      pins[`B${i}`] = {
        x: -PIN_LENGTH,
        y: bStartY + i * PIN_SPACING,
        direction: "input",
      };
    }

    return {
      width: BODY_WIDTH,
      height,
      pins,
    };
  },

  getInitialConfig: () => ({
    bits: 4,
  }),

  getConfigMetadata: () => ({
    bits: {
      type: "integer",
      min: 1,
      max: 8,
      label: "Bit Width",
      description: "Number of bits to compare (1-8)",
    },
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const bits = (context.config.get("bits") ?? 4) as number;

    // Read all A and B inputs
    const aValues: LogicValue[] = [];
    const bValues: LogicValue[] = [];
    for (let i = 0; i < bits; i++) {
      aValues.push(getSingleInput(context.input, `A${i}`));
      bValues.push(getSingleInput(context.input, `B${i}`));
    }

    // Check for undefined/null
    const allInputs = [...aValues, ...bValues];
    if (allInputs.some(v => v === undefined)) {
      return [{ ticks: 0, output: { GT: undefined, EQ: undefined, LT: undefined } }];
    }
    if (allInputs.some(v => v === null)) {
      return [{ ticks: 0, output: { GT: null, EQ: null, LT: null } }];
    }

    // Calculate numeric values (LSB is index 0)
    let aNum = 0;
    let bNum = 0;
    for (let i = 0; i < bits; i++) {
      if (aValues[i] === true) aNum |= 1 << i;
      if (bValues[i] === true) bNum |= 1 << i;
    }

    // Compare
    const gt = aNum > bNum;
    const eq = aNum === bNum;
    const lt = aNum < bNum;

    return [{ ticks: 0, output: { GT: gt, EQ: eq, LT: lt } }];
  },

  Component: ComparatorComponent,

  showcaseSchematic: {
    title: "Comparator Demo",
    description: "Compares 4-bit A (5=0101) vs B (3=0011). A > B so GT is HIGH.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 14,
      devices: [
        // A inputs (value 5 = 0101)
        { id: "D0", type: "VCC", x: 60, y: 40 },
        { id: "D1", type: "GND", x: 60, y: 80 },
        { id: "D2", type: "VCC", x: 60, y: 120 },
        { id: "D3", type: "GND", x: 60, y: 160 },
        // B inputs (value 3 = 0011)
        { id: "D4", type: "VCC", x: 60, y: 200 },
        { id: "D5", type: "VCC", x: 60, y: 240 },
        { id: "D6", type: "GND", x: 60, y: 280 },
        { id: "D7", type: "GND", x: 60, y: 320 },
        // Comparator
        { id: "D8", type: "COMPARATOR", x: 180, y: 180, config: { bits: 4 } },
        // Output LEDs
        { id: "D9", type: "LED", x: 310, y: 144 },
        { id: "D10", type: "LED", x: 310, y: 180 },
        { id: "D11", type: "LED", x: 310, y: 216 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D8", pinName: "A0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D8", pinName: "A1" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D8", pinName: "A2" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D8", pinName: "A3" } },
        { from: { deviceId: "D4", pinName: "OUT" }, to: { deviceId: "D8", pinName: "B0" } },
        { from: { deviceId: "D5", pinName: "OUT" }, to: { deviceId: "D8", pinName: "B1" } },
        { from: { deviceId: "D6", pinName: "OUT" }, to: { deviceId: "D8", pinName: "B2" } },
        { from: { deviceId: "D7", pinName: "OUT" }, to: { deviceId: "D8", pinName: "B3" } },
        { from: { deviceId: "D8", pinName: "GT" }, to: { deviceId: "D9", pinName: "IN" } },
        { from: { deviceId: "D8", pinName: "EQ" }, to: { deviceId: "D10", pinName: "IN" } },
        { from: { deviceId: "D8", pinName: "LT" }, to: { deviceId: "D11", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      // 1-bit comparator tests
      { description: "A=0 vs B=0 -> EQ", config: { bits: 1 }, inputs: { A0: false, B0: false }, expectedOutputs: { GT: false, EQ: true, LT: false } },
      { description: "A=1 vs B=0 -> GT", config: { bits: 1 }, inputs: { A0: true, B0: false }, expectedOutputs: { GT: true, EQ: false, LT: false } },
      { description: "A=0 vs B=1 -> LT", config: { bits: 1 }, inputs: { A0: false, B0: true }, expectedOutputs: { GT: false, EQ: false, LT: true } },
      { description: "A=1 vs B=1 -> EQ", config: { bits: 1 }, inputs: { A0: true, B0: true }, expectedOutputs: { GT: false, EQ: true, LT: false } },
    ],
  },
};
