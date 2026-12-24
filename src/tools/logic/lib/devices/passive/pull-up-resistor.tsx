"use client";

/**
 * Pull-up Resistor device definition
 * If input is null/undefined, outputs HIGH; else passes through
 */

import type { DeviceContext, PinConfiguration, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { ResistorBase, RESISTOR_WIDTH, RESISTOR_HEIGHT } from "@/tools/logic/lib/devices/shared/ResistorBase";

const PIN_CONFIG: PinConfiguration = {
  IO: { x: RESISTOR_WIDTH / 2, y: RESISTOR_HEIGHT, direction: "bidirectional" },
};

function PullUpResistorComponent({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <ResistorBase
      x={x}
      y={y}
      mode={mode}
      outputValue={context.output.get("IO")}
      type="pull-up"
    />
  );
}

export const PULL_UP_RESISTOR_DEFINITION: DeviceDefinition = {
  displayName: "Pull-up",
  description: "Pulls line HIGH when floating",
  category: "passive",
  role: { kind: "weak-driver" },

  getLayout: () => ({
    width: RESISTOR_WIDTH,
    height: RESISTOR_HEIGHT,
    pins: PIN_CONFIG,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const input = context.input.get("IO");

    // If input is null/undefined (not driven), pull HIGH
    // Otherwise pass through the driven value
    const output = input === null || input === undefined ? true : input;

    return [
      {
        ticks: 0,
        output: { IO: output },
      },
    ];
  },

  Component: PullUpResistorComponent,

  testCases: {
    truthTable: [
      { description: "Floating input (null) pulls HIGH", inputs: { IO: null }, expectedOutputs: { IO: true } },
      { description: "Undefined input pulls HIGH", inputs: { IO: undefined }, expectedOutputs: { IO: true } },
      { description: "Driven LOW passes through", inputs: { IO: false }, expectedOutputs: { IO: false } },
      { description: "Driven HIGH passes through", inputs: { IO: true }, expectedOutputs: { IO: true } },
    ],
  },

  showcaseSchematic: {
    title: "Pull-up Resistor Demo",
    description: "Pulls a floating line HIGH. With open switch, pull-up drives LED HIGH. Close switch to ground the line (LED off).",
    width: 400,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "PULL_UP_RESISTOR", x: 130, y: 50 },
        { id: "D1", type: "LED", x: 200, y: 80 },
        { id: "D2", type: "SPST_SWITCH", x: 115, y: 135 },
        { id: "D3", type: "GND", x: 95, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "IO" }, to: { deviceId: "D1", pinName: "IN" } },
        { from: { deviceId: "D0", pinName: "IO" }, to: { deviceId: "D2", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "A" }, to: { deviceId: "D3", pinName: "OUT" } },
      ],
    },
  },
};
