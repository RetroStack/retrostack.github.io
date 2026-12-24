"use client";

/**
 * FIFO (First-In First-Out) Queue device definition
 * Configurable depth and data width
 * WR rising edge pushes data, RD rising edge pops data
 * FULL and EMPTY status flags
 */

import type {
  DeviceContext,
  PinConfiguration,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { isRisingEdge, getRawInput, getSingleInput } from "@/tools/logic/lib/utils";

const PIN_LENGTH = 20;
const PIN_SPACING = 16;
const BODY_WIDTH = 70;
const MIN_HEIGHT = 120;

function calculateHeight(dataBits: number): number {
  const dataHeight = dataBits * PIN_SPACING;
  const needed = Math.max(dataHeight, 64) + PIN_SPACING * 3;
  return Math.max(MIN_HEIGHT, needed);
}

function FIFOComponent({ x, y, mode, context }: DeviceComponentProps) {
  const depth = (context.config.get("depth") ?? 8) as number;
  const dataBits = (context.config.get("dataBits") ?? 4) as number;
  const height = calculateHeight(dataBits);

  const dataStartY = -((dataBits - 1) * PIN_SPACING) / 2;

  // Control pins
  const wrValue = getRawInput(context.input, context.pinConfig, "WR");
  const rdValue = getRawInput(context.input, context.pinConfig, "RD");
  const clrValue = getRawInput(context.input, context.pinConfig, "CLR");
  const wrOpts = context.pinConfig.get("WR") ?? {};
  const rdOpts = context.pinConfig.get("RD") ?? {};
  const clrOpts = context.pinConfig.get("CLR") ?? {};

  // Status outputs
  const fullValue = context.output.get("FULL");
  const emptyValue = context.output.get("EMPTY");
  const fullOpts = context.pinConfig.get("FULL") ?? {};
  const emptyOpts = context.pinConfig.get("EMPTY") ?? {};

  // Data input pins
  const dinPins = [];
  for (let i = 0; i < dataBits; i++) {
    const pinY = dataStartY + i * PIN_SPACING;
    const value = getRawInput(context.input, context.pinConfig, `D${i}`);
    const opts = context.pinConfig.get(`D${i}`) ?? {};
    dinPins.push({ index: i, pinY, value, opts });
  }

  // Data output pins
  const doutPins = [];
  for (let i = 0; i < dataBits; i++) {
    const pinY = dataStartY + i * PIN_SPACING;
    const value = context.output.get(`Q${i}`);
    const opts = context.pinConfig.get(`Q${i}`) ?? {};
    doutPins.push({ index: i, pinY, value, opts });
  }

  const isActive = mode === "run" && emptyValue === false;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.05)" : "transparent";

  // Get queue length for display
  const queue = (context.state.get("queue") as number[]) ?? [];

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Control pins (top) */}
      <InputPinLine wireX={BODY_WIDTH / 2 - 20} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={wrOpts.inverted ?? false} terminated={wrOpts.terminated ?? false} value={wrValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 26} y={-height / 2 + 12} fill="white" fontSize={7} fontFamily="monospace">WR</text>

      <InputPinLine wireX={BODY_WIDTH / 2} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={rdOpts.inverted ?? false} terminated={rdOpts.terminated ?? false} value={rdValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 6} y={-height / 2 + 22} fill="white" fontSize={7} fontFamily="monospace">RD</text>

      <InputPinLine wireX={BODY_WIDTH / 2 + 20} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={clrOpts.inverted ?? false} terminated={clrOpts.terminated ?? false} value={clrValue} mode={mode} />
      <text x={BODY_WIDTH / 2 + 12} y={-height / 2 + 12} fill="white" fontSize={7} fontFamily="monospace">CLR</text>

      {/* Data input pins (left side) */}
      {dinPins.map(({ index, pinY, value, opts }) => (
        <g key={`D${index}`}>
          <InputPinLine wireX={-PIN_LENGTH} wireY={pinY} orientation="left" length={PIN_LENGTH}
            inverted={opts.inverted ?? false} terminated={opts.terminated ?? false} value={value} mode={mode} />
          <text x={4} y={pinY + 3} fill="white" fontSize={7} fontFamily="monospace">D{index}</text>
        </g>
      ))}

      {/* Data output pins (right side) */}
      {doutPins.map(({ index, pinY, value, opts }) => (
        <g key={`Q${index}`}>
          <OutputPinLine bodyX={BODY_WIDTH} bodyY={pinY} orientation="right" length={PIN_LENGTH}
            inverted={opts.inverted ?? false} openCollector={opts.openCollector ?? false}
            terminated={opts.terminated ?? false} value={value} mode={mode} />
          <text x={BODY_WIDTH - 14} y={pinY + 3} fill="white" fontSize={7} fontFamily="monospace">Q{index}</text>
        </g>
      ))}

      {/* Status outputs (bottom) */}
      <OutputPinLine bodyX={BODY_WIDTH / 2 - 12} bodyY={height / 2} orientation="down" length={PIN_LENGTH}
        inverted={fullOpts.inverted ?? false} openCollector={fullOpts.openCollector ?? false}
        terminated={fullOpts.terminated ?? false} value={fullValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 22} y={height / 2 - 6} fill="white" fontSize={6} fontFamily="monospace">FULL</text>

      <OutputPinLine bodyX={BODY_WIDTH / 2 + 12} bodyY={height / 2} orientation="down" length={PIN_LENGTH}
        inverted={emptyOpts.inverted ?? false} openCollector={emptyOpts.openCollector ?? false}
        terminated={emptyOpts.terminated ?? false} value={emptyValue} mode={mode} />
      <text x={BODY_WIDTH / 2 + 2} y={height / 2 - 6} fill="white" fontSize={6} fontFamily="monospace">EMPTY</text>

      {/* Body */}
      <rect x={0} y={-height / 2} width={BODY_WIDTH} height={height}
        fill={fillColor} stroke="white" strokeWidth={2} />

      {/* Label and status */}
      <text x={BODY_WIDTH / 2} y={-height / 2 + 36} fill="white" fontSize={10} fontFamily="monospace" textAnchor="middle">
        FIFO
      </text>
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={-height / 2 + 48} fill="white" fontSize={8} fontFamily="monospace" textAnchor="middle" opacity={0.7}>
          {queue.length}/{depth}
        </text>
      )}
    </g>
  );
}

