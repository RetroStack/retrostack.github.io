"use client";

/**
 * Free Clock device definition
 * A clock with configurable period and duty cycle.
 * This is a tick-driven device that runs continuously.
 */

import type { DeviceContext, PinConfiguration, ParsedJSONDevice, ComputeResults } from "@/tools/logic/lib/types";
import { clockTicks } from "@/tools/logic/lib/devices/shared/clock-ticks";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 50;
const HEIGHT = 40;
const PIN_LENGTH = 20;

const PIN_CONFIG: PinConfiguration = {
  OUT: { x: WIDTH + PIN_LENGTH, y: HEIGHT / 2, direction: "output", initiator: true },
};

function FreeClockComponent({ x, y, mode, context }: DeviceComponentProps) {
  const outputValue = context.output.get("OUT");
  const period = (context.config.get("period") as number | undefined) ?? 2;
  const dutyCycle = (context.config.get("dutyCycle") as number | undefined) ?? 0.5;

  const outputOpts = context.pinConfig.get("OUT") ?? {};

  const isActive = mode !== "edit" && outputValue === true;

  // Calculate duty cycle percentage for display
  const dutyPercent = Math.round(dutyCycle * 100);

  return (
    <g transform={`translate(${x}, ${y})`}>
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

      {/* Clock symbol (square wave) - adjust for duty cycle visualization */}
      <path
        d="M 8 28 L 8 12 L 18 12 L 18 28 L 28 28 L 28 12 L 38 12 L 38 28"
        fill="none"
        stroke={isActive ? "#22c55e" : "#94a3b8"}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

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
          x={WIDTH / 2}
          y={-4}
          fill="#64748b"
          fontSize={7}
          textAnchor="middle"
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
        CLK
      </text>
    </g>
  );
}

export const FREE_CLOCK_DEFINITION: DeviceDefinition = {
  displayName: "Free Clock",
  description: "Free-running clock signal",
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

    const { highTicks, lowTicks } = clockTicks(period, dutyCycle);

    // Decrement counter
    ticksRemaining--;

    // Toggle when counter reaches zero
    if (ticksRemaining <= 0) {
      outputValue = !outputValue;
      // Set next duration based on new state
      ticksRemaining = outputValue ? highTicks : lowTicks;
    }

    return [
      {
        ticks: 0,
        output: { OUT: outputValue },
        state: { outputValue, ticksRemaining },
      },
    ];
  },

  Component: FreeClockComponent,

  testCases: {
    sequences: [
      {
        description: "Clock toggles with period 2 (50% duty)",
        config: { period: 2, dutyCycle: 0.5 },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: {}, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 3, inputs: {}, expectedOutputs: { OUT: false } },
        ],
      },
      // The period is kept where the duty cannot be: these three ran as
      // two ticks HIGH and one LOW, a clock of three ticks.
      {
        description: "Period 2 at 75% duty is still a clock of 2 ticks",
        config: { period: 2, dutyCycle: 0.75 },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: {}, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 3, inputs: {}, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "Period 2 at 100% duty is still a clock of 2 ticks",
        config: { period: 2, dutyCycle: 1 },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: {}, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 3, inputs: {}, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "Period 2 at 0% duty is HIGH for its one tick of two",
        config: { period: 2, dutyCycle: 0 },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: {}, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: {}, expectedOutputs: { OUT: true } },
        ],
      },
      {
        description: "Clock with period 4 and 75% duty cycle",
        config: { period: 4, dutyCycle: 0.75 },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 2, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 3, inputs: {}, expectedOutputs: { OUT: false } },
          { tick: 4, inputs: {}, expectedOutputs: { OUT: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "Free Clock Demo",
    description: "A free-running clock with configurable period and duty cycle. Connect to an LED to see it blink in debug mode.",
    width: 300,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 3,
      devices: [
        { id: "D0", type: "FREE_CLOCK", x: 80, y: 80, config: { period: 2, dutyCycle: 0.5 } },
        { id: "D1", type: "LED", x: 180, y: 80 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "IN" } },
      ],
    },
  },
};
