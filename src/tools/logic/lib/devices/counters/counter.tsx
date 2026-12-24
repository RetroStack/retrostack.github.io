"use client";

/**
 * N-bit Binary Counter device definition
 * Configurable up counter with CLR, EN, LOAD, and parallel data inputs
 * TC (terminal count) goes HIGH when counter reaches maximum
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
const BODY_WIDTH = 60;
const MIN_HEIGHT = 100;

function calculateHeight(bits: number): number {
  const needed = Math.max(bits, 4) * PIN_SPACING + PIN_SPACING * 2;
  return Math.max(MIN_HEIGHT, needed);
}

/**
 * Where the terminal-count output is: a pin spacing up from the bottom of the
 * body, and at least a pin spacing below the last count output. It was the
 * first alone, which from five bits on is half a spacing below the last Q: a
 * click finds the first pin within reach, TC comes first, and at six and at
 * seven bits the last Q could not be wired by hand.
 */
function terminalCountY(bits: number): number {
  const lastQ = ((bits - 1) * PIN_SPACING) / 2;
  return Math.max(calculateHeight(bits) / 2 - PIN_SPACING, lastQ + PIN_SPACING);
}

function CounterComponent({ x, y, mode, context }: DeviceComponentProps) {
  const bits = (context.config.get("bits") ?? 4) as number;
  const height = calculateHeight(bits);
  const dataStartY = -((bits - 1) * PIN_SPACING) / 2;

  const clkValue = getRawInput(context.input, context.pinConfig, "CLK");
  const clrValue = getRawInput(context.input, context.pinConfig, "CLR");
  const enValue = getRawInput(context.input, context.pinConfig, "EN");
  const loadValue = getRawInput(context.input, context.pinConfig, "LOAD");

  const clkOpts = context.pinConfig.get("CLK") ?? {};
  const clrOpts = context.pinConfig.get("CLR") ?? {};
  const enOpts = context.pinConfig.get("EN") ?? {};
  const loadOpts = context.pinConfig.get("LOAD") ?? {};

  const tcValue = context.output.get("TC");
  const tcOpts = context.pinConfig.get("TC") ?? {};

  // Data/output pins
  const pins = [];
  for (let i = 0; i < bits; i++) {
    const pinY = dataStartY + i * PIN_SPACING;
    const dValue = getRawInput(context.input, context.pinConfig, `D${i}`);
    const qValue = context.output.get(`Q${i}`);
    const dOpts = context.pinConfig.get(`D${i}`) ?? {};
    const qOpts = context.pinConfig.get(`Q${i}`) ?? {};
    pins.push({ index: i, pinY, dValue, qValue, dOpts, qOpts });
  }

  const isActive = mode === "run" && tcValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Control pins (top) */}
      <InputPinLine wireX={BODY_WIDTH / 2 - 20} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={clkOpts.inverted ?? false} terminated={clkOpts.terminated ?? false} value={clkValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 24} y={-height / 2 + 12} fill="white" fontSize={7} fontFamily="monospace">CLK</text>

      <InputPinLine wireX={BODY_WIDTH / 2} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={clrOpts.inverted ?? false} terminated={clrOpts.terminated ?? false} value={clrValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 6} y={-height / 2 + 22} fill="white" fontSize={7} fontFamily="monospace">CLR</text>

      <InputPinLine wireX={BODY_WIDTH / 2 + 20} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={enOpts.inverted ?? false} terminated={enOpts.terminated ?? false} value={enValue} mode={mode} />
      <text x={BODY_WIDTH / 2 + 12} y={-height / 2 + 12} fill="white" fontSize={7} fontFamily="monospace">EN</text>

      {/* LOAD pin (bottom) */}
      <InputPinLine wireX={BODY_WIDTH / 2} wireY={height / 2 + PIN_LENGTH} orientation="down" length={PIN_LENGTH}
        inverted={loadOpts.inverted ?? false} terminated={loadOpts.terminated ?? false} value={loadValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 10} y={height / 2 - 6} fill="white" fontSize={7} fontFamily="monospace">LOAD</text>

      {/* Data inputs and outputs */}
      {pins.map(({ index, pinY, dValue, qValue, dOpts, qOpts }) => (
        <g key={index}>
          <InputPinLine wireX={-PIN_LENGTH} wireY={pinY} orientation="left" length={PIN_LENGTH}
            inverted={dOpts.inverted ?? false} terminated={dOpts.terminated ?? false} value={dValue} mode={mode} />
          <text x={4} y={pinY + 3} fill="white" fontSize={7} fontFamily="monospace">D{index}</text>

          <OutputPinLine bodyX={BODY_WIDTH} bodyY={pinY} orientation="right" length={PIN_LENGTH}
            inverted={qOpts.inverted ?? false} openCollector={qOpts.openCollector ?? false}
            terminated={qOpts.terminated ?? false} value={qValue} mode={mode} />
          <text x={BODY_WIDTH - 14} y={pinY + 3} fill="white" fontSize={7} fontFamily="monospace">Q{index}</text>
        </g>
      ))}

      {/* TC output */}
      <OutputPinLine bodyX={BODY_WIDTH} bodyY={terminalCountY(bits)} orientation="right" length={PIN_LENGTH}
        inverted={tcOpts.inverted ?? false} openCollector={tcOpts.openCollector ?? false}
        terminated={tcOpts.terminated ?? false} value={tcValue} mode={mode} />
      <text x={BODY_WIDTH - 14} y={terminalCountY(bits) + 3} fill="white" fontSize={7} fontFamily="monospace">TC</text>

      {/* Body */}
      <rect x={0} y={-height / 2} width={BODY_WIDTH} height={height}
        fill={fillColor} stroke="white" strokeWidth={2} />

      {/* Label */}
      <text x={BODY_WIDTH / 2} y={0} fill="white" fontSize={9} fontFamily="monospace" textAnchor="middle">
        CTR
      </text>
    </g>
  );
}

