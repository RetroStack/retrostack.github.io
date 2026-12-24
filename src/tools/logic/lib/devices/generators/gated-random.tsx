"use client";

/**
 * Gated Random device definition
 * A random signal generator that has a configurable chance to change value each tick,
 * but only when ENABLE is HIGH.
 * This is a tick-driven device with a gating input.
 */

import type { DeviceContext, PinConfiguration, ParsedJSONDevice, ComputeResults, LogicValue } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps, ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";
import { getRawInput } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 50;
const HEIGHT = 50;
const PIN_LENGTH = 20;

const PIN_CONFIG: PinConfiguration = {
  ENABLE: { x: -PIN_LENGTH, y: HEIGHT / 2, direction: "input" },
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

function GatedRandomComponent({ x, y, mode, context }: DeviceComponentProps) {
  const enableValue = getRawInput(context.input, context.pinConfig, "ENABLE");
  const outputValue = context.output.get("OUT");
  const chance = (context.config.get("chance") as number | undefined) ?? 0.5;
  const allowNull = (context.config.get("allowNull") as boolean | undefined) ?? false;

  const enableOpts = context.pinConfig.get("ENABLE") ?? {};
  const outputOpts = context.pinConfig.get("OUT") ?? {};

  const enablePin = PIN_CONFIG["ENABLE"];
  const isActive = mode !== "edit" && outputValue === true;
  const isNull = mode !== "edit" && outputValue === null;
  const isEnabled = mode !== "edit" && context.input.get("ENABLE") === true;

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
      <g fill={isActive ? "#a855f7" : isEnabled ? "#94a3b8" : "#475569"}>
        <circle cx={15} cy={17} r={3} />
        <circle cx={35} cy={17} r={3} />
        <circle cx={25} cy={25} r={3} />
        <circle cx={15} cy={33} r={3} />
        <circle cx={35} cy={33} r={3} />
      </g>

      {/* Gate indicator */}
      <text
        x={6}
        y={12}
        fill={isEnabled ? "#a855f7" : "#475569"}
        fontSize={8}
        fontWeight={600}
      >
        EN
      </text>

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
        GRND
      </text>

      {/* High-Z indicator if enabled */}
      {allowNull && mode === "edit" && (
        <text
          x={WIDTH - 4}
          y={12}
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

export const GATED_RANDOM_DEFINITION: DeviceDefinition = {
  displayName: "Gated Random",
  description: "Random with enable control",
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
    const enableInput = context.input.get("ENABLE");

    // Only change value when enabled (ENABLE is HIGH)
    let outputValue: LogicValue = currentValue;
    if (enableInput === true && Math.random() < chance) {
      outputValue = getRandomValue(allowNull, currentValue);
    }

    return [
      {
        ticks: 0,
        output: { OUT: outputValue },
        state: { outputValue },
      },
    ];
  },

  Component: GatedRandomComponent,

  testCases: {
    sequences: [
      {
        description: "ENABLE=false holds output steady at LOW",
        config: { chance: 1 }, // 100% chance to change, but won't because disabled
        initialState: { outputValue: false },
        steps: [
          { tick: 0, inputs: { ENABLE: false }, expectedOutputs: { OUT: false } },
          { tick: 1, inputs: { ENABLE: false }, expectedOutputs: { OUT: false } },
          { tick: 2, inputs: { ENABLE: false }, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "ENABLE=false holds output steady at HIGH",
        config: { chance: 1 },
        initialState: { outputValue: true },
        steps: [
          { tick: 0, inputs: { ENABLE: false }, expectedOutputs: { OUT: true } },
          { tick: 1, inputs: { ENABLE: false }, expectedOutputs: { OUT: true } },
        ],
      },
      {
        description: "ENABLE=null (High-Z) holds output steady",
        config: { chance: 1 },
        initialState: { outputValue: false },
        steps: [
          { tick: 0, inputs: { ENABLE: null }, expectedOutputs: { OUT: false } },
          { tick: 1, inputs: { ENABLE: null }, expectedOutputs: { OUT: false } },
        ],
      },
      {
        description: "ENABLE=true with 0% chance holds output steady",
        config: { chance: 0 },
        initialState: { outputValue: false },
        steps: [
          { tick: 0, inputs: { ENABLE: true }, expectedOutputs: { OUT: false } },
          { tick: 1, inputs: { ENABLE: true }, expectedOutputs: { OUT: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "Gated Random Demo",
    description: "A random signal generator that only changes when ENABLE is HIGH. Toggle the switch to start/stop randomization.",
    width: 350,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "VALUE_TOGGLE", x: 50, y: 80 },
        { id: "D1", type: "GATED_RANDOM", x: 150, y: 75, config: { chance: 0.5 } },
        { id: "D2", type: "LED", x: 270, y: 80 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "ENABLE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
