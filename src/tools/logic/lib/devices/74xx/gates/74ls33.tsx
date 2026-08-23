"use client";

/**
 * 74LS33 - Quad 2-Input NOR Gates with Open Collector Outputs
 * 14-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1Y     14: VCC (not simulated)
 * 2: 1A     13: 4Y
 * 3: 1B     12: 4B
 * 4: 2Y     11: 4A
 * 5: 2A     10: 3Y
 * 6: 2B      9: 3B
 * 7: GND     8: 3A
 *
 * Each gate: Y = NOT(A OR B) (open collector)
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
    { name: "1Y", slot: -3, kind: "output", openCollector: true },
    { name: "1A", slot: -2 },
    { name: "1B", slot: -1 },
    { name: "2Y", slot: 0, kind: "output", openCollector: true },
    { name: "2A", slot: 1 },
    { name: "2B", slot: 2 },
  ],
  right: [
    { name: "4Y", slot: -3, kind: "output", openCollector: true },
    { name: "4B", slot: -2 },
    { name: "4A", slot: -1 },
    { name: "3Y", slot: 0, kind: "output", openCollector: true },
    { name: "3B", slot: 1 },
    { name: "3A", slot: 2 },
  ],
};

function Component74LS33({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS33" sublabel="Quad NOR OC" />
  );
}

export const IC_74LS33_DEFINITION: DeviceDefinition = {
  displayName: "74LS33",
  description: "Quad 2-Input NOR Gates with Open Collector (14-pin DIP)",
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
      // NOR: output is true only when both inputs are false
      // Open collector: can only pull low (false) or be high-Z (null)
      const norResult = a !== true && b !== true;
      output[`${i}Y`] = norResult ? null : false;
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS33,

  testCases: {
    truthTable: [
      { description: "OC NOR: 0,0 -> floating (NOR=1)", inputs: { "1A": false, "1B": false }, expectedOutputs: { "1Y": null } },
      { description: "OC NOR: 1,0 -> low (NOR=0)", inputs: { "1A": true, "1B": false }, expectedOutputs: { "1Y": false } },
      { description: "OC NOR: 1,1 -> low (NOR=0)", inputs: { "1A": true, "1B": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS33 Demo",
    description: "Quad NOR gates with open collector outputs.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 2 } },
        { id: "D1", type: "74LS33", x: 180, y: 130 },
        { id: "D2", type: "PULL_UP_RESISTOR", x: 80, y: 80 },
        { id: "D3", type: "LED", x: 80, y: 120 },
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
