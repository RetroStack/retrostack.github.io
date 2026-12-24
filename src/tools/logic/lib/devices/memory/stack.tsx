"use client";

/**
 * Stack (LIFO - Last-In First-Out) device definition
 * Configurable depth and data width
 * PUSH rising edge pushes data, POP rising edge pops data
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

function StackComponent({ x, y, mode, context }: DeviceComponentProps) {
  const depth = (context.config.get("depth") ?? 8) as number;
  const dataBits = (context.config.get("dataBits") ?? 4) as number;
  const height = calculateHeight(dataBits);

  const dataStartY = -((dataBits - 1) * PIN_SPACING) / 2;

  // Control pins
  const pushValue = getRawInput(context.input, context.pinConfig, "PUSH");
  const popValue = getRawInput(context.input, context.pinConfig, "POP");
  const clrValue = getRawInput(context.input, context.pinConfig, "CLR");
  const pushOpts = context.pinConfig.get("PUSH") ?? {};
  const popOpts = context.pinConfig.get("POP") ?? {};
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

  // Get stack length for display
  const stack = (context.state.get("stack") as number[]) ?? [];

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Control pins (top) */}
      <InputPinLine wireX={BODY_WIDTH / 2 - 20} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={pushOpts.inverted ?? false} terminated={pushOpts.terminated ?? false} value={pushValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 30} y={-height / 2 + 12} fill="white" fontSize={6} fontFamily="monospace">PUSH</text>

      <InputPinLine wireX={BODY_WIDTH / 2} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={popOpts.inverted ?? false} terminated={popOpts.terminated ?? false} value={popValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 8} y={-height / 2 + 22} fill="white" fontSize={6} fontFamily="monospace">POP</text>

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
        STACK
      </text>
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={-height / 2 + 48} fill="white" fontSize={8} fontFamily="monospace" textAnchor="middle" opacity={0.7}>
          {stack.length}/{depth}
        </text>
      )}
    </g>
  );
}

