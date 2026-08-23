"use client";

/**
 * 74LS09 - Quad 2-Input AND Gates with Open Collector Outputs
 * 14-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1A     14: VCC (not simulated)
 * 2: 1B     13: 4B
 * 3: 1Y     12: 4A
 * 4: 2A     11: 4Y
 * 5: 2B     10: 3B
 * 6: 2Y      9: 3A
 * 7: GND     8: 3Y
 *
 * Each gate: Y = A AND B (open collector)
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
    { name: "1B", slot: -2 },
    { name: "1Y", slot: -1, kind: "output", openCollector: true },
    { name: "2A", slot: 0 },
    { name: "2B", slot: 1 },
    { name: "2Y", slot: 2, kind: "output", openCollector: true },
  ],
  right: [
    { name: "4B", slot: -3 },
    { name: "4A", slot: -2 },
    { name: "4Y", slot: -1, kind: "output", openCollector: true },
    { name: "3B", slot: 0 },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output", openCollector: true },
  ],
};

function Component74LS09({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS09" sublabel="Quad AND OC" />
  );
}

export const IC_74LS09_DEFINITION: DeviceDefinition = {
  displayName: "74LS09",
  description: "Quad 2-Input AND Gates with Open Collector (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const output: Record<string, LogicValue> = {};

    for (let i = 1; i <= 4; i++) {
      const a = getSingleInput(context.input, `${i}A`);
      const b = getSingleInput(context.input, `${i}B`);
      // AND with open collector: can only pull low or be high-Z
      const andResult = a === true && b === true;
      output[`${i}Y`] = andResult ? null : false;
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS09,

  testCases: {
    truthTable: [
      { description: "A=0, B=0: AND=0, OC pulls low", inputs: { "1A": false, "1B": false }, expectedOutputs: { "1Y": false } },
      { description: "A=0, B=1: AND=0, OC pulls low", inputs: { "1A": false, "1B": true }, expectedOutputs: { "1Y": false } },
      { description: "A=1, B=0: AND=0, OC pulls low", inputs: { "1A": true, "1B": false }, expectedOutputs: { "1Y": false } },
      { description: "A=1, B=1: AND=1, OC floats", inputs: { "1A": true, "1B": true }, expectedOutputs: { "1Y": null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS09 Demo",
    description: "Quad AND gates with open collector outputs.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 2 } },
        { id: "D1", type: "74LS09", x: 180, y: 130 },
        { id: "D2", type: "PULL_UP_RESISTOR", x: 80, y: 100 },
        { id: "D3", type: "LED", x: 80, y: 140 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1B" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
