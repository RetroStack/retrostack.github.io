"use client";

/**
 * GND (Ground) device definition
 * Always outputs logic LOW
 */

import type { DeviceContext, PinConfiguration, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { OutputPinLine } from "@/tools/logic/lib/devices/shared/OutputPinLine";

const WIDTH = 30;
const HEIGHT = 20;
const PIN_LENGTH = 20;

const PIN_CONFIG: PinConfiguration = {
  OUT: { x: 0, y: -PIN_LENGTH, direction: "output", initiator: true },
};

function GNDComponent({ x, y, mode, context }: DeviceComponentProps) {
  const outputValue = context.output.get("OUT");

  const outputOpts = context.pinConfig.get("OUT") ?? {};

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Output pin line (upward) */}
      <OutputPinLine
        bodyX={0}
        bodyY={-5}
        orientation="up"
        length={PIN_LENGTH - 5}
        inverted={outputOpts.inverted ?? false}
        openCollector={outputOpts.openCollector ?? false}
        terminated={outputOpts.terminated ?? false}
        value={outputValue}
        mode={mode}
      />

      {/* GND symbol - three horizontal lines */}
      <line x1={0} y1={-5} x2={0} y2={5} stroke="white" strokeWidth={2} />
      <line x1={-8} y1={5} x2={8} y2={5} stroke="white" strokeWidth={2} />
      <line x1={-5} y1={9} x2={5} y2={9} stroke="white" strokeWidth={2} />
      <line x1={-2} y1={13} x2={2} y2={13} stroke="white" strokeWidth={2} />
    </g>
  );
}

export const GND_DEFINITION: DeviceDefinition = {
  displayName: "GND (Low)",
  description: "Constant LOW output",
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
        output: { OUT: false },
      },
    ];
  },

  Component: GNDComponent,

  testCases: {
    truthTable: [
      { description: "GND always outputs LOW", inputs: {}, expectedOutputs: { OUT: false } },
    ],
  },

  showcaseSchematic: {
    title: "GND Demo",
    description: "GND provides a constant LOW signal. Connected to an LED, it stays off.",
    width: 300,
    height: 200,
    schematic: {
      version: 1,
      nextDeviceId: 3,
      devices: [
        { id: "D0", type: "GND", x: 130, y: 120 },
        { id: "D1", type: "LED", x: 110, y: 60 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "IN" } },
      ],
    },
  },
};
