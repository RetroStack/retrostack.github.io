"use client";

/**
 * 7-Segment Display device definition
 * Visual display with segments a-g (and optional decimal point)
 * Segments light up based on input signals
 */

import type {
  PinConfiguration,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { getRawInput, getSingleInput } from "@/tools/logic/lib/utils";

const PIN_LENGTH = 20;
const BODY_WIDTH = 60;
// Tall enough to hold the decimal point's pin at 42. At 80 the body ended at 40 and that pin hung below it.
const BODY_HEIGHT = 100;

/** Where each pin is, down the left side: the layout's pins and the stubs drawn are one table. */
const PIN_YS: Record<string, number> = { a: -28, b: -18, c: -8, d: 2, e: 12, f: 22, g: 32, dp: 42 };

// Segment colors
const SEGMENT_ON_COLOR = "#22c55e";
const SEGMENT_OFF_COLOR = "#1a3a1a";

const SEGMENT_NAMES = ["a", "b", "c", "d", "e", "f", "g"] as const;

function SevenSegmentDisplayComponent({ x, y, mode, context }: DeviceComponentProps) {
  const hasDP = (context.config.get("hasDecimalPoint") ?? true) as boolean;

  // Get segment values
  const segments: Record<string, LogicValue> = {};
  for (const name of SEGMENT_NAMES) {
    segments[name] = getSingleInput(context.input, name);
  }
  if (hasDP) {
    segments.dp = getSingleInput(context.input, "dp");
  }

  // Segment path dimensions (relative to display center)
  const sw = 24; // segment width
  const sh = 5;  // segment height (thickness)
  const gap = 2; // gap between segments

  const getSegmentColor = (name: string) => {
    if (mode !== "run") return SEGMENT_OFF_COLOR;
    return segments[name] === true ? SEGMENT_ON_COLOR : SEGMENT_OFF_COLOR;
  };

  const pinYs = PIN_YS;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input pins */}
      {SEGMENT_NAMES.map((name) => {
        const value = getRawInput(context.input, context.pinConfig, name);
        const opts = context.pinConfig.get(name) ?? {};
        return (
          <g key={name}>
            <InputPinLine wireX={-PIN_LENGTH} wireY={pinYs[name]} orientation="left" length={PIN_LENGTH}
              inverted={opts.inverted ?? false} terminated={opts.terminated ?? false} value={value} mode={mode} />
            <text x={4} y={pinYs[name] + 3} fill="white" fontSize={8} fontFamily="monospace">{name}</text>
          </g>
        );
      })}
      {hasDP && (
        <g>
          <InputPinLine wireX={-PIN_LENGTH} wireY={pinYs.dp} orientation="left" length={PIN_LENGTH}
            inverted={context.pinConfig.get("dp")?.inverted ?? false}
            terminated={context.pinConfig.get("dp")?.terminated ?? false}
            value={getRawInput(context.input, context.pinConfig, "dp")} mode={mode} />
          <text x={4} y={pinYs.dp + 3} fill="white" fontSize={8} fontFamily="monospace">dp</text>
        </g>
      )}

      {/* Display body */}
      <rect x={0} y={-BODY_HEIGHT / 2} width={BODY_WIDTH} height={BODY_HEIGHT}
        fill="#111" stroke="white" strokeWidth={2} />

      {/* 7-segment display */}
      <g transform={`translate(${BODY_WIDTH / 2}, 0)`}>
        {/* Segment a (top) */}
        <polygon points={`${-sw / 2 + gap},${-sh * 3 - gap} ${sw / 2 - gap},${-sh * 3 - gap} ${sw / 2 - gap - sh / 2},${-sh * 3 - gap + sh} ${-sw / 2 + gap + sh / 2},${-sh * 3 - gap + sh}`}
          fill={getSegmentColor("a")} />

        {/* Segment b (top right) */}
        <polygon points={`${sw / 2},${-sh * 3 + gap} ${sw / 2},${-gap} ${sw / 2 - sh},${-gap - sh / 2} ${sw / 2 - sh},${-sh * 3 + gap + sh / 2}`}
          fill={getSegmentColor("b")} />

        {/* Segment c (bottom right) */}
        <polygon points={`${sw / 2},${gap} ${sw / 2},${sh * 3 - gap} ${sw / 2 - sh},${sh * 3 - gap - sh / 2} ${sw / 2 - sh},${gap + sh / 2}`}
          fill={getSegmentColor("c")} />

        {/* Segment d (bottom) */}
        <polygon points={`${-sw / 2 + gap},${sh * 3 + gap} ${sw / 2 - gap},${sh * 3 + gap} ${sw / 2 - gap - sh / 2},${sh * 3 + gap - sh} ${-sw / 2 + gap + sh / 2},${sh * 3 + gap - sh}`}
          fill={getSegmentColor("d")} />

        {/* Segment e (bottom left) */}
        <polygon points={`${-sw / 2},${gap} ${-sw / 2},${sh * 3 - gap} ${-sw / 2 + sh},${sh * 3 - gap - sh / 2} ${-sw / 2 + sh},${gap + sh / 2}`}
          fill={getSegmentColor("e")} />

        {/* Segment f (top left) */}
        <polygon points={`${-sw / 2},${-sh * 3 + gap} ${-sw / 2},${-gap} ${-sw / 2 + sh},${-gap - sh / 2} ${-sw / 2 + sh},${-sh * 3 + gap + sh / 2}`}
          fill={getSegmentColor("f")} />

        {/* Segment g (middle): a bar pointed at both ends, its points in order round the outline */}
        <polygon points={`${-sw / 2 + gap},${0} ${-sw / 2 + gap + sh / 2},${-sh / 2} ${sw / 2 - gap - sh / 2},${-sh / 2} ${sw / 2 - gap},${0} ${sw / 2 - gap - sh / 2},${sh / 2} ${-sw / 2 + gap + sh / 2},${sh / 2}`}
          fill={getSegmentColor("g")} />

        {/* Decimal point */}
        {hasDP && (
          <circle cx={sw / 2 + 6} cy={sh * 3 + 2} r={3}
            fill={mode === "run" && segments.dp === true ? SEGMENT_ON_COLOR : SEGMENT_OFF_COLOR} />
        )}
      </g>
    </g>
  );
}

