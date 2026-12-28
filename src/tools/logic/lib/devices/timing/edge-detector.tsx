"use client";

/**
 * Edge Detector device definition
 * Outputs a 1-tick pulse on rising and/or falling edges
 * Configurable for rising, falling, or both edges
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
import { getRawInput, getSingleInput, isRisingEdge, isFallingEdge } from "@/tools/logic/lib/utils";
import { TICK_DRIVEN_CONFIG, TICK_DRIVEN_METADATA } from "@/tools/logic/lib/devices/shared/tick-driven";

const PIN_LENGTH = 20;
const BODY_WIDTH = 50;
const BODY_HEIGHT = 40;

function EdgeDetectorComponent({ x, y, mode, context }: DeviceComponentProps) {
  const detectMode = (context.config.get("mode") ?? "rising") as string;

  const inValue = getRawInput(context.input, context.pinConfig, "IN");
  const outValue = context.output.get("OUT");

  const inOpts = context.pinConfig.get("IN") ?? {};
  const outOpts = context.pinConfig.get("OUT") ?? {};

  const isActive = mode === "run" && outValue === true;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  // Mode indicator symbol
  let modeSymbol = "↑";
  if (detectMode === "falling") modeSymbol = "↓";
  else if (detectMode === "both") modeSymbol = "↕";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input pin */}
      <InputPinLine wireX={-PIN_LENGTH} wireY={0} orientation="left" length={PIN_LENGTH}
        inverted={inOpts.inverted ?? false} terminated={inOpts.terminated ?? false} value={inValue} mode={mode} />

      {/* Output pin */}
      <OutputPinLine bodyX={BODY_WIDTH} bodyY={0} orientation="right" length={PIN_LENGTH}
        inverted={outOpts.inverted ?? false} openCollector={outOpts.openCollector ?? false}
        terminated={outOpts.terminated ?? false} value={outValue} mode={mode} />

      {/* Body */}
      <rect x={0} y={-BODY_HEIGHT / 2} width={BODY_WIDTH} height={BODY_HEIGHT}
        fill={fillColor} stroke="white" strokeWidth={2} />

      {/* Mode symbol */}
      <text x={BODY_WIDTH / 2} y={6} fill="white" fontSize={16} fontFamily="sans-serif" textAnchor="middle">
        {modeSymbol}
      </text>

      {/* Label */}
      <text x={BODY_WIDTH / 2} y={-BODY_HEIGHT / 2 + 12} fill="white" fontSize={8} fontFamily="monospace" textAnchor="middle">
        EDGE
      </text>
    </g>
  );
}

export const EDGE_DETECTOR_DEFINITION: DeviceDefinition = {
  displayName: "Edge Detector",
  description: "Outputs 1-tick pulse on signal edges",
  isBasic: false,
  category: "timing",

  getLayout: () => {
    const pins: PinConfiguration = {
      IN: { x: -PIN_LENGTH, y: 0, direction: "input" },
      OUT: { x: BODY_WIDTH + PIN_LENGTH, y: 0, direction: "output", initiator: false },
    };
    return { width: BODY_WIDTH, height: BODY_HEIGHT, pins };
  },

  // Computed once a tick as well: a pass on which nothing has changed sees
  // no edge, and that is what ends the pulse. It stood until the input next
  // changed.
  getInitialConfig: () => ({ mode: "rising", ...TICK_DRIVEN_CONFIG }),

  getConfigMetadata: (): ConfigMetadata => ({
    ...TICK_DRIVEN_METADATA,
    mode: {
      type: "select",
      options: ["rising", "falling", "both"],
      label: "Edge Type",
      description: "rising = LOW→HIGH, falling = HIGH→LOW, both = either",
    },
  }),

  getInitialState: () => ({ prevIn: null }),

  compute: (context: DeviceContext): ComputeResults => {
    const detectMode = (context.config.get("mode") ?? "rising") as string;

    const input = getSingleInput(context.input, "IN");
    const prevIn = context.state.get("prevIn") as LogicValue;

    let output: LogicValue = false;

    // Check for edges
    const rising = isRisingEdge(prevIn, input);
    const falling = isFallingEdge(prevIn, input);

    if (detectMode === "rising" && rising) {
      output = true;
    } else if (detectMode === "falling" && falling) {
      output = true;
    } else if (detectMode === "both" && (rising || falling)) {
      output = true;
    }

    // An Invalid input gives an Invalid output. High-Z is not looked at here: it is no edge.
    if (input === undefined) {
      output = undefined;
    }

    return [{
      ticks: 0,
      output: { OUT: output },
      state: { prevIn: input },
    }];
  },

  Component: EdgeDetectorComponent,

  testCases: {
    sequences: [
      {
        description: "Rising edge detection produces pulse",
        config: { mode: "rising" },
        steps: [
          { tick: 0, inputs: { IN: false }, expectedOutputs: { OUT: false } },
          { tick: 1, inputs: { IN: true }, expectedOutputs: { OUT: true } },
          { tick: 2, inputs: { IN: true }, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "Falling edge detection produces pulse",
        config: { mode: "falling" },
        steps: [
          { tick: 0, inputs: { IN: true }, expectedOutputs: { OUT: false } },
          { tick: 1, inputs: { IN: false }, expectedOutputs: { OUT: true } },
          { tick: 2, inputs: { IN: false }, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "Both edges mode detects rising and falling",
        config: { mode: "both" },
        steps: [
          { tick: 0, inputs: { IN: false }, expectedOutputs: { OUT: false } },
          { tick: 1, inputs: { IN: true }, expectedOutputs: { OUT: true } },
          { tick: 2, inputs: { IN: true }, expectedOutputs: { OUT: false } },
          { tick: 3, inputs: { IN: false }, expectedOutputs: { OUT: true } },
        ],
      },
      {
        description: "Stable signal produces no pulse",
        config: { mode: "rising" },
        steps: [
          { tick: 0, inputs: { IN: true }, expectedOutputs: { OUT: false } },
          { tick: 1, inputs: { IN: true }, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: { IN: true }, expectedOutputs: { OUT: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "Edge Detector Demo",
    description: "Generates a 1-tick pulse on rising edge. Click button to see pulse.",
    width: 400,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "VCC", x: 70, y: 80 },
        { id: "D1", type: "PUSH_BUTTON", x: 110, y: 110 },
        { id: "D2", type: "EDGE_DETECTOR", x: 200, y: 100, config: { mode: "rising" } },
        { id: "D3", type: "LED", x: 310, y: 80 },
        // A released button drives nothing: without the pull-down the clock rests at High-Z,
        // and a step from High-Z to HIGH is no rising edge, so a click never clocked the part.
        { id: "D4", type: "PULL_DOWN_RESISTOR", x: 150, y: 140 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "IO" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
