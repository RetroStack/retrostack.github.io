"use client";

/**
 * Breakpoint device definition
 * Monitors a condition input and triggers when condition becomes true
 * Useful for debugging circuits - outputs TRIGGERED when condition is met,
 * and a free run in Debug mode stops there (role "breakpoint"; see "Device
 * Roles" in README.md)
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
import { TICK_DRIVEN_CONFIG, TICK_DRIVEN_METADATA } from "@/tools/logic/lib/devices/shared/tick-driven";

const PIN_LENGTH = 20;
const BODY_WIDTH = 60;
const BODY_HEIGHT = 50;

function BreakpointComponent({ x, y, mode, context }: DeviceComponentProps) {
  const edgeMode = (context.config.get("edgeMode") ?? "level") as string;

  const conditionValue = getRawInput(context.input, context.pinConfig, "COND");
  const conditionOpts = context.pinConfig.get("COND") ?? {};

  const triggeredValue = context.output.get("TRIGGERED");
  const triggeredOpts = context.pinConfig.get("TRIGGERED") ?? {};

  const isTriggered = triggeredValue === true;
  const fillColor = isTriggered ? "rgba(239, 68, 68, 0.15)" : "transparent";
  const strokeColor = isTriggered ? "#ef4444" : "white";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Condition input (left) */}
      <InputPinLine wireX={-PIN_LENGTH} wireY={0} orientation="left" length={PIN_LENGTH}
        inverted={conditionOpts.inverted ?? false} terminated={conditionOpts.terminated ?? false}
        value={conditionValue} mode={mode} />
      <text x={4} y={3} fill="white" fontSize={7} fontFamily="monospace">COND</text>

      {/* Triggered output (right) */}
      <OutputPinLine bodyX={BODY_WIDTH} bodyY={0} orientation="right" length={PIN_LENGTH}
        inverted={triggeredOpts.inverted ?? false} openCollector={triggeredOpts.openCollector ?? false}
        terminated={triggeredOpts.terminated ?? false} value={triggeredValue} mode={mode} />
      <text x={BODY_WIDTH - 8} y={3} fill="white" fontSize={6} fontFamily="monospace" textAnchor="end">TRIG</text>

      {/* Body */}
      <rect x={0} y={-BODY_HEIGHT / 2} width={BODY_WIDTH} height={BODY_HEIGHT}
        fill={fillColor} stroke={strokeColor} strokeWidth={2} />

      {/* Breakpoint icon (octagon stop sign shape) */}
      <g transform={`translate(${BODY_WIDTH / 2}, ${-8})`}>
        <polygon
          points="6,0 12,6 12,12 6,18 -6,18 -12,12 -12,6 -6,0"
          fill={isTriggered ? "#ef4444" : "#444"}
          stroke={isTriggered ? "#fca5a5" : "#666"}
          strokeWidth={1}
          transform="translate(0, -9) scale(0.7)"
        />
        {isTriggered && (
          <text x={0} y={1} fill="white" fontSize={7} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
            !
          </text>
        )}
      </g>

      {/* Label */}
      <text x={BODY_WIDTH / 2} y={BODY_HEIGHT / 2 - 8} fill="white" fontSize={7} fontFamily="monospace" textAnchor="middle">
        {edgeMode === "edge" ? "EDGE" : "LEVEL"}
      </text>
    </g>
  );
}

export const BREAKPOINT_DEFINITION: DeviceDefinition = {
  displayName: "Breakpoint",
  description: "Pauses a run in Debug mode when its condition becomes true",
  isBasic: false,
  category: "debug",
  // The run loop stops at it: the runtime reads state key `triggered`.
  role: { kind: "breakpoint" },

  getLayout: () => {
    const pins: PinConfiguration = {
      COND: { x: -PIN_LENGTH, y: 0, direction: "input" },
      TRIGGERED: { x: BODY_WIDTH + PIN_LENGTH, y: 0, direction: "output", initiator: false },
    };

    return { width: BODY_WIDTH, height: BODY_HEIGHT, pins };
  },

  // Computed once a tick as well: in edge mode a pass on which nothing has
  // changed sees no edge, and that is what ends the pulse. It stood until
  // the condition next changed.
  getInitialConfig: () => ({
    edgeMode: "level", // "level" = trigger while high, "edge" = trigger on rising edge only
    ...TICK_DRIVEN_CONFIG,
  }),

  getConfigMetadata: (): ConfigMetadata => ({
    ...TICK_DRIVEN_METADATA,
    edgeMode: { type: "select", options: ["level", "edge"], label: "Trigger Mode", description: "level: while high, edge: on rising edge" },
  }),

  getInitialState: () => ({
    prevCondition: false,
    triggered: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const edgeMode = (context.config.get("edgeMode") ?? "level") as string;
    const condition = getSingleInput(context.input, "COND");
    const prevCondition = context.state.get("prevCondition") as LogicValue;

    let triggered: boolean;

    if (edgeMode === "edge") {
      // Edge mode: trigger only on rising edge
      triggered = isRisingEdge(prevCondition, condition);
    } else {
      // Level mode: trigger while condition is true
      triggered = condition === true;
    }

    return [{
      ticks: 0,
      output: { TRIGGERED: triggered },
      state: { prevCondition: condition, triggered },
    }];
  },

  Component: BreakpointComponent,

  testCases: {
    sequences: [
      {
        description: "Level mode: triggers while condition is HIGH",
        config: { edgeMode: "level" },
        steps: [
          { tick: 0, inputs: { COND: false }, expectedOutputs: { TRIGGERED: false } },
          { tick: 1, inputs: { COND: true }, expectedOutputs: { TRIGGERED: true } },
          { tick: 2, inputs: { COND: true }, expectedOutputs: { TRIGGERED: true } },
          { tick: 3, inputs: { COND: false }, expectedOutputs: { TRIGGERED: false } },
        ],
      },
      {
        description: "Edge mode: triggers only on rising edge",
        config: { edgeMode: "edge" },
        steps: [
          { tick: 0, inputs: { COND: false }, expectedOutputs: { TRIGGERED: false } },
          { tick: 1, inputs: { COND: true }, expectedOutputs: { TRIGGERED: true } },
          { tick: 2, inputs: { COND: true }, expectedOutputs: { TRIGGERED: false } },
          { tick: 3, inputs: { COND: false }, expectedOutputs: { TRIGGERED: false } },
          { tick: 4, inputs: { COND: true }, expectedOutputs: { TRIGGERED: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "Breakpoint Demo",
    description: "Debug breakpoint that triggers when condition is true. LED shows triggered state.",
    width: 350,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 60 },
        { id: "D1", type: "PUSH_BUTTON", x: 60, y: 100 },
        { id: "D2", type: "BREAKPOINT", x: 150, y: 100, config: { edgeMode: "level" } },
        { id: "D3", type: "LED", x: 280, y: 100 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D2", pinName: "COND" } },
        { from: { deviceId: "D2", pinName: "TRIGGERED" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