export const SEVEN_SEGMENT_DISPLAY_DEFINITION: DeviceDefinition = {
  displayName: "7-Segment Display",
  description: "Visual 7-segment LED display",
  isBasic: true,
  category: "displays",

  getLayout: (config) => {
    const hasDP = (config.get("hasDecimalPoint") as boolean | undefined) ?? true;
    const pinYs = PIN_YS;

    const pins: PinConfiguration = {};
    for (const name of SEGMENT_NAMES) {
      pins[name] = { x: -PIN_LENGTH, y: pinYs[name], direction: "input" };
    }
    if (hasDP) {
      pins.dp = { x: -PIN_LENGTH, y: pinYs.dp, direction: "input" };
    }

    return { width: BODY_WIDTH, height: BODY_HEIGHT, pins };
  },

  getInitialConfig: () => ({ hasDecimalPoint: true }),

  getConfigMetadata: (): ConfigMetadata => ({
    hasDecimalPoint: { type: "boolean", label: "Decimal Point" },
  }),

  // Display-only device - no logic computation needed
  compute: (): ComputeResults => null,

  Component: SevenSegmentDisplayComponent,

  testCases: {
    truthTable: [
      { description: "Display-only device (no outputs)", inputs: { a: true, b: true, c: true, d: true, e: false, f: false, g: true }, expectedOutputs: {} },
      { description: "All segments off", inputs: { a: false, b: false, c: false, d: false, e: false, f: false, g: false }, expectedOutputs: {} },
      { description: "All segments on", inputs: { a: true, b: true, c: true, d: true, e: true, f: true, g: true }, expectedOutputs: {} },
    ],
  },

  showcaseSchematic: {
    title: "7-Segment Display Demo",
    description: "Connect to BCD decoder outputs to display digits. Segments a, b, c, d, g are on to show '3'.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 9,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 30 },
        { id: "D1", type: "VCC", x: 80, y: 70 },
        { id: "D2", type: "VCC", x: 80, y: 110 },
        { id: "D3", type: "VCC", x: 80, y: 150 },
        { id: "D4", type: "GND", x: 80, y: 190 },
        { id: "D5", type: "GND", x: 80, y: 230 },
        { id: "D6", type: "VCC", x: 80, y: 270 },
        { id: "D7", type: "SEVEN_SEGMENT_DISPLAY", x: 200, y: 150, config: { hasDecimalPoint: false } },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D7", pinName: "a" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D7", pinName: "b" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D7", pinName: "c" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D7", pinName: "d" } },
        { from: { deviceId: "D4", pinName: "OUT" }, to: { deviceId: "D7", pinName: "e" } },
        { from: { deviceId: "D5", pinName: "OUT" }, to: { deviceId: "D7", pinName: "f" } },
        { from: { deviceId: "D6", pinName: "OUT" }, to: { deviceId: "D7", pinName: "g" } },
      ],
    },
  },
};
