"use client";

/**
 * Universal Shift Register device definition
 * N-bit shift register with mode select:
 * S1 S0 Mode
 * 0  0  Hold
 * 0  1  Shift right (toward Q0)
 * 1  0  Shift left (toward Qn)
 * 1  1  Parallel load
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
const MIN_HEIGHT = 100;

function calculateHeight(bits: number): number {
  const needed = Math.max(bits, 4) * PIN_SPACING + PIN_SPACING * 2;
  return Math.max(MIN_HEIGHT, needed);
}

function ShiftRegisterComponent({ x, y, mode, context }: DeviceComponentProps) {
  const bits = (context.config.get("bits") ?? 4) as number;
  const height = calculateHeight(bits);
  const dataStartY = -((bits - 1) * PIN_SPACING) / 2;

  const clkValue = getRawInput(context.input, context.pinConfig, "CLK");
  const clrValue = getRawInput(context.input, context.pinConfig, "CLR");
  const s0Value = getRawInput(context.input, context.pinConfig, "S0");
  const s1Value = getRawInput(context.input, context.pinConfig, "S1");
  const srValue = getRawInput(context.input, context.pinConfig, "SR");
  const slValue = getRawInput(context.input, context.pinConfig, "SL");

  const clkOpts = context.pinConfig.get("CLK") ?? {};
  const clrOpts = context.pinConfig.get("CLR") ?? {};
  const s0Opts = context.pinConfig.get("S0") ?? {};
  const s1Opts = context.pinConfig.get("S1") ?? {};
  const srOpts = context.pinConfig.get("SR") ?? {};
  const slOpts = context.pinConfig.get("SL") ?? {};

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

  const isActive = mode === "run";
  const fillColor = isActive ? "rgba(34, 197, 94, 0.05)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Control pins (top) */}
      <InputPinLine wireX={BODY_WIDTH / 2 - 24} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={clkOpts.inverted ?? false} terminated={clkOpts.terminated ?? false} value={clkValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 30} y={-height / 2 + 12} fill="white" fontSize={7} fontFamily="monospace">CLK</text>

      <InputPinLine wireX={BODY_WIDTH / 2 - 8} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={clrOpts.inverted ?? false} terminated={clrOpts.terminated ?? false} value={clrValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 12} y={-height / 2 + 22} fill="white" fontSize={7} fontFamily="monospace">CLR</text>

      <InputPinLine wireX={BODY_WIDTH / 2 + 8} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={s0Opts.inverted ?? false} terminated={s0Opts.terminated ?? false} value={s0Value} mode={mode} />
      <text x={BODY_WIDTH / 2 + 4} y={-height / 2 + 12} fill="white" fontSize={7} fontFamily="monospace">S0</text>

      <InputPinLine wireX={BODY_WIDTH / 2 + 24} wireY={-height / 2 - PIN_LENGTH} orientation="up" length={PIN_LENGTH}
        inverted={s1Opts.inverted ?? false} terminated={s1Opts.terminated ?? false} value={s1Value} mode={mode} />
      <text x={BODY_WIDTH / 2 + 20} y={-height / 2 + 22} fill="white" fontSize={7} fontFamily="monospace">S1</text>

      {/* Serial inputs (bottom) */}
      <InputPinLine wireX={BODY_WIDTH / 2 - 12} wireY={height / 2 + PIN_LENGTH} orientation="down" length={PIN_LENGTH}
        inverted={srOpts.inverted ?? false} terminated={srOpts.terminated ?? false} value={srValue} mode={mode} />
      <text x={BODY_WIDTH / 2 - 18} y={height / 2 - 6} fill="white" fontSize={7} fontFamily="monospace">SR</text>

      <InputPinLine wireX={BODY_WIDTH / 2 + 12} wireY={height / 2 + PIN_LENGTH} orientation="down" length={PIN_LENGTH}
        inverted={slOpts.inverted ?? false} terminated={slOpts.terminated ?? false} value={slValue} mode={mode} />
      <text x={BODY_WIDTH / 2 + 6} y={height / 2 - 6} fill="white" fontSize={7} fontFamily="monospace">SL</text>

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

      {/* Body */}
      <rect x={0} y={-height / 2} width={BODY_WIDTH} height={height}
        fill={fillColor} stroke="white" strokeWidth={2} />

      {/* Label */}
      <text x={BODY_WIDTH / 2} y={0} fill="white" fontSize={9} fontFamily="monospace" textAnchor="middle">
        SHIFT
      </text>
    </g>
  );
}

