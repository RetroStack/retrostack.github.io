"use client";

/**
 * 74LS05 - Hex Inverters with Open Collector Outputs
 * 14-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1A     14: VCC (not simulated)
 * 2: 1Y     13: 6A
 * 3: 2A     12: 6Y
 * 4: 2Y     11: 5A
 * 5: 3A     10: 5Y
 * 6: 3Y      9: 4A
 * 7: GND     8: 4Y
 *
 * Each gate: Y = NOT(A) (open collector)
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "1A", slot: -3 },
    { name: "1Y", slot: -2, kind: "output", openCollector: true },
    { name: "2A", slot: -1 },
    { name: "2Y", slot: 0, kind: "output", openCollector: true },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output", openCollector: true },
  ],
  right: [
    { name: "6A", slot: -3 },
    { name: "6Y", slot: -2, kind: "output", openCollector: true },
    { name: "5A", slot: -1 },
    { name: "5Y", slot: 0, kind: "output", openCollector: true },
    { name: "4A", slot: 1 },
    { name: "4Y", slot: 2, kind: "output", openCollector: true },
  ],
};

function Component74LS05({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS05" sublabel="Hex Inv OC" />
  );
}

export const IC_74LS05_DEFINITION: DeviceDefinition = {
  displayName: "74LS05",
  description: "Hex Inverters with Open Collector (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const output: Record<string, LogicValue> = {};

    for (let i = 1; i <= 6; i++) {
      const a = getSingleInput(context.input, `${i}A`);
      // Inverter with open collector: can only pull low or be high-Z
      const invResult = a !== true;
      output[`${i}Y`] = invResult ? null : false;
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS05,

  testCases: {
    truthTable: [
      { description: "A=0: INV=1, OC floats", inputs: { "1A": false }, expectedOutputs: { "1Y": null } },
      { description: "A=1: INV=0, OC pulls low", inputs: { "1A": true }, expectedOutputs: { "1Y": false } },
      { description: "Gate 3: A=0 floats", inputs: { "3A": false }, expectedOutputs: { "3Y": null } },
      { description: "Gate 3: A=1 pulls low", inputs: { "3A": true }, expectedOutputs: { "3Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS05 Demo",
    description: "Hex inverters with open collector outputs. Needs pull-ups.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 1 } },
        { id: "D1", type: "74LS05", x: 180, y: 130 },
        { id: "D2", type: "PULL_UP_RESISTOR", x: 80, y: 100 },
        { id: "D3", type: "LED", x: 80, y: 140 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