export const STACK_DEFINITION: DeviceDefinition = {
  displayName: "Stack",
  description: "Last-In First-Out stack with FULL/EMPTY flags",
  isBasic: false,
  category: "memory",

  getLayout: (config) => {
    const dataBits = (config.get("dataBits") as number | undefined) ?? 4;
    const height = calculateHeight(dataBits);
    const dataStartY = -((dataBits - 1) * PIN_SPACING) / 2;

    const pins: PinConfiguration = {
      PUSH: { x: BODY_WIDTH / 2 - 20, y: -height / 2 - PIN_LENGTH, direction: "input" },
      POP: { x: BODY_WIDTH / 2, y: -height / 2 - PIN_LENGTH, direction: "input" },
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
    stack: [] as number[],
    prevPUSH: false,
    prevPOP: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const depth = (context.config.get("depth") ?? 8) as number;
    const dataBits = (context.config.get("dataBits") ?? 4) as number;
    const dataMask = (1 << dataBits) - 1;

    const push = getSingleInput(context.input, "PUSH");
    const pop = getSingleInput(context.input, "POP");
    const clr = getSingleInput(context.input, "CLR");
    const prevPUSH = context.state.get("prevPUSH") as LogicValue;
    const prevPOP = context.state.get("prevPOP") as LogicValue;
    let stack = [...(context.state.get("stack") as number[] ?? [])];

    // Clear
    if (clr === true) {
      stack = [];
    } else {
      // Push on PUSH rising edge (if not full)
      if (isRisingEdge(prevPUSH, push) && stack.length < depth) {
        let data = 0;
        for (let i = 0; i < dataBits; i++) {
          const d = getSingleInput(context.input, `D${i}`);
          if (d === true) data |= 1 << i;
        }
        stack.push(data & dataMask);
      }

      // Pop on POP rising edge (if not empty)
      if (isRisingEdge(prevPOP, pop) && stack.length > 0) {
        stack.pop();
      }
    }

    // Output: top of stack (or 0 if empty)
    const output: Record<string, LogicValue> = {};
    const topData = stack.length > 0 ? stack[stack.length - 1] : 0;
    for (let i = 0; i < dataBits; i++) {
      output[`Q${i}`] = ((topData >> i) & 1) === 1;
    }

    // Status flags
    output.FULL = stack.length >= depth;
    output.EMPTY = stack.length === 0;

    return [{ ticks: 0, output, state: { stack, prevPUSH: push, prevPOP: pop } }];
  },

  Component: StackComponent,

  testCases: {
    sequences: [
      {
        description: "Push data and verify EMPTY flag clears",
        config: { depth: 4, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { PUSH: false, POP: false, CLR: false, D0: true, D1: false, D2: true, D3: false }, expectedOutputs: { EMPTY: true, FULL: false } },
          { tick: 1, inputs: { PUSH: true, POP: false, CLR: false, D0: true, D1: false, D2: true, D3: false }, expectedOutputs: { EMPTY: false, FULL: false, Q0: true, Q1: false, Q2: true, Q3: false } },
        ],
      },
      {
        description: "LIFO order: last in first out",
        config: { depth: 4, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { PUSH: false, POP: false, CLR: false, D0: true, D1: false, D2: false, D3: false } },
          { tick: 1, inputs: { PUSH: true, POP: false, CLR: false, D0: true, D1: false, D2: false, D3: false } },
          { tick: 2, inputs: { PUSH: false, POP: false, CLR: false, D0: false, D1: true, D2: false, D3: false } },
          { tick: 3, inputs: { PUSH: true, POP: false, CLR: false, D0: false, D1: true, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: true, Q2: false, Q3: false } },
          { tick: 4, inputs: { PUSH: false, POP: true, CLR: false, D0: false, D1: false, D2: false, D3: false } },
          { tick: 5, inputs: { PUSH: false, POP: false, CLR: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: true, Q1: false, Q2: false, Q3: false } },
        ],
      },
      {
        description: "FULL flag when stack is full",
        config: { depth: 2, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { PUSH: false, POP: false, CLR: false, D0: true, D1: false, D2: false, D3: false } },
          { tick: 1, inputs: { PUSH: true, POP: false, CLR: false, D0: true, D1: false, D2: false, D3: false }, expectedOutputs: { FULL: false } },
          { tick: 2, inputs: { PUSH: false, POP: false, CLR: false, D0: false, D1: true, D2: false, D3: false } },
          { tick: 3, inputs: { PUSH: true, POP: false, CLR: false, D0: false, D1: true, D2: false, D3: false }, expectedOutputs: { FULL: true } },
        ],
      },
      {
        description: "Clear empties the stack",
        config: { depth: 4, dataBits: 4 },
        steps: [
          { tick: 0, inputs: { PUSH: false, POP: false, CLR: false, D0: true, D1: true, D2: true, D3: true } },
          { tick: 1, inputs: { PUSH: true, POP: false, CLR: false, D0: true, D1: true, D2: true, D3: true }, expectedOutputs: { EMPTY: false } },
          { tick: 2, inputs: { PUSH: false, POP: false, CLR: true, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { EMPTY: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "Stack Demo",
    description: "8-deep × 4-bit LIFO stack. PUSH adds to top, POP removes from top.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 90, y: 30 },
        { id: "D1", type: "PUSH_BUTTON", x: 60, y: 60 },
        { id: "D2", type: "VCC", x: 160, y: 30 },
        { id: "D3", type: "PUSH_BUTTON", x: 130, y: 60 },
        { id: "D4", type: "GND", x: 220, y: 30 },
        { id: "D5", type: "STACK", x: 160, y: 180, config: { depth: 8, dataBits: 4 } },
        { id: "D6", type: "LED", x: 300, y: 270 },
        { id: "D7", type: "LED", x: 340, y: 270 },
        // A released button drives nothing: without the pull-down the clock rests at High-Z,
        // and a step from High-Z to HIGH is no rising edge, so a click never clocked the part.
        { id: "D8", type: "PULL_DOWN_RESISTOR", x: 30, y: 130 },
        { id: "D9", type: "PULL_DOWN_RESISTOR", x: 70, y: 130 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D5", pinName: "PUSH" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D3", pinName: "B" }, to: { deviceId: "D5", pinName: "POP" } },
        { from: { deviceId: "D4", pinName: "OUT" }, to: { deviceId: "D5", pinName: "CLR" } },
        { from: { deviceId: "D5", pinName: "FULL" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D5", pinName: "EMPTY" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D8", pinName: "IO" }, to: { deviceId: "D5", pinName: "PUSH" } },
        { from: { deviceId: "D9", pinName: "IO" }, to: { deviceId: "D5", pinName: "POP" } },
      ],
    },
  },
};
