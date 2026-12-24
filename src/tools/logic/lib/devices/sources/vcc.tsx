"use client";

/**
 * VCC (Power Supply High) device definition
 * Always outputs logic HIGH
 */

import type { DeviceContext, PinConfiguration, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 30;
const HEIGHT = 20;
const PIN_LENGTH = 20;

const PIN_CONFIG: PinConfiguration = {
  OUT: { x: 0, y: HEIGHT / 2 + PIN_LENGTH, direction: "output", initiator: true },
};

function VCCComponent({ x, y, mode, context }: DeviceComponentProps) {
  const outputValue = context.output.get("OUT");

  const outputOpts = context.pinConfig.get("OUT") ?? {};

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Output pin line (downward) */}
      <OutputPinLine
        bodyX={0}
        bodyY={10}
        orientation="down"
        length={PIN_LENGTH}
        inverted={outputOpts.inverted ?? false}
        openCollector={outputOpts.openCollector ?? false}
        terminated={outputOpts.terminated ?? false}
        value={outputValue}
        mode={mode}
      />

      {/* VCC symbol - circle with + */}
      <circle cx={0} cy={0} r={10} fill="transparent" stroke="white" strokeWidth={2} />
      <text x={0} y={4} fill="white" fontSize={12} textAnchor="middle">
        +
      </text>
    </g>
  );
}

export const VCC_DEFINITION: DeviceDefinition = {
  displayName: "VCC (High)",
  description: "Constant HIGH output",
  isBasic: true,
  category: "sources",

  getLayout: () => ({
    width: WIDTH,
    height: HEIGHT,
    pins: PIN_CONFIG,
  }),

  compute: (_context: DeviceContext): ComputeResults => {
    return [
      {
        ticks: 0,
        output: { OUT: true },
      },
    ];
  },

  Component: VCCComponent,

  testCases: {
    truthTable: [
      { description: "VCC always outputs HIGH", inputs: {}, expectedOutputs: { OUT: true } },
    ],
  },

  showcaseSchematic: {
    title: "VCC Demo",
    description: "VCC provides a constant HIGH signal. Connected directly to an LED, it stays lit.",
    width: 300,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 3,
      devices: [
        { id: "D0", type: "VCC", x: 130, y: 50 },
        { id: "D1", type: "LED", x: 110, y: 100 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "IN" } },
      ],
    },
  },
};