export const COUNTER_DEFINITION: DeviceDefinition = {
  displayName: "Binary Counter",
  description: "N-bit up counter with load, enable, and clear",
  isBasic: false,
  category: "counters",

  getLayout: (config) => {
    const bits = (config.get("bits") as number | undefined) ?? 4;
    const height = calculateHeight(bits);
    const dataStartY = -((bits - 1) * PIN_SPACING) / 2;

    const pins: PinConfiguration = {
      CLK: { x: BODY_WIDTH / 2 - 20, y: -height / 2 - PIN_LENGTH, direction: "input" },
      CLR: { x: BODY_WIDTH / 2, y: -height / 2 - PIN_LENGTH, direction: "input" },
      EN: { x: BODY_WIDTH / 2 + 20, y: -height / 2 - PIN_LENGTH, direction: "input" },
      LOAD: { x: BODY_WIDTH / 2, y: height / 2 + PIN_LENGTH, direction: "input" },
      TC: { x: BODY_WIDTH + PIN_LENGTH, y: terminalCountY(bits), direction: "output", initiator: false },
    };

    for (let i = 0; i < bits; i++) {
      const pinY = dataStartY + i * PIN_SPACING;
      pins[`D${i}`] = { x: -PIN_LENGTH, y: pinY, direction: "input" };
      pins[`Q${i}`] = { x: BODY_WIDTH + PIN_LENGTH, y: pinY, direction: "output", initiator: false };
    }

    return { width: BODY_WIDTH, height, pins };
  },

  getInitialConfig: () => ({ bits: 4 }),

  getConfigMetadata: (): ConfigMetadata => ({
    bits: { type: "integer", min: 2, max: 8, label: "Bit Width" },
  }),

  getInitialState: () => ({ count: 0, prevClk: false }),

  compute: (context: DeviceContext): ComputeResults => {
    const bits = (context.config.get("bits") ?? 4) as number;
    const maxCount = (1 << bits) - 1;

    const clk = getSingleInput(context.input, "CLK");
    const clr = getSingleInput(context.input, "CLR");
    const en = getSingleInput(context.input, "EN");
    const load = getSingleInput(context.input, "LOAD");

    let count = (context.state.get("count") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    // Async clear
    if (clr === true) {
      count = 0;
    }
    // Rising edge actions
    else if (isRisingEdge(prevClk, clk)) {
      // Load has priority over count
      if (load === true) {
        count = 0;
        for (let i = 0; i < bits; i++) {
          const d = getSingleInput(context.input, `D${i}`);
          if (d === true) {
            count |= 1 << i;
          }
        }
      }
      // Count when enabled
      else if (en === true) {
        count = (count + 1) & maxCount;
      }
    }

    // Generate outputs
    const output: Record<string, LogicValue> = {};
    for (let i = 0; i < bits; i++) {
      output[`Q${i}`] = ((count >> i) & 1) === 1;
    }
    output.TC = count === maxCount;

    return [{ ticks: 0, output, state: { count, prevClk: clk } }];
  },

  Component: CounterComponent,

  testCases: {
    sequences: [
      {
        description: "Count up on clock edges when enabled",
        steps: [
          { tick: 0, inputs: { CLK: false, CLR: false, EN: true, LOAD: false, D0: false, D1: false, D2: false, D3: false } },
          { tick: 1, inputs: { CLK: true, CLR: false, EN: true, LOAD: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: true, Q1: false, Q2: false, Q3: false, TC: false } },
          { tick: 2, inputs: { CLK: false, CLR: false, EN: true, LOAD: false, D0: false, D1: false, D2: false, D3: false } },
          { tick: 3, inputs: { CLK: true, CLR: false, EN: true, LOAD: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: true, Q2: false, Q3: false, TC: false } },
        ],
      },
      {
        description: "Clear resets counter asynchronously",
        steps: [
          { tick: 0, inputs: { CLK: false, CLR: false, EN: true, LOAD: false, D0: false, D1: false, D2: false, D3: false } },
          { tick: 1, inputs: { CLK: true, CLR: false, EN: true, LOAD: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: true, Q1: false, Q2: false, Q3: false } },
          { tick: 2, inputs: { CLK: false, CLR: true, EN: true, LOAD: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: false, Q2: false, Q3: false } },
        ],
      },
      {
        description: "Load parallel data on clock edge",
        steps: [
          { tick: 0, inputs: { CLK: false, CLR: false, EN: true, LOAD: true, D0: true, D1: false, D2: true, D3: false } },
          { tick: 1, inputs: { CLK: true, CLR: false, EN: true, LOAD: true, D0: true, D1: false, D2: true, D3: false }, expectedOutputs: { Q0: true, Q1: false, Q2: true, Q3: false } },
        ],
      },
      {
        description: "TC goes high at maximum count (15 for 4-bit)",
        config: { bits: 4 },
        steps: [
          { tick: 0, inputs: { CLK: false, CLR: false, EN: true, LOAD: true, D0: false, D1: true, D2: true, D3: true } },
          { tick: 1, inputs: { CLK: true, CLR: false, EN: true, LOAD: true, D0: false, D1: true, D2: true, D3: true }, expectedOutputs: { Q0: false, Q1: true, Q2: true, Q3: true, TC: false } },
          { tick: 2, inputs: { CLK: false, CLR: false, EN: true, LOAD: false, D0: false, D1: false, D2: false, D3: false } },
          { tick: 3, inputs: { CLK: true, CLR: false, EN: true, LOAD: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: true, Q1: true, Q2: true, Q3: true, TC: true } },
        ],
      },
      {
        description: "EN=LOW prevents counting",
        steps: [
          { tick: 0, inputs: { CLK: false, CLR: false, EN: false, LOAD: false, D0: false, D1: false, D2: false, D3: false } },
          { tick: 1, inputs: { CLK: true, CLR: false, EN: false, LOAD: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: false, Q2: false, Q3: false } },
          { tick: 2, inputs: { CLK: false, CLR: false, EN: false, LOAD: false, D0: false, D1: false, D2: false, D3: false } },
          { tick: 3, inputs: { CLK: true, CLR: false, EN: false, LOAD: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: false, Q2: false, Q3: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "Binary Counter Demo",
    description: "4-bit counter. Click CLK button to count up. EN must be HIGH. TC goes HIGH at 15.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 11,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 30 },
        { id: "D1", type: "PUSH_BUTTON", x: 80, y: 60 },
        { id: "D2", type: "GND", x: 150, y: 30 },
        { id: "D3", type: "VCC", x: 200, y: 30 },
        { id: "D4", type: "GND", x: 150, y: 300 },
        { id: "D5", type: "COUNTER", x: 145, y: 165, config: { bits: 4 } },
        { id: "D6", type: "LED", x: 280, y: 105 },
        { id: "D7", type: "LED", x: 280, y: 155 },
        { id: "D8", type: "LED", x: 280, y: 205 },
        // A released button drives nothing: without the pull-down the clock rests at High-Z,
        // and a step from High-Z to HIGH is no rising edge, so a click never clocked the part.
        { id: "D9", type: "PULL_DOWN_RESISTOR", x: 40, y: 120 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D5", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D5", pinName: "CLR" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D5", pinName: "EN" } },
        { from: { deviceId: "D4", pinName: "OUT" }, to: { deviceId: "D5", pinName: "LOAD" } },
        { from: { deviceId: "D5", pinName: "Q0" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D5", pinName: "Q1" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D5", pinName: "TC" }, to: { deviceId: "D8", pinName: "IN" } },
        { from: { deviceId: "D9", pinName: "IO" }, to: { deviceId: "D5", pinName: "CLK" } },
      ],
    },
  },
};
