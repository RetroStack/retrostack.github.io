"use client";

/**
 * Bus Splitter device definition
 * Splits a bus input into multiple single-bit outputs
 */

import type {
  DeviceContext,
  PinConfiguration,
  ComputeResults,
  LogicValue,
} from "@/tools/logic/lib/types";
import type {
  DeviceDefinition,
  DeviceComponentProps,
  ConfigMetadata,
} from "@/tools/logic/lib/devices/device-definition";
import { InputPinLine } from "@/tools/logic/lib/devices/shared/InputPinLine";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";
import { isBusValue } from "@/tools/logic/lib/types";
import { widenedSignalNames } from "@/tools/logic/lib/config-values";
import { getWireValue } from "@/tools/logic/lib/utils";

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
 * Generate pin configuration for bus splitter
 */
function generatePinConfiguration(busWidth: number, signalNames: string[]): PinConfiguration {
  const height = calculateHeight(busWidth);
  const pins: PinConfiguration = {};

  // Bus input pin (on the left)
  pins["BUS"] = {
    x: -PIN_LENGTH,
    y: 0,
    direction: "input",
    width: signalNames,
  };

  // Generate output pins (single-bit, on the right)
  for (let i = 0; i < busWidth; i++) {
    const pinName = signalNames[i] || `D${i}`;
    const yOffset = (i - (busWidth - 1) / 2) * PIN_SPACING;
    pins[pinName] = {
      x: WIDTH + PIN_LENGTH,
      y: yOffset,
      direction: "output",
      initiator: false,
    };
  }

  return pins;
}

function BusSplitterComponent({ x, y, mode, context }: DeviceComponentProps) {
  const busWidth = (context.config.get("busWidth") as number) ?? DEFAULT_BUS_WIDTH;
  const signalNames = (context.config.get("signalNames") as string[]) ?? generateDefaultSignalNames(busWidth);
  const height = calculateHeight(busWidth);
  // The bus pin's own options, as every other pin's: the panel offers them and the runtime applies them.
  const busOpts = context.pinConfig.get("BUS") ?? {};

  // Get the bus input value
  const busInput = context.input.get("BUS");
  const busValue = isBusValue(busInput) ? busInput : {};

  // Check if any signal is high for the glow effect
  const hasHighSignal = Object.values(busValue).some((v) => v === true);
  const isActive = mode === "run" && hasHighSignal;
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Bus input pin */}
      <InputPinLine
        wireX={-PIN_LENGTH}
        wireY={0}
        orientation="left"
        length={PIN_LENGTH}
        inverted={busOpts.inverted ?? false}
        terminated={busOpts.terminated ?? false}
        value={getWireValue(context.input, context.pinConfig, "BUS")}
        mode={mode}
      />

      {/* Bus width indicator */}
      <text
        x={-PIN_LENGTH + 8}
        y={-8}
        fill="#a855f7"
        fontSize={8}
        textAnchor="start"
        dominantBaseline="middle"
      >
        [{busWidth}]
      </text>

      {/* Output pins */}
      {signalNames.map((name, i) => {
        const yOffset = (i - (busWidth - 1) / 2) * PIN_SPACING;
        const outputValue = context.output.get(name) as LogicValue;
        const pinOpts = context.pinConfig.get(name) ?? {};

        return (
          <g key={name}>
            <OutputPinLine
              bodyX={WIDTH}
              bodyY={yOffset}
              orientation="right"
              length={PIN_LENGTH}
              inverted={pinOpts.inverted ?? false}
              openCollector={pinOpts.openCollector ?? false}
              terminated={pinOpts.terminated ?? false}
              value={outputValue}
              mode={mode}
            />
            {/* Pin label */}
            <text
              x={WIDTH - 4}
              y={yOffset}
              fill="#94a3b8"
              fontSize={9}
              textAnchor="end"
              dominantBaseline="middle"
            >
              {name}
            </text>
          </g>
        );
      })}

      {/* Trapezoid body (narrower at input side, wider at output) */}
      <path
        d={`
          M 0 ${-height / 4}
          L ${WIDTH} ${-height / 2}
          L ${WIDTH} ${height / 2}
          L 0 ${height / 4}
          Z
        `}
        fill={fillColor}
        stroke="white"
        strokeWidth={2}
      />

      {/* Bus indicator diagonal lines on the input side */}
      <line
        x1={4}
        y1={-6}
        x2={8}
        y2={6}
        stroke="#a855f7"
        strokeWidth={2}
      />
      <line
        x1={8}
        y1={-6}
        x2={12}
        y2={6}
        stroke="#a855f7"
        strokeWidth={2}
      />
    </g>
  );
}

export const BUS_SPLITTER_DEFINITION: DeviceDefinition = {
  displayName: "Bus Splitter",
  description: "Splits a bus into single-bit outputs",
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

    // Read bus input and split into individual outputs
    const busInput = context.input.get("BUS");
    const busValue = isBusValue(busInput) ? busInput : {};

    // Create output record with individual signals
    const output: Record<string, LogicValue> = {};
    for (const name of signalNames) {
      // Get the signal from the bus, default to null if not present. A line
      // that is there and Invalid stays Invalid: `?? null` made it High-Z, and
      // a conflict up the bus stopped here as a floating line.
      output[name] = name in busValue ? busValue[name] : null;
    }

    return [
      {
        ticks: 0,
        output,
      },
    ];
  },

  Component: BusSplitterComponent,

  testCases: {
    truthTable: [
      {
        description: "Splits bus with all HIGH signals",
        config: { busWidth: 2, signalNames: ["D0", "D1"] },
        inputs: { BUS: { D0: true, D1: true } },
        expectedOutputs: { D0: true, D1: true },
      },
      {
        description: "Splits bus with mixed signals",
        config: { busWidth: 2, signalNames: ["D0", "D1"] },
        inputs: { BUS: { D0: true, D1: false } },
        expectedOutputs: { D0: true, D1: false },
      },
      {
        description: "Splits bus with all LOW signals",
        config: { busWidth: 2, signalNames: ["D0", "D1"] },
        inputs: { BUS: { D0: false, D1: false } },
        expectedOutputs: { D0: false, D1: false },
      },
      {
        description: "Missing bus signals default to null",
        config: { busWidth: 2, signalNames: ["D0", "D1"] },
        inputs: { BUS: {} },
        expectedOutputs: { D0: null, D1: null },
      },
    ],
  },
};
