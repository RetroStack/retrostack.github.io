"use client";

/**
 * BCD to 7-Segment Decoder device definition
 * Converts 4-bit BCD input to 7-segment display outputs
 * Includes optional decimal point passthrough
 */

import type {
  DeviceContext,
  PinConfiguration,
  LogicValue,
  ComputeResults,
  PinConfigOptions,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { getRawInput, getSingleInput } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const PIN_LENGTH = 20;
const PIN_SPACING = 16;
const BODY_WIDTH = 60;
// Tall enough for the outputs, which run from a at -42 down to the decimal
// point: g at 54 hung below a body of 100.
const BODY_HEIGHT = 160;
/**
 * The decimal point's output, one pin spacing below segment g. It lay on g,
 * at the same point, and a click finds the first pin there: the decimal point
 * could not be wired by hand.
 */
const DP_OUT_Y = 54 + PIN_SPACING;

// 7-segment patterns for digits 0-9 (and blank/invalid)
// Segments: a=top, b=top-right, c=bottom-right, d=bottom, e=bottom-left, f=top-left, g=middle
const SEGMENT_PATTERNS: Record<number, boolean[]> = {
  0: [true, true, true, true, true, true, false],      // abcdef-
  1: [false, true, true, false, false, false, false],  // -bc----
  2: [true, true, false, true, true, false, true],     // ab-de-g
  3: [true, true, true, true, false, false, true],     // abcd--g
  4: [false, true, true, false, false, true, true],    // -bc--fg
  5: [true, false, true, true, false, true, true],     // a-cd-fg
  6: [true, false, true, true, true, true, true],      // a-cdefg
  7: [true, true, true, false, false, false, false],   // abc----
  8: [true, true, true, true, true, true, true],       // abcdefg
  9: [true, true, true, true, false, true, true],      // abcd-fg
};

const SEGMENT_NAMES = ["a", "b", "c", "d", "e", "f", "g"] as const;

function BCDTo7SegComponent({ x, y, mode, context }: DeviceComponentProps) {
  const hasDP = (context.config.get("hasDecimalPoint") ?? true) as boolean;

  // BCD inputs
  const aValue = getRawInput(context.input, context.pinConfig, "A");
  const bValue = getRawInput(context.input, context.pinConfig, "B");
  const cValue = getRawInput(context.input, context.pinConfig, "C");
  const dValue = getRawInput(context.input, context.pinConfig, "D");

  const aOpts = context.pinConfig.get("A") ?? {};
  const bOpts = context.pinConfig.get("B") ?? {};
  const cOpts = context.pinConfig.get("C") ?? {};
  const dOpts = context.pinConfig.get("D") ?? {};

  // Decimal point
  const dpValue = hasDP ? getRawInput(context.input, context.pinConfig, "DP") : undefined;
  const dpOpts = hasDP ? context.pinConfig.get("DP") ?? {} : {};

  // Segment outputs
  const segmentOutputs: { name: string; value: LogicValue; opts: PinConfigOptions; y: number }[] = [];
  SEGMENT_NAMES.forEach((name, i) => {
    segmentOutputs.push({
      name,
      value: context.output.get(name) as LogicValue,
      opts: context.pinConfig.get(name) ?? {},
      y: -42 + i * PIN_SPACING,
    });
  });

  // DP output
  const dpOutValue = hasDP ? context.output.get("dp") as LogicValue : undefined;
  const dpOutOpts = hasDP ? context.pinConfig.get("dp") ?? {} : {};

  const isActive = mode === "run" && segmentOutputs.some(s => s.value === true);
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* BCD inputs on left */}
      <InputPinLine wireX={-PIN_LENGTH} wireY={-24} orientation="left" length={PIN_LENGTH}
        inverted={aOpts.inverted ?? false} terminated={aOpts.terminated ?? false} value={aValue} mode={mode} />
      <text x={4} y={-21} fill="white" fontSize={8} fontFamily="monospace">A</text>

      <InputPinLine wireX={-PIN_LENGTH} wireY={-8} orientation="left" length={PIN_LENGTH}
        inverted={bOpts.inverted ?? false} terminated={bOpts.terminated ?? false} value={bValue} mode={mode} />
      <text x={4} y={-5} fill="white" fontSize={8} fontFamily="monospace">B</text>

      <InputPinLine wireX={-PIN_LENGTH} wireY={8} orientation="left" length={PIN_LENGTH}
        inverted={cOpts.inverted ?? false} terminated={cOpts.terminated ?? false} value={cValue} mode={mode} />
      <text x={4} y={11} fill="white" fontSize={8} fontFamily="monospace">C</text>

      <InputPinLine wireX={-PIN_LENGTH} wireY={24} orientation="left" length={PIN_LENGTH}
        inverted={dOpts.inverted ?? false} terminated={dOpts.terminated ?? false} value={dValue} mode={mode} />
      <text x={4} y={27} fill="white" fontSize={8} fontFamily="monospace">D</text>

      {/* Decimal point input (if enabled) */}
      {hasDP && (
        <>
          <InputPinLine wireX={-PIN_LENGTH} wireY={40} orientation="left" length={PIN_LENGTH}
            inverted={dpOpts.inverted ?? false} terminated={dpOpts.terminated ?? false} value={dpValue} mode={mode} />
          <text x={4} y={43} fill="white" fontSize={8} fontFamily="monospace">DP</text>
        </>
      )}

      {/* Segment outputs on right */}
      {segmentOutputs.map(({ name, value, opts, y: pinY }) => (
        <g key={name}>
          <OutputPinLine bodyX={BODY_WIDTH} bodyY={pinY} orientation="right" length={PIN_LENGTH}
            inverted={opts.inverted ?? false} openCollector={opts.openCollector ?? false}
            terminated={opts.terminated ?? false} value={value} mode={mode} />
          <text x={BODY_WIDTH - 10} y={pinY + 3} fill="white" fontSize={8} fontFamily="monospace">{name}</text>
        </g>
      ))}

      {/* Decimal point output (if enabled) */}
      {hasDP && (
        <>
          <OutputPinLine bodyX={BODY_WIDTH} bodyY={DP_OUT_Y} orientation="right" length={PIN_LENGTH}
            inverted={dpOutOpts.inverted ?? false} openCollector={dpOutOpts.openCollector ?? false}
            terminated={dpOutOpts.terminated ?? false} value={dpOutValue} mode={mode} />
          <text x={BODY_WIDTH - 12} y={DP_OUT_Y + 3} fill="white" fontSize={8} fontFamily="monospace">dp</text>
        </>
      )}

      {/* Device body */}
      <rect
        x={0}
        y={-BODY_HEIGHT / 2}
        width={BODY_WIDTH}
        height={BODY_HEIGHT}
        fill={fillColor}
        stroke="white"
        strokeWidth={2}
      />

      {/* Label */}
      <text x={BODY_WIDTH / 2} y={-BODY_HEIGHT / 2 + 12} fill="white" fontSize={8} fontFamily="monospace" textAnchor="middle">
        7SEG
      </text>
    </g>
  );
}

