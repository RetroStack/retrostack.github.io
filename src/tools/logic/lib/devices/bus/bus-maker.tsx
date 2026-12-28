"use client";

/**
 * Bus Maker device definition
 * Combines multiple single-bit inputs into a bus output
 */

import type {
  DeviceContext,
  PinConfiguration,
  ComputeResults,
  BusValue,
  LogicValue,
} from "@/tools/logic/lib/types";
import type {
  DeviceDefinition,
  DeviceComponentProps,
  ConfigMetadata,
} from "@/tools/logic/lib/devices/device-definition";
import { getRawInput, readPinValue } from "@/tools/logic/lib/utils";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { isBusValue } from "@/tools/logic/lib/types";
import { widenedSignalNames } from "@/tools/logic/lib/config-values";

const WIDTH = 50;
const BASE_HEIGHT = 60;
const PIN_SPACING = 20;
const PIN_LENGTH = 20;
const MIN_BUS_WIDTH = 2;
const MAX_BUS_WIDTH = 16;
const DEFAULT_BUS_WIDTH = 4;

/**
 * Generate default signal names for a given bus width
 */
function generateDefaultSignalNames(busWidth: number): string[] {
  return Array.from({ length: busWidth }, (_, i) => `D${i}`);
}

/**
 * Calculate the height based on bus width
 */
function calculateHeight(busWidth: number): number {
  return Math.max(BASE_HEIGHT, (busWidth - 1) * PIN_SPACING + 40);
}

/**
 * Generate pin configuration for bus maker
 */
function generatePinConfiguration(busWidth: number, signalNames: string[]): PinConfiguration {
  const height = calculateHeight(busWidth);
  const pins: PinConfiguration = {};

  // Generate input pins (single-bit, on the left)
  for (let i = 0; i < busWidth; i++) {
    const pinName = signalNames[i] || `D${i}`;
    const yOffset = (i - (busWidth - 1) / 2) * PIN_SPACING;
    pins[pinName] = {
      x: -PIN_LENGTH,
      y: yOffset,
      direction: "input",
    };
  }

  // Bus output pin (on the right)
  pins["BUS"] = {
    x: WIDTH + PIN_LENGTH,
    y: 0,
    direction: "output",
    initiator: false,
    width: signalNames,
  };

  return pins;
}

function BusMakerComponent({ x, y, mode, context }: DeviceComponentProps) {
  const busWidth = (context.config.get("busWidth") as number) ?? DEFAULT_BUS_WIDTH;
  const signalNames = (context.config.get("signalNames") as string[]) ?? generateDefaultSignalNames(busWidth);
  const height = calculateHeight(busWidth);
  // The bus pin's own options, as every other pin's: the panel offers them and the runtime applies them.
  const busOpts = context.pinConfig.get("BUS") ?? {};

  // Get the bus output value
  const busOutput = context.output.get("BUS");
  const busValue = isBusValue(busOutput) ? busOutput : {};

  // Check if any signal is high for the glow effect
  const hasHighSignal = Object.values(busValue).some((v) => v === true);
  const isActive = mode === "run" && hasHighSignal;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Input pins */}
      {signalNames.map((name, i) => {
        const yOffset = (i - (busWidth - 1) / 2) * PIN_SPACING;
        const inputValue = getRawInput(
          context.input as Map<string, LogicValue>,
          context.pinConfig,
          name
        );
        const pinOpts = context.pinConfig.get(name) ?? {};

        return (
          <g key={name}>
            <InputPinLine
              wireX={-PIN_LENGTH}
              wireY={yOffset}
              orientation="left"
              length={PIN_LENGTH}
              inverted={pinOpts.inverted ?? false}
              terminated={pinOpts.terminated ?? false}
              value={inputValue}
              mode={mode}
            />
            {/* Pin label */}
            <text
              x={4}
              y={yOffset}
              fill="#94a3b8"
              fontSize={9}
              textAnchor="start"
              dominantBaseline="middle"
            >
              {name}
            </text>
          </g>
        );
      })}

      {/* Bus output pin */}
      <OutputPinLine
        bodyX={WIDTH}
        bodyY={0}
        orientation="right"
        length={PIN_LENGTH}
        inverted={busOpts.inverted ?? false}
        openCollector={busOpts.openCollector ?? false}
        terminated={busOpts.terminated ?? false}
        value={readPinValue(context, "output", "BUS")}
        mode={mode}
      />

      {/* Bus width indicator */}
      <text
        x={WIDTH + PIN_LENGTH - 8}
        y={-8}
        fill="#a855f7"
        fontSize={8}
        textAnchor="end"
        dominantBaseline="middle"
      >
        [{busWidth}]
      </text>

      {/* Trapezoid body (wider at input side, narrower at output) */}
      <path
        d={`
          M 0 ${-height / 2}
          L ${WIDTH} ${-height / 4}
          L ${WIDTH} ${height / 4}
          L 0 ${height / 2}
          Z
        `}
        fill={fillColor}
        stroke="white"
        strokeWidth={2}
      />

      {/* Bus indicator diagonal lines on the output side */}
      <line
        x1={WIDTH - 8}
        y1={-6}
        x2={WIDTH - 4}
        y2={6}
        stroke="#a855f7"
        strokeWidth={2}
      />
      <line
        x1={WIDTH - 12}
        y1={-6}
        x2={WIDTH - 8}
        y2={6}
        stroke="#a855f7"
        strokeWidth={2}
      />
    </g>
  );
}

