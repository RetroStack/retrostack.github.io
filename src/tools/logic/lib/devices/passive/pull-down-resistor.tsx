"use client";

/**
 * Pull-down Resistor device definition
 * If input is null/undefined, outputs LOW; else passes through
 */

import type { DeviceContext, PinConfiguration, ComputeResults } from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/device-definition";
import { ResistorBase, RESISTOR_WIDTH, RESISTOR_HEIGHT } from "@/tools/logic/lib/devices/shared/ResistorBase";

const PIN_CONFIG: PinConfiguration = {
  IO: { x: RESISTOR_WIDTH / 2, y: 0, direction: "bidirectional" },
};

function PullDownResistorComponent({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <ResistorBase
      x={x}
      y={y}
      mode={mode}
      outputValue={context.output.get("IO")}
      type="pull-down"
    />
  );
}

export const PULL_DOWN_RESISTOR_DEFINITION: DeviceDefinition = {
  displayName: "Pull-down",
  description: "Pulls line LOW when floating",
  category: "passive",
  role: { kind: "weak-driver" },

  getLayout: () => ({
    width: RESISTOR_WIDTH,
    height: RESISTOR_HEIGHT,
    pins: PIN_CONFIG,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    const input = context.input.get("IO");

    // If input is null/undefined (not driven), pull LOW
    // Otherwise pass through the driven value
    const output = input === null || input === undefined ? false : input;

    return [
      {
        ticks: 0,
        output: { IO: output },
      },
    ];
  },

  Component: PullDownResistorComponent,

  testCases: {
    truthTable: [
      { description: "Floating input (null) pulls LOW", inputs: { IO: null }, expectedOutputs: { IO: false } },
      { description: "Undefined input pulls LOW", inputs: { IO: undefined }, expectedOutputs: { IO: false } },
      { description: "Driven LOW passes through", inputs: { IO: false }, expectedOutputs: { IO: false } },
      { description: "Driven HIGH passes through", inputs: { IO: true }, expectedOutputs: { IO: true } },
    ],
  },

  showcaseSchematic: {
    title: "Pull-down Resistor Demo",
    description: "Pulls a floating line LOW. With open switch, pull-down keeps LED off. Close switch to VCC to turn on LED.",
    width: 400,
    height: 250,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 95, y: 40 },
        { id: "D1", type: "SPST_SWITCH", x: 115, y: 85 },
        { id: "D2", type: "LED", x: 200, y: 100 },
        { id: "D3", type: "PULL_DOWN_RESISTOR", x: 130, y: 145 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D3", pinName: "IO" } },
      ],
    },
  },
};
