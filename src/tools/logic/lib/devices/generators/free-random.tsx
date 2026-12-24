"use client";

/**
 * Free Random device definition
 * A random signal generator that has a configurable chance to change value each tick.
 * This is a tick-driven device that runs continuously.
 */

import type { DeviceContext, PinConfiguration, ParsedJSONDevice, ComputeResults, LogicValue } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 50;
const HEIGHT = 40;
const PIN_LENGTH = 20;

const PIN_CONFIG: PinConfiguration = {
  OUT: { x: WIDTH + PIN_LENGTH, y: HEIGHT / 2, direction: "output", initiator: true },
};

/**
 * Get a random value from the allowed values
 */
function getRandomValue(allowNull: boolean, currentValue: LogicValue): LogicValue {
  const values: LogicValue[] = allowNull ? [true, false, null] : [true, false];
  // Pick a different value than current if possible
  const otherValues = values.filter(v => v !== currentValue);
  if (otherValues.length === 0) return currentValue;
  return otherValues[Math.floor(Math.random() * otherValues.length)];
}

function FreeRandomComponent({ x, y, mode, context }: DeviceComponentProps) {
  const outputValue = context.output.get("OUT");
  const chance = (context.config.get("chance") as number | undefined) ?? 0.5;
  const allowNull = (context.config.get("allowNull") as boolean | undefined) ?? false;

  const outputOpts = context.pinConfig.get("OUT") ?? {};

  const isActive = mode !== "edit" && outputValue === true;
  const isNull = mode !== "edit" && outputValue === null;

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

      {/* Random body */}
      <rect
        x={0}
        y={0}
        width={WIDTH}
        height={HEIGHT}
        fill={isActive ? "rgba(168, 85, 247, 0.1)" : isNull ? "rgba(100, 116, 139, 0.1)" : "transparent"}
        stroke="white"
        strokeWidth={2}
        rx={4}
      />

      {/* Random symbol (dice-like dots) */}
      <g fill={isActive ? "#a855f7" : "#94a3b8"}>
        <circle cx={15} cy={12} r={3} />
        <circle cx={35} cy={12} r={3} />
        <circle cx={25} cy={20} r={3} />
        <circle cx={15} cy={28} r={3} />
        <circle cx={35} cy={28} r={3} />
      </g>

      {/* Chance indicator */}
      {mode !== "edit" && (
        <text
          x={WIDTH / 2}
          y={-4}
          fill="#64748b"
          fontSize={8}
          textAnchor="middle"
        >
          {Math.round(chance * 100)}%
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
        RND
      </text>

      {/* High-Z indicator if enabled */}
      {allowNull && mode === "edit" && (
        <text
          x={WIDTH - 4}
          y={10}
          fill="#64748b"
          fontSize={7}
          textAnchor="end"
        >
          Z
        </text>
      )}
    </g>
  );
}

export const FREE_RANDOM_DEFINITION: DeviceDefinition = {
  displayName: "Free Random",
  description: "Random signal generator",
  category: "generators",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  getInitialConfig: () => ({
    chance: 0.5, // Probability of changing value each tick (0-1)
    allowNull: false, // Whether to include High-Z in possible values
    isTickDriven: true, // This device needs compute called every tick
  }),

  getConfigMetadata: (): ConfigMetadata => ({
    chance: { type: "percentage", label: "Change Chance" },
    allowNull: { type: "boolean", label: "Allow High-Z" },
    isTickDriven: { type: "readonly", label: "Tick Driven" },
  }),

  getInitialState: () => ({
    outputValue: false as LogicValue,
  }),

  verifyJSONConfig: (_version: number, device: ParsedJSONDevice) => {
    const chance = device.config?.chance;
    if (chance !== undefined && (typeof chance !== "number" || chance < 0 || chance > 1)) {
      return { success: false, error: "Chance must be a number between 0 and 1" };
    }
    const allowNull = device.config?.allowNull;
    if (allowNull !== undefined && typeof allowNull !== "boolean") {
      return { success: false, error: "allowNull must be a boolean" };
    }
    return { success: true };
  },

  compute: (context: DeviceContext): ComputeResults => {
    const chance = (context.config.get("chance") as number | undefined) ?? 0.5;
    const allowNull = (context.config.get("allowNull") as boolean | undefined) ?? false;
    const currentValue = (context.state.get("outputValue") as LogicValue) ?? false;

    // Randomly change value based on chance
    const outputValue: LogicValue = Math.random() < chance
      ? getRandomValue(allowNull, currentValue)
      : currentValue;

    return [
      {
        ticks: 0,
        output: { OUT: outputValue },
        state: { outputValue },
      },
    ];
  },

  Component: FreeRandomComponent,

  testCases: {
    sequences: [
      {
        description: "Random generator with 0% chance keeps output steady",
        config: { chance: 0 },
        initialState: { outputValue: false },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: false } },
          { tick: 1, inputs: {}, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: {}, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "Random generator with 0% chance preserves HIGH state",
        config: { chance: 0 },
        initialState: { outputValue: true },
        steps: [
          { tick: 0, inputs: {}, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: {}, expectedOutputs: { OUT: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "Free Random Demo",
    description: "A random signal generator with 50% chance to change each tick. Connect to an LED to see random blinking.",
    width: 300,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 3,
      devices: [
        { id: "D0", type: "FREE_RANDOM", x: 80, y: 80, config: { chance: 0.5 } },
        { id: "D1", type: "LED", x: 180, y: 80 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "IN" } },
      ],
    },
  },
};