export const BUS_MAKER_DEFINITION: DeviceDefinition = {
  displayName: "Bus Maker",
  description: "Combines single-bit inputs into a bus",
  isBasic: false,
  category: "bus",

  getLayout: (config) => {
    const busWidth = (config.get("busWidth") as number) ?? DEFAULT_BUS_WIDTH;
    const signalNames = (config.get("signalNames") as string[]) ?? generateDefaultSignalNames(busWidth);
    const height = calculateHeight(busWidth);

    return {
      width: WIDTH,
      height,
      pins: generatePinConfiguration(busWidth, signalNames),
    };
  },

  getInitialConfig: () => ({
    busWidth: DEFAULT_BUS_WIDTH,
    signalNames: generateDefaultSignalNames(DEFAULT_BUS_WIDTH),
  }),

  getConfigMetadata: (): ConfigMetadata => ({
    busWidth: {
      type: "integer",
      min: MIN_BUS_WIDTH,
      max: MAX_BUS_WIDTH,
      label: "Bus Width",
      description: "Number of signals in the bus",
    },
    signalNames: {
      type: "string-array",
      label: "Signal Names",
      description: "Names of each signal in the bus",
      // The lines are pins beside the bus pin, and one named BUS would take its place
      reserved: ["BUS"],
    },
  }),

  onConfigChange: (key, value, currentConfig) => {
    // When busWidth changes, adjust signalNames array to match
    if (key === "busWidth") {
      const newWidth = value as number;
      const currentNames = (currentConfig.get("signalNames") as string[]) ?? [];

      if (newWidth > currentNames.length) {
        // Expanding: add new default names, each one no line has yet
        return { signalNames: widenedSignalNames(currentNames, newWidth) };
      } else if (newWidth < currentNames.length) {
        // Shrinking: truncate the array
        return { signalNames: currentNames.slice(0, newWidth) };
      }
    }
    return undefined;
  },

  compute: (context: DeviceContext): ComputeResults => {
    const busWidth = (context.config.get("busWidth") as number) ?? DEFAULT_BUS_WIDTH;
    const signalNames = (context.config.get("signalNames") as string[]) ?? generateDefaultSignalNames(busWidth);

    // Read each single-bit input and combine into bus output
    const busValue: BusValue = {};
    for (const name of signalNames) {
      const inputValue = context.input.get(name);
      // Single-bit inputs should be LogicValue, not BusValue
      busValue[name] = isBusValue(inputValue) ? null : (inputValue as LogicValue);
    }

    return [
      {
        ticks: 0,
        output: { BUS: busValue },
      },
    ];
  },

  Component: BusMakerComponent,

  testCases: {
    truthTable: [
      {
        description: "Combines all HIGH inputs into bus",
        config: { busWidth: 2, signalNames: ["D0", "D1"] },
        inputs: { D0: true, D1: true },
        expectedOutputs: { BUS: { D0: true, D1: true } },
      },
      {
        description: "Combines mixed inputs into bus",
        config: { busWidth: 2, signalNames: ["D0", "D1"] },
        inputs: { D0: true, D1: false },
        expectedOutputs: { BUS: { D0: true, D1: false } },
      },
      {
        description: "Combines all LOW inputs into bus",
        config: { busWidth: 2, signalNames: ["D0", "D1"] },
        inputs: { D0: false, D1: false },
        expectedOutputs: { BUS: { D0: false, D1: false } },
      },
      {
        description: "Handles null inputs",
        config: { busWidth: 2, signalNames: ["D0", "D1"] },
        inputs: { D0: null, D1: null },
        expectedOutputs: { BUS: { D0: null, D1: null } },
      },
    ],
  },
};
