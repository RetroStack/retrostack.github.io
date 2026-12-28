"use client";

/**
 * Bus Driver device definition
 * Array of tri-state buffers with common OE and optional direction control
 * When bidirectional, direction pin controls A→B (DIR=HIGH) or B→A (DIR=LOW)
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
  PinConfiguration,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { BidirectionalPinLine } from "@/tools/logic/lib/devices/shared/BidirectionalPinLine";
import { getRawInput } from "@/tools/logic/lib/utils";

const PIN_SPACING = 16;
const PIN_LENGTH = 20;
const BODY_WIDTH = 50;
const MIN_HEIGHT = 48;

function calculateHeight(busWidth: number): number {
  const needed = (busWidth - 1) * PIN_SPACING + PIN_SPACING + 16; // Extra for OE/DIR
  return Math.max(MIN_HEIGHT, needed);
}

function BusDriverComponent({ x, y, mode, context }: DeviceComponentProps) {
  const busWidth = (context.config.get("busWidth") ?? 4) as number;
  const bidirectional = (context.config.get("bidirectional") ?? false) as boolean;
  const height = calculateHeight(busWidth);
  const dataStartY = -((busWidth - 1) * PIN_SPACING) / 2;

  // OE is at the top
  const oeY = -height / 2 - PIN_LENGTH;
  const oeValue = getRawInput(context.input, context.pinConfig, "OE");
  const oeOpts = context.pinConfig.get("OE") ?? {};

  // DIR is beside OE, at the top, if bidirectional
  const dirY = bidirectional ? -height / 2 - PIN_LENGTH : undefined;
  const dirValue = bidirectional ? getRawInput(context.input, context.pinConfig, "DIR") : undefined;
  const dirOpts = bidirectional ? context.pinConfig.get("DIR") ?? {} : {};

  const isEnabled = oeValue === true;
  const fillColor = mode === "run" && isEnabled ? "rgba(34, 197, 94, 0.1)" : "transparent";

  // Data pins
  const dataPins = [];
  for (let i = 0; i < busWidth; i++) {
    const pinY = dataStartY + i * PIN_SPACING;
    if (bidirectional) {
      const aValue = getRawInput(context.input, context.pinConfig, `A${i}`);
      const bValue = getRawInput(context.input, context.pinConfig, `B${i}`);
      const aOpts = context.pinConfig.get(`A${i}`) ?? {};
      const bOpts = context.pinConfig.get(`B${i}`) ?? {};
      dataPins.push({ index: i, pinY, aValue, bValue, aOpts, bOpts });
    } else {
      const dValue = getRawInput(context.input, context.pinConfig, `D${i}`);
      const qValue = context.output.get(`Q${i}`);
      const dOpts = context.pinConfig.get(`D${i}`) ?? {};
      const qOpts = context.pinConfig.get(`Q${i}`) ?? {};
      dataPins.push({ index: i, pinY, dValue, qValue, dOpts, qOpts });
    }
  }

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* OE pin (top center) */}
      <InputPinLine
        wireX={BODY_WIDTH / 2}
        wireY={oeY}
        orientation="up"
        length={PIN_LENGTH}
        inverted={oeOpts.inverted ?? false}
        terminated={oeOpts.terminated ?? false}
        value={oeValue}
        mode={mode}
      />

      {/* DIR pin (top, offset) - only if bidirectional */}
      {bidirectional && dirY !== undefined && (
        <InputPinLine
          wireX={BODY_WIDTH / 2 + 16}
          wireY={dirY}
          orientation="up"
          length={PIN_LENGTH}
          inverted={dirOpts.inverted ?? false}
          terminated={dirOpts.terminated ?? false}
          value={dirValue}
          mode={mode}
        />
      )}

      {/* Data pins */}
      {dataPins.map((pin) => {
        if (bidirectional) {
          return (
            <g key={pin.index}>
              <BidirectionalPinLine
                x1={-PIN_LENGTH}
                y1={pin.pinY}
                x2={0}
                y2={pin.pinY}
                orientation="left"
                value={pin.aValue}
                mode={mode}
                inverted={pin.aOpts?.inverted ?? false}
                openCollector={pin.aOpts?.openCollector ?? false}
                terminated={pin.aOpts?.terminated ?? false}
              />
              <BidirectionalPinLine
                x1={BODY_WIDTH}
                y1={pin.pinY}
                x2={BODY_WIDTH + PIN_LENGTH}
                y2={pin.pinY}
                orientation="right"
                value={pin.bValue}
                mode={mode}
                inverted={pin.bOpts?.inverted ?? false}
                openCollector={pin.bOpts?.openCollector ?? false}
                terminated={pin.bOpts?.terminated ?? false}
              />
            </g>
          );
        } else {
          return (
            <g key={pin.index}>
              <InputPinLine
                wireX={-PIN_LENGTH}
                wireY={pin.pinY}
                orientation="left"
                length={PIN_LENGTH}
                inverted={pin.dOpts?.inverted ?? false}
                terminated={pin.dOpts?.terminated ?? false}
                value={pin.dValue}
                mode={mode}
              />
              <OutputPinLine
                bodyX={BODY_WIDTH}
                bodyY={pin.pinY}
                orientation="right"
                length={PIN_LENGTH}
                inverted={pin.qOpts?.inverted ?? false}
                openCollector={pin.qOpts?.openCollector ?? false}
                terminated={pin.qOpts?.terminated ?? false}
                value={pin.qValue}
                mode={mode}
              />
            </g>
          );
        }
      })}

      {/* Body rectangle */}
      <rect
        x={0}
        y={-height / 2}
        width={BODY_WIDTH}
        height={height}
        fill={fillColor}
        stroke="white"
        strokeWidth={2}
        rx={2}
        ry={2}
      />

      {/* Direction arrow inside body */}
      <path
        d={bidirectional ? "M 15 0 L 35 0 M 30 -5 L 35 0 L 30 5 M 20 -5 L 15 0 L 20 5" : "M 15 0 L 35 0 M 30 -5 L 35 0 L 30 5"}
        stroke="white"
        strokeWidth={1.5}
        fill="none"
        opacity={0.7}
      />

      {/* Label */}
      <text
        x={BODY_WIDTH / 2}
        y={height / 2 - 8}
        fill="white"
        fontSize={9}
        fontFamily="monospace"
        textAnchor="middle"
      >
        {bidirectional ? "BIDIR" : "BUF"}
      </text>
    </g>
  );
}