export const FIFO_DEFINITION: DeviceDefinition = {
  displayName: "FIFO",
  description: "First-In First-Out queue with FULL/EMPTY flags",
  isBasic: false,
  category: "memory",

  getLayout: (config) => {
    const dataBits = (config.get("dataBits") as number | undefined) ?? 4;
    const height = calculateHeight(dataBits);
    const dataStartY = -((dataBits - 1) * PIN_SPACING) / 2;

    const pins: PinConfiguration = {
      WR: { x: BODY_WIDTH / 2 - 20, y: -height / 2 - PIN_LENGTH, direction: "input" },
      RD: { x: BODY_WIDTH / 2, y: -height / 2 - PIN_LENGTH, direction: "input" },
      CLR: { x: BODY_WIDTH / 2 + 20, y: -height / 2 - PIN_LENGTH, direction: "input" },
      FULL: { x: BODY_WIDTH / 2 - 12, y: height / 2 + PIN_LENGTH, direction: "output", initiator: false },
      EMPTY: { x: BODY_WIDTH / 2 + 12, y: height / 2 + PIN_LENGTH, direction: "output", initiator: false },
    };

    // Data input pins
    for (let i = 0; i < dataBits; i++) {
      pins[`D${i}`] = { x: -PIN_LENGTH, y: dataStartY + i * PIN_SPACING, direction: "input" };
    }

    // Data output pins
    for (let i = 0; i < dataBits; i++) {
      pins[`Q${i}`] = { x: BODY_WIDTH + PIN_LENGTH, y: dataStartY + i * PIN_SPACING, direction: "output", initiator: false };
    }

    return { width: BODY_WIDTH, height, pins };
  },

  getInitialConfig: () => ({
    depth: 8,
    dataBits: 4,
  }),

  getConfigMetadata: (): ConfigMetadata => ({
    depth: { type: "integer", min: 2, max: 16, label: "Depth", description: "Number of entries" },
    dataBits: { type: "integer", min: 1, max: 8, label: "Data Bits" },
  }),

  getInitialState: () => ({
    queue: [] as number[],
    prevWR: false,
    prevRD: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const depth = (context.config.get("depth") ?? 8) as number;
    const dataBits = (context.config.get("dataBits") ?? 4) as number;
    const dataMask = (1 << dataBits) - 1;

    const wr = getSingleInput(context.input, "WR");
    const rd = getSingleInput(context.input, "RD");
    const clr = getSingleInput(context.input, "CLR");
    const prevWR = context.state.get("prevWR") as LogicValue;
    const prevRD = context.state.get("prevRD") as LogicValue;
    let queue = [...(context.state.get("queue") as number[] ?? [])];

    // Clear
    if (clr === true) {
      queue = [];
    } else {
      // Write on WR rising edge (if not full)
      if (isRisingEdge(prevWR, wr) && queue.length < depth) {
        let data = 0;
        for (let i = 0; i < dataBits; i++) {
          const d = getSingleInput(context.input, `D${i}`);
          if (d === true) data |= 1 << i;
        }
        queue.push(data & dataMask);
      }

      // Read on RD rising edge (if not empty)
      if (isRisingEdge(prevRD, rd) && queue.length > 0) {
        queue.shift();
      }
    }

    // Output: front of queue (or 0 if empty)
    const output: Record<string, LogicValue> = {};
    const frontData = queue.length > 0 ? queue[0] : 0;
    for (let i = 0; i < dataBits; i++) {
      output[`Q${i}`] = ((frontData >> i) & 1) === 1;
    }

    // Status flags
    output.FULL = queue.length >= depth;
    output.EMPTY = queue.length === 0;

    return [{ ticks: 0, output, state: { queue, prevWR: wr, prevRD: rd } }];
  },

  Component: FIFOComponent,

  testCases: {
    sequences: [
      {
        description: "Push data and verify EMPTY flag clears",
        config: { depth: 4, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { WR: false, RD: false, CLR: false, D0: true, D1: false, D2: true, D3: false }, expectedOutputs: { EMPTY: true, FULL: false } },
          { tick: 1, inputs: { WR: true, RD: false, CLR: false, D0: true, D1: false, D2: true, D3: false }, expectedOutputs: { EMPTY: false, FULL: false, Q0: true, Q1: false, Q2: true, Q3: false } },
        ],
      },
      {
        description: "FIFO order: first in first out",
        config: { depth: 4, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { WR: false, RD: false, CLR: false, D0: true, D1: false, D2: false, D3: false } },
          { tick: 1, inputs: { WR: true, RD: false, CLR: false, D0: true, D1: false, D2: false, D3: false } },
          { tick: 2, inputs: { WR: false, RD: false, CLR: false, D0: false, D1: true, D2: false, D3: false } },
          { tick: 3, inputs: { WR: true, RD: false, CLR: false, D0: false, D1: true, D2: false, D3: false } },
          { tick: 4, inputs: { WR: false, RD: false, CLR: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: true, Q1: false, Q2: false, Q3: false } },
          { tick: 5, inputs: { WR: false, RD: true, CLR: false, D0: false, D1: false, D2: false, D3: false } },
          { tick: 6, inputs: { WR: false, RD: false, CLR: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: true, Q2: false, Q3: false } },
        ],
      },
      {
        description: "FULL flag when queue is full",
        config: { depth: 2, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { WR: false, RD: false, CLR: false, D0: true, D1: false, D2: false, D3: false } },
          { tick: 1, inputs: { WR: true, RD: false, CLR: false, D0: true, D1: false, D2: false, D3: false }, expectedOutputs: { FULL: false } },
          { tick: 2, inputs: { WR: false, RD: false, CLR: false, D0: false, D1: true, D2: false, D3: false } },
          { tick: 3, inputs: { WR: true, RD: false, CLR: false, D0: false, D1: true, D2: false, D3: false }, expectedOutputs: { FULL: true } },
        ],
      },
      {
        description: "Clear empties the queue",
        config: { depth: 4, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { WR: false, RD: false, CLR: false, D0: true, D1: true, D2: true, D3: true } },
          { tick: 1, inputs: { WR: true, RD: false, CLR: false, D0: true, D1: true, D2: true, D3: true }, expectedOutputs: { EMPTY: false } },
          { tick: 2, inputs: { WR: false, RD: false, CLR: true, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { EMPTY: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "FIFO Demo",
    description: "8-deep × 4-bit FIFO. Pulse WR to push data, RD to pop. EMPTY/FULL show status.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 100, y: 30 },
        { id: "D1", type: "PUSH_BUTTON", x: 70, y: 60 },
        { id: "D2", type: "VCC", x: 160, y: 30 },
        { id: "D3", type: "PUSH_BUTTON", x: 130, y: 60 },
        { id: "D4", type: "GND", x: 210, y: 30 },
        { id: "D5", type: "FIFO", x: 160, y: 180, config: { depth: 8, dataBits: 4 } },
        { id: "D6", type: "LED", x: 300, y: 270 },
        { id: "D7", type: "LED", x: 340, y: 270 },
        // A released button drives nothing: without the pull-down the clock rests at High-Z,
        // and a step from High-Z to HIGH is no rising edge, so a click never clocked the part.
        { id: "D8", type: "PULL_DOWN_RESISTOR", x: 30, y: 130 },
        { id: "D9", type: "PULL_DOWN_RESISTOR", x: 70, y: 130 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D5", pinName: "WR" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D3", pinName: "B" }, to: { deviceId: "D5", pinName: "RD" } },
        { from: { deviceId: "D4", pinName: "OUT" }, to: { deviceId: "D5", pinName: "CLR" } },
        { from: { deviceId: "D5", pinName: "FULL" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D5", pinName: "EMPTY" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D8", pinName: "IO" }, to: { deviceId: "D5", pinName: "WR" } },
        { from: { deviceId: "D9", pinName: "IO" }, to: { deviceId: "D5", pinName: "RD" } },
      ],
    },
  },
};
