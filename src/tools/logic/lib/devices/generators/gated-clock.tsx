"use client";

/**
 * Gated Clock device definition
 * A clock with configurable period and duty cycle, but only runs when ENABLE is HIGH.
 * This is a tick-driven device with a gating input.
 */

import type { DeviceContext, PinConfiguration, ParsedJSONDevice, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { getRawInput } from "@/tools/logic/lib/utils";
import { clockTicks } from "@/tools/logic/lib/devices/shared/clock-ticks";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 50;
const HEIGHT = 50;
const PIN_LENGTH = 20;

const PIN_CONFIG: PinConfiguration = {
  ENABLE: { x: -PIN_LENGTH, y: HEIGHT / 2, direction: "input" },
  OUT: { x: WIDTH + PIN_LENGTH, y: HEIGHT / 2, direction: "output", initiator: true },
};

function GatedClockComponent({ x, y, mode, context }: DeviceComponentProps) {
  const enableValue = getRawInput(context.input, context.pinConfig, "ENABLE");
  const outputValue = context.output.get("OUT");
  const period = (context.config.get("period") as number | undefined) ?? 2;
  const dutyCycle = (context.config.get("dutyCycle") as number | undefined) ?? 0.5;

  const enableOpts = context.pinConfig.get("ENABLE") ?? {};
  const outputOpts = context.pinConfig.get("OUT") ?? {};

  const enablePin = PIN_CONFIG["ENABLE"];
  const isActive = mode !== "edit" && outputValue === true;
  const isEnabled = mode !== "edit" && context.input.get("ENABLE") === true;

  // Calculate duty cycle percentage for display
  const dutyPercent = Math.round(dutyCycle * 100);

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Enable pin line */}
      <InputPinLine
        wireX={enablePin.x}
        wireY={enablePin.y}
        orientation="left"
        length={PIN_LENGTH}
        inverted={enableOpts.inverted ?? false}
        terminated={enableOpts.terminated ?? false}
        value={enableValue}
        mode={mode}
      />

      {/* Output pin line */}
      <OutputPinLine
        bodyX={WIDTH}
        bodyY={HEIGHT / 2}
        orientation="right"
        length={PIN_LENGTH}
        inverted={outputOpts.inverted ?? false}
        openCollector={outputOpts.openCollector ?? false}
        terminated={outputOpts.terminated ?? false}
        value={outputValue}
        mode={mode}
      />

      {/* Clock body */}
      <rect
        x={0}
        y={0}
        width={WIDTH}
        height={HEIGHT}
        fill={isActive ? "rgba(34, 197, 94, 0.1)" : "transparent"}
        stroke="white"
        strokeWidth={2}
        rx={4}
      />

      {/* Clock symbol (square wave) */}
      <path
        d="M 8 35 L 8 19 L 18 19 L 18 35 L 28 35 L 28 19 L 38 19 L 38 35"
        fill="none"
        stroke={isActive ? "#22c55e" : isEnabled ? "#94a3b8" : "#475569"}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Gate indicator */}
      <text
        x={6}
        y={14}
        fill={isEnabled ? "#22c55e" : "#475569"}
        fontSize={8}
        fontWeight={600}
      >
        EN
      </text>

      {/* Period/duty indicator */}
      {mode !== "edit" && (
        <text
          x={WIDTH / 2}
          y={-4}
          fill="#64748b"
          fontSize={8}
          textAnchor="middle"
        >
          T={period} {dutyPercent}%
        </text>
      )}

      {/* Edit mode config display */}
      {mode === "edit" && (
        <text
          x={WIDTH - 4}
          y={14}
          fill="#64748b"
          fontSize={7}
          textAnchor="end"
        >
          {dutyPercent}%
        </text>
      )}

      {/* Label */}
      <text
        x={WIDTH / 2}
        y={HEIGHT + 12}
        fill="#94a3b8"
        fontSize={9}
        textAnchor="middle"
      >
        GCLK
      </text>
    </g>
  );
}