export const BUS_DRIVER_DEFINITION: DeviceDefinition = {
  displayName: "Bus Driver",
  description: "Multi-bit tri-state buffer array with enable",
  isBasic: false,
  category: "buffers",

  getLayout: (config) => {
    const busWidth = (config.get("busWidth") as number | undefined) ?? 4;
    const bidirectional = (config.get("bidirectional") as boolean | undefined) ?? false;
    const height = calculateHeight(busWidth);
    const dataStartY = -((busWidth - 1) * PIN_SPACING) / 2;

    const pins: PinConfiguration = {
      OE: { x: BODY_WIDTH / 2, y: -height / 2 - PIN_LENGTH, direction: "input" },
    };

    if (bidirectional) {
      pins.DIR = { x: BODY_WIDTH / 2 + 16, y: -height / 2 - PIN_LENGTH, direction: "input" };
    }

    for (let i = 0; i < busWidth; i++) {
      const pinY = dataStartY + i * PIN_SPACING;
      if (bidirectional) {
        pins[`A${i}`] = { x: -PIN_LENGTH, y: pinY, direction: "bidirectional" };
        pins[`B${i}`] = { x: BODY_WIDTH + PIN_LENGTH, y: pinY, direction: "bidirectional" };
      } else {
        pins[`D${i}`] = { x: -PIN_LENGTH, y: pinY, direction: "input" };
        pins[`Q${i}`] = { x: BODY_WIDTH + PIN_LENGTH, y: pinY, direction: "output", initiator: false };
      }
    }

    return {
      width: BODY_WIDTH,
      height,
      pins,
    };
  },

  getInitialConfig: () => ({
    busWidth: 4,
    bidirectional: false,
  }),

  getConfigMetadata: () => ({
    busWidth: { type: "integer", min: 2, max: 8, label: "Bus Width" },
    bidirectional: { type: "boolean", label: "Bidirectional" },
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const busWidth = (context.config.get("busWidth") ?? 4) as number;
    const bidirectional = (context.config.get("bidirectional") ?? false) as boolean;
    const oe = context.input.get("OE") as LogicValue;

    const output: Record<string, LogicValue> = {};

    if (bidirectional) {
      const dir = context.input.get("DIR") as LogicValue;

      for (let i = 0; i < busWidth; i++) {
        const aValue = context.input.get(`A${i}`) as LogicValue;
        const bValue = context.input.get(`B${i}`) as LogicValue;

        if (oe === undefined || dir === undefined) {
          output[`A${i}`] = undefined;
          output[`B${i}`] = undefined;
        } else if (oe !== true) {
          // Disabled - high-Z on both sides
          output[`A${i}`] = null;
          output[`B${i}`] = null;
        } else if (dir === true) {
          // A → B direction
          output[`A${i}`] = null; // A side is input (high-Z output)
          output[`B${i}`] = aValue; // B gets A's value
        } else {
          // B → A direction
          output[`A${i}`] = bValue; // A gets B's value
          output[`B${i}`] = null; // B side is input (high-Z output)
        }
      }
    } else {
      // Unidirectional mode
      for (let i = 0; i < busWidth; i++) {
        const dValue = context.input.get(`D${i}`) as LogicValue;

        if (oe === undefined) {
          output[`Q${i}`] = undefined;
        } else if (oe === true) {
          output[`Q${i}`] = dValue;
        } else {
          output[`Q${i}`] = null; // high-Z when disabled
        }
      }
    }

    return [
      {
        ticks: 0,
        output,
      },
    ];
  },

  Component: BusDriverComponent,

  testCases: {
    truthTable: [
      {
        description: "Unidirectional: OE enabled passes inputs to outputs",
        config: { busWidth: 2, bidirectional: false },
        inputs: { OE: true, D0: true, D1: false },
        expectedOutputs: { Q0: true, Q1: false },
      },
      {
        description: "Unidirectional: OE disabled outputs high-Z",
        config: { busWidth: 2, bidirectional: false },
        inputs: { OE: false, D0: true, D1: true },
        expectedOutputs: { Q0: null, Q1: null },
      },
      {
        description: "Bidirectional: DIR=HIGH routes A to B",
        config: { busWidth: 2, bidirectional: true },
        inputs: { OE: true, DIR: true, A0: true, A1: false, B0: null, B1: null },
        expectedOutputs: { A0: null, A1: null, B0: true, B1: false },
      },
      {
        description: "Bidirectional: DIR=LOW routes B to A",
        config: { busWidth: 2, bidirectional: true },
        inputs: { OE: true, DIR: false, A0: null, A1: null, B0: true, B1: false },
        expectedOutputs: { A0: true, A1: false, B0: null, B1: null },
      },
      {
        description: "Bidirectional: OE disabled outputs high-Z on both sides",
        config: { busWidth: 2, bidirectional: true },
        inputs: { OE: false, DIR: true, A0: true, A1: true, B0: false, B1: false },
        expectedOutputs: { A0: null, A1: null, B0: null, B1: null },
      },
    ],
  },

  showcaseSchematic: {
    title: "Bus Driver Demo",
    description: "4-bit tri-state buffer array. When OE is HIGH, inputs pass to outputs.",
    width: 350,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 60 },
        { id: "D1", type: "VCC", x: 60, y: 110 },
        { id: "D2", type: "GND", x: 60, y: 160 },
        { id: "D3", type: "VCC", x: 60, y: 210 },
        { id: "D4", type: "VCC", x: 170, y: 20 },
        { id: "D5", type: "BUS_DRIVER", x: 150, y: 135 },
        { id: "D6", type: "LED", x: 260, y: 75 },
        { id: "D7", type: "LED", x: 260, y: 125 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D5", pinName: "D0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D5", pinName: "D1" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D5", pinName: "D2" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D5", pinName: "D3" } },
        { from: { deviceId: "D4", pinName: "OUT" }, to: { deviceId: "D5", pinName: "OE" } },
        { from: { deviceId: "D5", pinName: "Q0" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D5", pinName: "Q1" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
