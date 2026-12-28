"use client";

/**
 * 1-to-N Demultiplexer device definition
 * Routes single input to one of N outputs based on select lines
 * Y[SEL] = D. The outputs that are not selected, and all of them while EN is
 * low, are LOW, or High-Z with "Drive Unselected Outputs LOW" off. The
 * selected output carries D either way: the setting is no polarity.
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

function getSelectBits(outputCount: number): number {
  return Math.ceil(Math.log2(outputCount));
}

function calculateHeight(outputCount: number): number {
  const needed = (outputCount - 1) * PIN_SPACING + PIN_SPACING;
  return Math.max(MIN_HEIGHT, needed);
}

function Demux1toNComponent({ x, y, mode, context }: DeviceComponentProps) {
  const outputCount = (context.config.get("outputCount") ?? 4) as number;
  const selectBits = getSelectBits(outputCount);
  const height = calculateHeight(outputCount);
  const dataStartY = -((outputCount - 1) * PIN_SPACING) / 2;

  // Data input
  const dValue = getRawInput(context.input, context.pinConfig, "D");
  const dOpts = context.pinConfig.get("D") ?? {};

  // Enable input
  const enValue = getRawInput(context.input, context.pinConfig, "EN");
  const enOpts = context.pinConfig.get("EN") ?? {};

  // Output pins
  const outputPins = [];
  for (let i = 0; i < outputCount; i++) {
    const pinName = `Y${i}`;
    const pinY = dataStartY + i * PIN_SPACING;
    const value = context.output.get(pinName);
    const opts = context.pinConfig.get(pinName) ?? {};
    outputPins.push({ pinName, pinY, value, opts, index: i });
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

  const fillColor = mode === "run" && enValue === true ? "rgba(34, 197, 94, 0.1)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Data input pin */}
      <InputPinLine
        wireX={-PIN_LENGTH}
        wireY={0}
        orientation="left"
        length={PIN_LENGTH}
        inverted={dOpts.inverted ?? false}
        terminated={dOpts.terminated ?? false}
        value={dValue}
        mode={mode}
      />
      <text x={4} y={4} fill="white" fontSize={8} fontFamily="monospace">
        D
      </text>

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
          <text x={BODY_WIDTH - 12} y={pinY + 3} fill="white" fontSize={8} fontFamily="monospace">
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

      {/* DEMUX body */}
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
        DEMUX
      </text>
    </g>
  );
}

