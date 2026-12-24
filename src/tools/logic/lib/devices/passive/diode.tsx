"use client";

/**
 * Diode device definition
 * Allows signal flow in one direction only (Anode → Cathode)
 */

import type { DeviceContext, PinConfiguration, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { BidirectionalPinLine } from "@/tools/logic/lib/devices/shared/BidirectionalPinLine";
import { getDisplayValueColor } from "@/tools/logic/lib/utils";

const WIDTH = 50;
const HEIGHT = 20;

const PIN_CONFIG: PinConfiguration = {
  A: { x: 0, y: HEIGHT / 2, direction: "bidirectional" },
  K: { x: WIDTH, y: HEIGHT / 2, direction: "bidirectional" },
};

function DiodeComponent({ x, y, mode, context }: DeviceComponentProps) {
  const inputA = context.input.get("A");
  const outputK = context.output.get("K");

  // Show forward flow if A has signal and K is outputting
  const displayValue = outputK ?? inputA ?? null;
  const wireColor = getDisplayValueColor(displayValue, mode);
  const anodeColor = getDisplayValueColor(inputA, mode);
  const cathodeColor = getDisplayValueColor(outputK, mode);

  const centerX = WIDTH / 2;
  const centerY = HEIGHT / 2;
  const triangleSize = 12;

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Anode wire (left) */}
      <BidirectionalPinLine x1={0} y1={centerY} x2={centerX - triangleSize} y2={centerY} value={inputA} mode={mode} />

      {/* Cathode wire (right) */}
      <BidirectionalPinLine x1={centerX + 2} y1={centerY} x2={WIDTH} y2={centerY} value={outputK} mode={mode} />

      {/* Diode triangle (pointing right towards cathode) */}
      <polygon
        points={`${centerX - triangleSize},${centerY - triangleSize} ${centerX - triangleSize},${centerY + triangleSize} ${centerX + 2},${centerY}`}
        fill={displayValue === true ? "#22c55e" : displayValue === false ? "#374151" : "#6b7280"}
        stroke="white"
        strokeWidth={1.5}
      />

      {/* Cathode bar (vertical line at cathode) */}
      <line
        x1={centerX + 2}
        y1={centerY - triangleSize}
        x2={centerX + 2}
        y2={centerY + triangleSize}
        stroke="white"
        strokeWidth={2}
      />

      {/* Connection dots at endpoints */}
      <circle cx={0} cy={centerY} r={3} fill={anodeColor} />
      <circle cx={WIDTH} cy={centerY} r={3} fill={cathodeColor} />
    </g>
  );
}

export const DIODE_DEFINITION: DeviceDefinition = {
  displayName: "Diode",
  description: "One-way signal flow",
  category: "passive",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const inputA = context.input.get("A");
    // Only forward direction: A → K
    // Reverse direction is blocked (K does not affect A)
    return [
      {
        ticks: 0,
        output: {
          A: null, // Diode doesn't drive back to A
          K: inputA, // Forward: A drives K
        },
      },
    ];
  },

  Component: DiodeComponent,

  testCases: {
    truthTable: [
      { description: "Forward: HIGH at anode -> HIGH at cathode", inputs: { A: true }, expectedOutputs: { A: null, K: true } },
      { description: "Forward: LOW at anode -> LOW at cathode", inputs: { A: false }, expectedOutputs: { A: null, K: false } },
      { description: "Forward: null at anode -> null at cathode", inputs: { A: null }, expectedOutputs: { A: null, K: null } },
    ],
  },

  showcaseSchematic: {
    title: "Diode Demo",
    description: "Allows current flow in one direction only (Anode to Cathode). VCC at anode lights the LED; reverse blocks flow.",
    width: 400,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "VCC", x: 100, y: 70 },
        { id: "D1", type: "DIODE", x: 175, y: 110 },
        { id: "D2", type: "LED", x: 280, y: 100 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "K" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
