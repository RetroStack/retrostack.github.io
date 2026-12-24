"use client";

/**
 * Reference Point device definition
 * A named virtual connection point that allows multiple devices to share
 * the same electrical signal without physical wires. All reference points
 * with the same name act as if connected by an invisible wire.
 *
 * Use cases:
 * - Power distribution (VCC/GND rails without wire clutter)
 * - Clock signal distribution
 * - Reset lines
 * - Any signal that needs to go to multiple places
 */

import type {
  DeviceContext,
  PinConfiguration,
  ComputeResults,
  PinWidth,
} from "@/tools/logic/lib/types";
import type {
  DeviceDefinition,
  DeviceComponentProps,
  ConfigMetadata,
} from "@/tools/logic/lib/devices/device-definition";
import { isBusValue } from "@/tools/logic/lib/types";
import { widenedSignalNames } from "@/tools/logic/lib/config-values";
import { getDisplayValueColor } from "@/tools/logic/lib/utils";
import { BidirectionalPinLine } from "@/tools/logic/lib/devices/shared/BidirectionalPinLine";

const WIDTH = 60;
const HEIGHT = 24;
const PIN_LENGTH = 15;
const MIN_BUS_WIDTH = 1;
const MAX_BUS_WIDTH = 16;
const DEFAULT_BUS_WIDTH = 1;

/**
 * Generate default signal names for a given bus width
 */
function generateDefaultSignalNames(busWidth: number): string[] {
  return Array.from({ length: busWidth }, (_, i) => `D${i}`);
}

/**
 * Generate pin configuration based on bus width
 */
function generatePinConfiguration(busWidth: number, signalNames: string[]): PinConfiguration {
  // As wide as Bus Width says: a name is made up for a line that has none,
  // and names past the width are left out. The width was the list's own
  // length, so a file giving busWidth 8 and no names had a bus of one line.
  const pinWidth: PinWidth | undefined = busWidth > 1 ? widenedSignalNames(signalNames, busWidth).slice(0, busWidth) : undefined;

  return {
    P: {
      x: WIDTH + PIN_LENGTH,
      y: 0,
      direction: "bidirectional",
      width: pinWidth,
    },
  };
}

function ReferencePointComponent({ x, y, mode, context }: DeviceComponentProps) {
  const name = (context.config.get("name") as string) ?? "REF";
  const busWidth = (context.config.get("busWidth") as number) ?? DEFAULT_BUS_WIDTH;

  // Get the signal value (either from input or output)
  const inputValue = context.input.get("P");
  const outputValue = context.output.get("P");
  const displayValue = outputValue ?? inputValue ?? null;

  const wireColor = getDisplayValueColor(displayValue, mode);

  // Determine if signal is active for glow effect
  let isActive = false;
  if (mode === "run") {
    if (isBusValue(displayValue)) {
      isActive = Object.values(displayValue).some((v) => v === true);
    } else {
      isActive = displayValue === true;
    }
  }
  const fillColor = isActive ? "rgba(34, 197, 94, 0.1)" : "transparent";

  // Flag/arrow shape dimensions
  const flagWidth = WIDTH;
  const flagHeight = HEIGHT;
  const arrowPointX = flagWidth - 8;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Flag/arrow body shape */}
      <path
        d={`
          M 0 ${-flagHeight / 2}
          L ${arrowPointX} ${-flagHeight / 2}
          L ${flagWidth} 0
          L ${arrowPointX} ${flagHeight / 2}
          L 0 ${flagHeight / 2}
          Z
        `}
        fill={fillColor}
        stroke="white"
        strokeWidth={2}
      />

      {/* Reference name label */}
      <text
        x={arrowPointX / 2}
        y={0}
        fill="white"
        fontSize={10}
        fontWeight="bold"
        textAnchor="middle"
        dominantBaseline="middle"
      >
        {name}
      </text>

      {/* Bus width indicator (only show for buses) */}
      {busWidth > 1 && (
        <text
          x={WIDTH + PIN_LENGTH - 4}
          y={-10}
          fill="#a855f7"
          fontSize={8}
          textAnchor="end"
          dominantBaseline="middle"
        >
          [{busWidth}]
        </text>
      )}

      {/* Pin line from arrow point to connection dot */}
      <BidirectionalPinLine
        x1={flagWidth}
        y1={0}
        x2={WIDTH + PIN_LENGTH}
        y2={0}
        value={displayValue}
        mode={mode}
        strokeWidth={busWidth > 1 ? 3 : 2}
      />

      {/* Connection dot */}
      <circle
        cx={WIDTH + PIN_LENGTH}
        cy={0}
        r={3}
        fill={wireColor}
      />
    </g>
  );
}

export const REFERENCE_POINT_DEFINITION: DeviceDefinition = {
  displayName: "Reference Point",
  description: "Named virtual connection point for wireless signal distribution",
  isBasic: true,
  category: "passive",
  role: { kind: "net-label", pin: "P" },

  getLayout: (config) => {
    const busWidth = (config.get("busWidth") as number) ?? DEFAULT_BUS_WIDTH;
    const signalNames = (config.get("signalNames") as string[]) ?? generateDefaultSignalNames(busWidth);

    return {
      width: WIDTH,
      height: HEIGHT,
      pins: generatePinConfiguration(busWidth, signalNames),
    };
  },

  getInitialConfig: () => ({
    name: "REF",
    busWidth: DEFAULT_BUS_WIDTH,
    signalNames: generateDefaultSignalNames(DEFAULT_BUS_WIDTH),
  }),

  getConfigMetadata: (): ConfigMetadata => ({
    name: {
      type: "string",
      label: "Name",
      description: "Reference point identifier - all points with the same name are connected",
    },
    busWidth: {
      type: "integer",
      min: MIN_BUS_WIDTH,
      max: MAX_BUS_WIDTH,
      label: "Bus Width",
      description: "Number of signals (1 = single-bit, >1 = bus)",
    },
    signalNames: {
      type: "string-array",
      label: "Signal Names",
      description: "Names of each signal in the bus (only used when bus width > 1)",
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
    // Reference points are pass-through devices. The runtime gives every
    // point of one name the same input: what all their drivers come to
    // together (LogicRuntime.netPinsOf).
    const inputValue = context.input.get("P");

    return [
      {
        ticks: 0,
        output: { P: inputValue },
      },
    ];
  },

  Component: ReferencePointComponent,

  testCases: {
    truthTable: [
      { description: "Passes through HIGH", inputs: { P: true }, expectedOutputs: { P: true } },
      { description: "Passes through LOW", inputs: { P: false }, expectedOutputs: { P: false } },
      { description: "Passes through null", inputs: { P: null }, expectedOutputs: { P: null } },
    ],
  },

  showcaseSchematic: {
    title: "Reference Point Demo",
    description:
      "Reference points with the same name are virtually connected. The LED lights because both REF points share the signal from VCC.",
    width: 350,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 50 },
        { id: "D1", type: "REFERENCE_POINT", x: 100, y: 100, config: { name: "PWR", busWidth: 1, signalNames: ["D0"] } },
        { id: "D2", type: "REFERENCE_POINT", x: 180, y: 100, config: { name: "PWR", busWidth: 1, signalNames: ["D0"] } },
        { id: "D3", type: "LED", x: 290, y: 80 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "P" } },
        { from: { deviceId: "D2", pinName: "P" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