export const BCD_TO_7SEG_DEFINITION: DeviceDefinition = {
  displayName: "BCD to 7-Seg",
  description: "Converts BCD input to 7-segment display outputs",
  isBasic: false,
  category: "encoders",

  getLayout: (config) => {
    const hasDP = (config.get("hasDecimalPoint") as boolean | undefined) ?? true;

    const pins: PinConfiguration = {
      A: { x: -PIN_LENGTH, y: -24, direction: "input" },
      B: { x: -PIN_LENGTH, y: -8, direction: "input" },
      C: { x: -PIN_LENGTH, y: 8, direction: "input" },
      D: { x: -PIN_LENGTH, y: 24, direction: "input" },
    };

    if (hasDP) {
      pins.DP = { x: -PIN_LENGTH, y: 40, direction: "input" };
    }

    // Segment outputs
    SEGMENT_NAMES.forEach((name, i) => {
      pins[name] = {
        x: BODY_WIDTH + PIN_LENGTH,
        y: -42 + i * PIN_SPACING,
        direction: "output",
        initiator: false,
      };
    });

    if (hasDP) {
      pins.dp = { x: BODY_WIDTH + PIN_LENGTH, y: DP_OUT_Y, direction: "output", initiator: false };
    }

    return {
      width: BODY_WIDTH,
      height: BODY_HEIGHT,
      pins,
    };
  },

  getInitialConfig: () => ({
    hasDecimalPoint: true,
    blankOnInvalid: true, // Blank all segments for values > 9
  }),

  getConfigMetadata: () => ({
    hasDecimalPoint: { type: "boolean", label: "Decimal Point", description: "Include decimal point input/output" },
    blankOnInvalid: { type: "boolean", label: "Blank on Invalid", description: "Turn off all segments for BCD values > 9" },
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const hasDP = (context.config.get("hasDecimalPoint") ?? true) as boolean;
    const blankOnInvalid = (context.config.get("blankOnInvalid") ?? true) as boolean;

    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const c = getSingleInput(context.input, "C");
    const d = getSingleInput(context.input, "D");

    const output: Record<string, LogicValue> = {};

    // Check for undefined/null inputs
    if ([a, b, c, d].some(v => v === undefined)) {
      SEGMENT_NAMES.forEach(name => { output[name] = undefined; });
      if (hasDP) output.dp = undefined;
      return [{ ticks: 0, output }];
    }

    if ([a, b, c, d].some(v => v === null)) {
      SEGMENT_NAMES.forEach(name => { output[name] = null; });
      if (hasDP) output.dp = null;
      return [{ ticks: 0, output }];
    }

    // Calculate BCD value
    let value = 0;
    if (a === true) value |= 1;
    if (b === true) value |= 2;
    if (c === true) value |= 4;
    if (d === true) value |= 8;

    // Get segment pattern
    const pattern = SEGMENT_PATTERNS[value];
    if (pattern) {
      SEGMENT_NAMES.forEach((name, i) => {
        output[name] = pattern[i];
      });
    } else {
      // Invalid BCD (10-15)
      SEGMENT_NAMES.forEach(name => {
        output[name] = blankOnInvalid ? false : undefined;
      });
    }

    // Decimal point passthrough
    if (hasDP) {
      output.dp = getSingleInput(context.input, "DP");
    }

    return [{ ticks: 0, output }];
  },

  Component: BCDTo7SegComponent,

  showcaseSchematic: {
    title: "BCD to 7-Segment Demo",
    description: "Converts BCD value 5 (A=1, B=0, C=1, D=0) to segment outputs.",
    width: 300,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "VCC", x: 50, y: 80 },
        { id: "D1", type: "GND", x: 50, y: 130 },
        { id: "D2", type: "VCC", x: 50, y: 180 },
        { id: "D3", type: "GND", x: 50, y: 230 },
        { id: "D4", type: "BCD_TO_7SEG", x: 130, y: 155, config: { hasDecimalPoint: false } },
        { id: "D5", type: "LED", x: 230, y: 100 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D4", pinName: "C" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D4", pinName: "D" } },
        { from: { deviceId: "D4", pinName: "a" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },

  testCases: {
    truthTable: [
      // BCD 0 = 0000 -> segments abcdef- (all but g)
      { description: "BCD 0 -> 0", inputs: { A: false, B: false, C: false, D: false }, expectedOutputs: { a: true, b: true, c: true, d: true, e: true, f: true, g: false } },
      // BCD 1 = 0001 -> segments -bc----
      { description: "BCD 1 -> 1", inputs: { A: true, B: false, C: false, D: false }, expectedOutputs: { a: false, b: true, c: true, d: false, e: false, f: false, g: false } },
      // BCD 5 = 0101 -> segments a-cd-fg
      { description: "BCD 5 -> 5", inputs: { A: true, B: false, C: true, D: false }, expectedOutputs: { a: true, b: false, c: true, d: true, e: false, f: true, g: true } },
      // BCD 8 = 1000 -> segments abcdefg (all)
      { description: "BCD 8 -> 8", inputs: { A: false, B: false, C: false, D: true }, expectedOutputs: { a: true, b: true, c: true, d: true, e: true, f: true, g: true } },
      // BCD 9 = 1001 -> segments abcd-fg
      { description: "BCD 9 -> 9", inputs: { A: true, B: false, C: false, D: true }, expectedOutputs: { a: true, b: true, c: true, d: true, e: false, f: true, g: true } },
    ],
  },
};