export const DEMUX_1TON_DEFINITION: DeviceDefinition = {
  displayName: "1-to-N Demux",
  description: "Routes input to one of N outputs based on select",
  isBasic: false,
  category: "mux",

  getLayout: (config) => {
    const outputCount = (config.get("outputCount") as number | undefined) ?? 4;
    const selectBits = getSelectBits(outputCount);
    const height = calculateHeight(outputCount);
    const dataStartY = -((outputCount - 1) * PIN_SPACING) / 2;
    const selectStartX = BODY_WIDTH / 2 - ((selectBits - 1) * PIN_SPACING) / 2;

    const pins: PinConfiguration = {
      D: { x: -PIN_LENGTH, y: 0, direction: "input" },
      EN: { x: BODY_WIDTH / 2, y: -height / 2 - PIN_LENGTH, direction: "input" },
    };

    // Output pins
    for (let i = 0; i < outputCount; i++) {
      pins[`Y${i}`] = {
        x: BODY_WIDTH + PIN_LENGTH,
        y: dataStartY + i * PIN_SPACING,
        direction: "output",
        initiator: false,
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

    return {
      width: BODY_WIDTH,
      height,
      pins,
    };
  },

  getInitialConfig: () => ({
    outputCount: 4,
    activeHighOutputs: true, // When true, the outputs that are not selected are LOW; when false, High-Z
  }),

  getConfigMetadata: () => ({
    outputCount: {
      type: "integer",
      min: 4,
      max: 16,
      step: 4,
      label: "Output Count",
      description: "Number of outputs (4, 8, or 16)",
    },
    activeHighOutputs: {
      type: "boolean",
      // The key is from when this was taken for a polarity, and stays so that saved circuits open.
      label: "Drive Unselected Outputs LOW",
      description: "When on, the outputs that are not selected are LOW. When off, they are High-Z. The selected output carries D either way.",
    },
  }),

  onConfigChange: (key, value) => {
    if (key === "outputCount") {
      const validCounts = [4, 8, 16];
      const closest = validCounts.reduce((prev, curr) =>
        Math.abs(curr - (value as number)) < Math.abs(prev - (value as number)) ? curr : prev
      );
      if (closest !== value) {
        return { outputCount: closest };
      }
    }
    return undefined;
  },

  compute: (context: DeviceContext): ComputeResults => {
    const outputCount = (context.config.get("outputCount") ?? 4) as number;
    const activeHighOutputs = (context.config.get("activeHighOutputs") ?? true) as boolean;
    const selectBits = getSelectBits(outputCount);

    const d = getSingleInput(context.input, "D");
    const en = getSingleInput(context.input, "EN");

    // Read select bits
    const selectValues: LogicValue[] = [];
    for (let i = 0; i < selectBits; i++) {
      selectValues.push(getSingleInput(context.input, `S${i}`));
    }

    const output: Record<string, LogicValue> = {};

    // Handle disabled state
    if (en !== true) {
      const disabledValue = activeHighOutputs ? false : null;
      for (let i = 0; i < outputCount; i++) {
        output[`Y${i}`] = en === undefined ? undefined : disabledValue;
      }
      return [{ ticks: 0, output }];
    }

    // Check for invalid select
    if (selectValues.some((v) => v === undefined)) {
      for (let i = 0; i < outputCount; i++) {
        output[`Y${i}`] = undefined;
      }
      return [{ ticks: 0, output }];
    }
    if (selectValues.some((v) => v === null)) {
      for (let i = 0; i < outputCount; i++) {
        output[`Y${i}`] = null;
      }
      return [{ ticks: 0, output }];
    }

    // Calculate select index
    let selectIndex = 0;
    for (let i = 0; i < selectBits; i++) {
      if (selectValues[i] === true) {
        selectIndex |= 1 << i;
      }
    }
    selectIndex = Math.min(selectIndex, outputCount - 1);

    // Route input to selected output
    const unselectedValue = activeHighOutputs ? false : null;
    for (let i = 0; i < outputCount; i++) {
      output[`Y${i}`] = i === selectIndex ? d : unselectedValue;
    }

    return [{ ticks: 0, output }];
  },

  Component: Demux1toNComponent,

  showcaseSchematic: {
    title: "1-to-N DEMUX Demo",
    description: "Routes input D to selected output (Y0-Y3). EN must be HIGH to enable.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 140 },
        { id: "D1", type: "VCC", x: 165, y: 30 },
        { id: "D2", type: "VCC", x: 145, y: 280 },
        { id: "D3", type: "GND", x: 185, y: 280 },
        { id: "D4", type: "DEMUX_1TON", x: 160, y: 145 },
        { id: "D5", type: "LED", x: 280, y: 75 },
        { id: "D6", type: "LED", x: 280, y: 125 },
        { id: "D7", type: "LED", x: 280, y: 175 },
        { id: "D8", type: "LED", x: 280, y: 225 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "D" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "EN" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D4", pinName: "S0" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D4", pinName: "S1" } },
        { from: { deviceId: "D4", pinName: "Y0" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "Y1" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "Y2" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "Y3" }, to: { deviceId: "D8", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      { description: "Select 0 routes D to Y0", inputs: { EN: true, D: true, S0: false, S1: false }, expectedOutputs: { Y0: true, Y1: false, Y2: false, Y3: false } },
      { description: "Select 1 routes D to Y1", inputs: { EN: true, D: true, S0: true, S1: false }, expectedOutputs: { Y0: false, Y1: true, Y2: false, Y3: false } },
      { description: "Select 2 routes D to Y2", inputs: { EN: true, D: true, S0: false, S1: true }, expectedOutputs: { Y0: false, Y1: false, Y2: true, Y3: false } },
      { description: "Select 3 routes D to Y3", inputs: { EN: true, D: true, S0: true, S1: true }, expectedOutputs: { Y0: false, Y1: false, Y2: false, Y3: true } },
      { description: "EN=LOW disables all outputs", inputs: { EN: false, D: true, S0: false, S1: false }, expectedOutputs: { Y0: false, Y1: false, Y2: false, Y3: false } },
    ],
    sequences: [
      {
        // What the setting is: not a polarity. The selected output follows D, HIGH and LOW, with it off as with it on.
        description: "Drive Unselected Outputs LOW off: the others are High-Z, and the selected output still carries D",
        config: { activeHighOutputs: false },
        steps: [
          { tick: 0, inputs: { EN: true, D: true, S0: true, S1: false }, expectedOutputs: { Y0: null, Y1: true, Y2: null, Y3: null } },
          { tick: 1, inputs: { EN: true, D: false, S0: true, S1: false }, expectedOutputs: { Y0: null, Y1: false, Y2: null, Y3: null } },
          { tick: 2, inputs: { EN: false, D: true, S0: true, S1: false }, expectedOutputs: { Y0: null, Y1: null, Y2: null, Y3: null } },
        ],
      },
      {
        description: "Drive Unselected Outputs LOW on: the selected output carries a LOW D as a LOW",
        steps: [
          { tick: 0, inputs: { EN: true, D: false, S0: true, S1: false }, expectedOutputs: { Y0: false, Y1: false, Y2: false, Y3: false } },
          { tick: 1, inputs: { EN: true, D: true, S0: true, S1: false }, expectedOutputs: { Y0: false, Y1: true, Y2: false, Y3: false } },
        ],
      },
    ],
  },
};
