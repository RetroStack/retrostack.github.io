"use client";

/**
 * N-to-1 Multiplexer device definition
 * Configurable data selector with 4, 8, or 16 inputs
 * Y = D[SEL] where SEL is the binary select value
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

function getSelectBits(inputCount: number): number {
  return Math.ceil(Math.log2(inputCount));
}

function calculateHeight(inputCount: number): number {
  const needed = (inputCount - 1) * PIN_SPACING + PIN_SPACING;
  return Math.max(MIN_HEIGHT, needed);
}

function MuxNto1Component({ x, y, mode, context }: DeviceComponentProps) {
  const inputCount = (context.config.get("inputCount") ?? 4) as number;
  const selectBits = getSelectBits(inputCount);
  const height = calculateHeight(inputCount);
  const dataStartY = -((inputCount - 1) * PIN_SPACING) / 2;

  const yValue = context.output.get("Y");
  const isActive = mode === "run" && yValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  // Data input pins
  const dataPins = [];
  for (let i = 0; i < inputCount; i++) {
    const pinName = `D${i}`;
    const pinY = dataStartY + i * PIN_SPACING;
    const value = getRawInput(context.input, context.pinConfig, pinName);
    const opts = context.pinConfig.get(pinName) ?? {};
    dataPins.push({ pinName, pinY, value, opts, index: i });
  }

  // Select pins (at bottom)
  const selectPins = [];
  const selectStartX = BODY_WIDTH / 2 - ((selectBits - 1) * PIN_SPACING) / 2;
  for (let i = 0; i < selectBits; i++) {
    const pinName = `S${i}`;
    const pinX = selectStartX + i * PIN_SPACING;
    const value = getRawInput(context.input, context.pinConfig, pinName);
    const opts = context.pinConfig.get(pinName) ?? {};
    selectPins.push({ pinName, pinX, value, opts, index: i });
  }

  const yOpts = context.pinConfig.get("Y") ?? {};

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Data input pins */}
      {dataPins.map(({ pinName, pinY, value, opts, index }) => (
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

      {/* Select pins (bottom) */}
      {selectPins.map(({ pinName, pinX, value, opts, index }) => (
        <g key={pinName}>
          <InputPinLine
            wireX={pinX}
            wireY={height / 2 + PIN_LENGTH}
            orientation="down"
            length={PIN_LENGTH}
            inverted={opts.inverted ?? false}
            terminated={opts.terminated ?? false}
            value={value}
            mode={mode}
          />
          <text x={pinX - 3} y={height / 2 - 4} fill="white" fontSize={8} fontFamily="monospace">
            S{index}
          </text>
        </g>
      ))}

      {/* Output pin */}
      <OutputPinLine
        bodyX={BODY_WIDTH}
        bodyY={0}
        orientation="right"
        length={PIN_LENGTH}
        inverted={yOpts.inverted ?? false}
        openCollector={yOpts.openCollector ?? false}
        terminated={yOpts.terminated ?? false}
        value={yValue}
        mode={mode}
      />

      {/* MUX body */}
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
        MUX
      </text>
    </g>
  );
}

export const MUX_NTO1_DEFINITION: DeviceDefinition = {
  displayName: "N-to-1 Mux",
  description: "Configurable N-to-1 multiplexer (4, 8, or 16 inputs)",
  isBasic: false,
  category: "mux",

  getLayout: (config) => {
    const inputCount = (config.get("inputCount") as number | undefined) ?? 4;
    const selectBits = getSelectBits(inputCount);
    const height = calculateHeight(inputCount);
    const dataStartY = -((inputCount - 1) * PIN_SPACING) / 2;
    const selectStartX = BODY_WIDTH / 2 - ((selectBits - 1) * PIN_SPACING) / 2;

    const pins: PinConfiguration = {};

    // Data inputs
    for (let i = 0; i < inputCount; i++) {
      pins[`D${i}`] = {
        x: -PIN_LENGTH,
        y: dataStartY + i * PIN_SPACING,
        direction: "input",
      };
    }

    // Select inputs
    for (let i = 0; i < selectBits; i++) {
      pins[`S${i}`] = {
        x: selectStartX + i * PIN_SPACING,
        y: height / 2 + PIN_LENGTH,
        direction: "input",
      };
    }

    // Output
    pins.Y = {
      x: BODY_WIDTH + PIN_LENGTH,
      y: 0,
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
      max: 16,
      step: 4,
      label: "Input Count",
      description: "Number of data inputs (4, 8, or 16)",
    },
  }),

  onConfigChange: (key, value) => {
    if (key === "inputCount") {
      // Ensure inputCount is a power of 2 (4, 8, or 16)
      const validCounts = [4, 8, 16];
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
    const selectBits = getSelectBits(inputCount);

    // Read select bits
    const selectValues: LogicValue[] = [];
    for (let i = 0; i < selectBits; i++) {
      selectValues.push(getSingleInput(context.input, `S${i}`));
    }

    // Check for invalid select
    if (selectValues.some((v) => v === undefined)) {
      return [{ ticks: 0, output: { Y: undefined } }];
    }
    if (selectValues.some((v) => v === null)) {
      return [{ ticks: 0, output: { Y: null } }];
    }

    // Calculate select index
    let selectIndex = 0;
    for (let i = 0; i < selectBits; i++) {
      if (selectValues[i] === true) {
        selectIndex |= 1 << i;
      }
    }

    // Clamp to valid range
    selectIndex = Math.min(selectIndex, inputCount - 1);

    // Get selected input
    const output = getSingleInput(context.input, `D${selectIndex}`);

    return [{ ticks: 0, output: { Y: output } }];
  },

  Component: MuxNto1Component,

  showcaseSchematic: {
    title: "N-to-1 MUX Demo",
    description: "4-to-1 multiplexer. S0 and S1 select which input (D0-D3) passes to output.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 9,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 70 },
        { id: "D1", type: "VCC", x: 80, y: 120 },
        { id: "D2", type: "GND", x: 80, y: 170 },
        { id: "D3", type: "VCC", x: 80, y: 220 },
        { id: "D4", type: "GND", x: 175, y: 310 },
        { id: "D5", type: "VCC", x: 215, y: 310 },
        { id: "D6", type: "MUX_NTO1", x: 180, y: 145 },
        { id: "D7", type: "LED", x: 290, y: 125 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D6", pinName: "D0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D6", pinName: "D1" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D6", pinName: "D2" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D6", pinName: "D3" } },
        { from: { deviceId: "D4", pinName: "OUT" }, to: { deviceId: "D6", pinName: "S0" } },
        { from: { deviceId: "D5", pinName: "OUT" }, to: { deviceId: "D6", pinName: "S1" } },
        { from: { deviceId: "D6", pinName: "Y" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      { description: "Select 0 -> D0", inputs: { S0: false, S1: false, D0: true, D1: false, D2: false, D3: false }, expectedOutputs: { Y: true } },
      { description: "Select 1 -> D1", inputs: { S0: true, S1: false, D0: false, D1: true, D2: false, D3: false }, expectedOutputs: { Y: true } },
      { description: "Select 2 -> D2", inputs: { S0: false, S1: true, D0: false, D1: false, D2: true, D3: false }, expectedOutputs: { Y: true } },
      { description: "Select 3 -> D3", inputs: { S0: true, S1: true, D0: false, D1: false, D2: false, D3: true }, expectedOutputs: { Y: true } },
    ],
  },
};