export const GATED_CLOCK_DEFINITION: DeviceDefinition = {
  displayName: "Gated Clock",
  description: "Clock with enable control",
  category: "generators",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialConfig: () => ({
    period: 2, // Total ticks for one HIGH+LOW cycle
    dutyCycle: 0.5, // Fraction of period that output is HIGH (0-1)
    isTickDriven: true, // This device needs compute called every tick
  }),

  getConfigMetadata: (): ConfigMetadata => ({
    period: { type: "integer", min: 2, label: "Period (ticks)" },
    dutyCycle: { type: "percentage", label: "Duty Cycle" },
    isTickDriven: { type: "readonly", label: "Tick Driven" },
  }),

  getInitialState: () => ({
    outputValue: false,
    ticksRemaining: 1, // Ticks until next toggle
  }),

  verifyJSONConfig: (_version: number, device: ParsedJSONDevice) => {
    const period = device.config?.period;
    if (period !== undefined && (typeof period !== "number" || period < 2)) {
      return { success: false, error: "Period must be at least 2" };
    }
    const dutyCycle = device.config?.dutyCycle;
    // 0 and 1 are the two ends of the panel's slider, and compute keeps the
    // output high for at least one tick and low for at least one either way.
    // They were refused, so a sheet saved with one could not be opened again.
    if (dutyCycle !== undefined && (typeof dutyCycle !== "number" || !(dutyCycle >= 0 && dutyCycle <= 1))) {
      return { success: false, error: "Duty cycle must be between 0 and 1" };
    }
    return { success: true };
  },

  compute: (context: DeviceContext): ComputeResults => {
    const period = (context.config.get("period") as number | undefined) ?? 2;
    const dutyCycle = (context.config.get("dutyCycle") as number | undefined) ?? 0.5;
    let ticksRemaining = (context.state.get("ticksRemaining") as number | undefined) ?? 1;
    let outputValue = (context.state.get("outputValue") as boolean | undefined) ?? false;
    const enableInput = context.input.get("ENABLE");

    const { highTicks, lowTicks } = clockTicks(period, dutyCycle);

    // Only count and toggle when enabled (ENABLE is HIGH)
    if (enableInput === true) {
      // Decrement counter
      ticksRemaining--;

      // Toggle when counter reaches zero
      if (ticksRemaining <= 0) {
        outputValue = !outputValue;
        // Set next duration based on new state
        ticksRemaining = outputValue ? highTicks : lowTicks;
      }
    }

    return [
      {
        ticks: 0,
        output: { OUT: outputValue },
        state: { outputValue, ticksRemaining },
      },
    ];
  },

  Component: GatedClockComponent,

  testCases: {
    sequences: [
      {
        description: "Clock runs when ENABLE=HIGH",
        config: { period: 2, dutyCycle: 0.5 },
        steps: [
          { tick: 0, inputs: { ENABLE: true }, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: { ENABLE: true }, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: { ENABLE: true }, expectedOutputs: { OUT: true } },
        ],
      },
      {
        description: "Period 2 at 75% duty is still a clock of 2 ticks",
        config: { period: 2, dutyCycle: 0.75 },
        steps: [
          { tick: 0, inputs: { ENABLE: true }, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: { ENABLE: true }, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: { ENABLE: true }, expectedOutputs: { OUT: true } },
          { tick: 3, inputs: { ENABLE: true }, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "Clock stops when ENABLE=LOW",
        config: { period: 2, dutyCycle: 0.5 },
        steps: [
          { tick: 0, inputs: { ENABLE: true }, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: { ENABLE: false }, expectedOutputs: { OUT: true } },
          { tick: 2, inputs: { ENABLE: false }, expectedOutputs: { OUT: true } },
          { tick: 3, inputs: { ENABLE: true }, expectedOutputs: { OUT: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "Gated Clock Demo",
    description: "A clock with configurable period and duty cycle that only runs when ENABLE is HIGH. Toggle the switch to start/stop the clock.",
    width: 350,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "VALUE_TOGGLE", x: 50, y: 80 },
        { id: "D1", type: "GATED_CLOCK", x: 150, y: 75, config: { period: 2, dutyCycle: 0.5 } },
        { id: "D2", type: "LED", x: 270, y: 80 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "ENABLE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