export const SHIFT_REGISTER_DEFINITION: DeviceDefinition = {
  displayName: "Shift Register",
  description: "Universal N-bit shift register with hold/left/right/load modes",
  isBasic: false,
  category: "registers",

  getLayout: (config) => {
    const bits = (config.get("bits") as number | undefined) ?? 4;
    const height = calculateHeight(bits);
    const dataStartY = -((bits - 1) * PIN_SPACING) / 2;

    const pins: PinConfiguration = {
      CLK: { x: BODY_WIDTH / 2 - 24, y: -height / 2 - PIN_LENGTH, direction: "input" },
      CLR: { x: BODY_WIDTH / 2 - 8, y: -height / 2 - PIN_LENGTH, direction: "input" },
      S0: { x: BODY_WIDTH / 2 + 8, y: -height / 2 - PIN_LENGTH, direction: "input" },
      S1: { x: BODY_WIDTH / 2 + 24, y: -height / 2 - PIN_LENGTH, direction: "input" },
      SR: { x: BODY_WIDTH / 2 - 12, y: height / 2 + PIN_LENGTH, direction: "input" },
      SL: { x: BODY_WIDTH / 2 + 12, y: height / 2 + PIN_LENGTH, direction: "input" },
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

  getInitialState: () => ({ data: 0, prevClk: false }),

  compute: (context: DeviceContext): ComputeResults => {
    const bits = (context.config.get("bits") ?? 4) as number;
    const maxValue = (1 << bits) - 1;

    const clk = getSingleInput(context.input, "CLK");
    const clr = getSingleInput(context.input, "CLR");
    const s0 = getSingleInput(context.input, "S0");
    const s1 = getSingleInput(context.input, "S1");
    const sr = getSingleInput(context.input, "SR"); // Serial in for right shift
    const sl = getSingleInput(context.input, "SL"); // Serial in for left shift

    let data = (context.state.get("data") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    // Async clear
    if (clr === true) {
      data = 0;
    }
    // Rising edge actions
    else if (isRisingEdge(prevClk, clk)) {
      // Determine mode
      const mode = ((s1 === true ? 1 : 0) << 1) | (s0 === true ? 1 : 0);

      switch (mode) {
        case 0: // Hold
          break;
        case 1: // Shift right (MSB ← SR, others shift down)
          data = (data >> 1) & maxValue;
          if (sr === true) {
            data |= 1 << (bits - 1);
          }
          break;
        case 2: // Shift left (LSB ← SL, others shift up)
          data = (data << 1) & maxValue;
          if (sl === true) {
            data |= 1;
          }
          break;
        case 3: // Parallel load
          data = 0;
          for (let i = 0; i < bits; i++) {
            const d = getSingleInput(context.input, `D${i}`);
            if (d === true) {
              data |= 1 << i;
            }
          }
          break;
      }
    }

    // Generate outputs
    const output: Record<string, LogicValue> = {};
    for (let i = 0; i < bits; i++) {
      output[`Q${i}`] = ((data >> i) & 1) === 1;
    }

    return [{ ticks: 0, output, state: { data, prevClk: clk } }];
  },

  Component: ShiftRegisterComponent,

  testCases: {
    sequences: [
      {
        description: "Hold mode (S1=0, S0=0) retains data",
        steps: [
          { tick: 0, inputs: { CLK: false, CLR: false, S0: false, S1: false, SR: false, SL: false, D0: true, D1: true, D2: false, D3: false } },
          { tick: 1, inputs: { CLK: true, CLR: false, S0: true, S1: true, SR: false, SL: false, D0: true, D1: true, D2: false, D3: false }, expectedOutputs: { Q0: true, Q1: true, Q2: false, Q3: false } },
          { tick: 2, inputs: { CLK: false, CLR: false, S0: false, S1: false, SR: false, SL: false, D0: false, D1: false, D2: false, D3: false } },
          { tick: 3, inputs: { CLK: true, CLR: false, S0: false, S1: false, SR: false, SL: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: true, Q1: true, Q2: false, Q3: false } },
        ],
      },
      {
        description: "Shift right (S1=0, S0=1) shifts data toward Q0",
        steps: [
          { tick: 0, inputs: { CLK: false, CLR: false, S0: true, S1: true, SR: false, SL: false, D0: false, D1: false, D2: true, D3: false } },
          { tick: 1, inputs: { CLK: true, CLR: false, S0: true, S1: true, SR: false, SL: false, D0: false, D1: false, D2: true, D3: false }, expectedOutputs: { Q0: false, Q1: false, Q2: true, Q3: false } },
          { tick: 2, inputs: { CLK: false, CLR: false, S0: true, S1: false, SR: false, SL: false, D0: false, D1: false, D2: false, D3: false } },
          { tick: 3, inputs: { CLK: true, CLR: false, S0: true, S1: false, SR: false, SL: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: true, Q2: false, Q3: false } },
        ],
      },
      {
        description: "Shift left (S1=1, S0=0) shifts data toward Q3",
        steps: [
          { tick: 0, inputs: { CLK: false, CLR: false, S0: true, S1: true, SR: false, SL: false, D0: false, D1: true, D2: false, D3: false } },
          { tick: 1, inputs: { CLK: true, CLR: false, S0: true, S1: true, SR: false, SL: false, D0: false, D1: true, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: true, Q2: false, Q3: false } },
          { tick: 2, inputs: { CLK: false, CLR: false, S0: false, S1: true, SR: false, SL: false, D0: false, D1: false, D2: false, D3: false } },
          { tick: 3, inputs: { CLK: true, CLR: false, S0: false, S1: true, SR: false, SL: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: false, Q2: true, Q3: false } },
        ],
      },
      {
        description: "Parallel load (S1=1, S0=1) loads all bits",
        steps: [
          { tick: 0, inputs: { CLK: false, CLR: false, S0: true, S1: true, SR: false, SL: false, D0: true, D1: false, D2: true, D3: true } },
          { tick: 1, inputs: { CLK: true, CLR: false, S0: true, S1: true, SR: false, SL: false, D0: true, D1: false, D2: true, D3: true }, expectedOutputs: { Q0: true, Q1: false, Q2: true, Q3: true } },
        ],
      },
      {
        description: "Clear resets all bits asynchronously",
        steps: [
          { tick: 0, inputs: { CLK: false, CLR: false, S0: true, S1: true, SR: false, SL: false, D0: true, D1: true, D2: true, D3: true } },
          { tick: 1, inputs: { CLK: true, CLR: false, S0: true, S1: true, SR: false, SL: false, D0: true, D1: true, D2: true, D3: true }, expectedOutputs: { Q0: true, Q1: true, Q2: true, Q3: true } },
          { tick: 2, inputs: { CLK: false, CLR: true, S0: false, S1: false, SR: false, SL: false, D0: false, D1: false, D2: false, D3: false }, expectedOutputs: { Q0: false, Q1: false, Q2: false, Q3: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "Shift Register Demo",
    description: "4-bit universal shift register. S1:S0=01 shifts right, 10 shifts left, 11 loads parallel.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 11,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 30 },
        { id: "D1", type: "PUSH_BUTTON", x: 80, y: 60 },
        { id: "D2", type: "GND", x: 110, y: 30 },
        { id: "D3", type: "VCC", x: 160, y: 30 },
        { id: "D4", type: "GND", x: 200, y: 30 },
        { id: "D5", type: "VCC", x: 140, y: 300 },
        { id: "D6", type: "SHIFT_REGISTER", x: 145, y: 165, config: { bits: 4 } },
        { id: "D7", type: "LED", x: 290, y: 105 },
        { id: "D8", type: "LED", x: 290, y: 155 },
        // A released button drives nothing: without the pull-down the clock rests at High-Z,
        // and a step from High-Z to HIGH is no rising edge, so a click never clocked the part.
        { id: "D9", type: "PULL_DOWN_RESISTOR", x: 40, y: 120 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D6", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D6", pinName: "CLR" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D6", pinName: "S0" } },
        { from: { deviceId: "D4", pinName: "OUT" }, to: { deviceId: "D6", pinName: "S1" } },
        { from: { deviceId: "D5", pinName: "OUT" }, to: { deviceId: "D6", pinName: "SR" } },
        { from: { deviceId: "D6", pinName: "Q0" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D6", pinName: "Q1" }, to: { deviceId: "D8", pinName: "IN" } },
        { from: { deviceId: "D9", pinName: "IO" }, to: { deviceId: "D6", pinName: "CLK" } },
      ],
    },
  },
};
