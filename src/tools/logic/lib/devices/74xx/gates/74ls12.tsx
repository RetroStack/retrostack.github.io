"use client";

/**
 * 74LS12 - Triple 3-Input NAND Gates with Open Collector Outputs
 * 14-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1A     14: VCC (not simulated)
 * 2: 1B     13: 1C
 * 3: NC     12: 1Y
 * 4: 2A     11: 3C
 * 5: 2B     10: 3B
 * 6: 2Y      9: 3A
 * 7: GND     8: 3Y
 *
 * Note: Pin 3 is NC, 2C is on pin 2 sharing with 1B
 * Simplified: Each gate has inputs A, B, C and output Y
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
    { name: "2A", slot: -1 },
    { name: "2B", slot: 0 },
    { name: "2C", slot: 1 },
    { name: "2Y", slot: 2, kind: "output", openCollector: true },
  ],
  right: [
    { name: "1C", slot: -3 },
    { name: "1Y", slot: -2, kind: "output", openCollector: true },
    { name: "3C", slot: -1 },
    { name: "3B", slot: 0 },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output", openCollector: true },
  ],
};

function Component74LS12({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS12" sublabel="3x3 NAND OC" />
  );
}

export const IC_74LS12_DEFINITION: DeviceDefinition = {
  displayName: "74LS12",
  description: "Triple 3-Input NAND Gates with Open Collector (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const output: Record<string, LogicValue> = {};

    for (let i = 1; i <= 3; i++) {
      const a = getSingleInput(context.input, `${i}A`);
      const b = getSingleInput(context.input, `${i}B`);
      const c = getSingleInput(context.input, `${i}C`);
      // 3-input NAND with open collector
      const nandResult = !(a === true && b === true && c === true);
      output[`${i}Y`] = nandResult ? null : false;
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS12,

  testCases: {
    truthTable: [
      { description: "A=0, B=0, C=0: NAND=1, OC floats", inputs: { "1A": false, "1B": false, "1C": false }, expectedOutputs: { "1Y": null } },
      { description: "A=1, B=1, C=0: NAND=1, OC floats", inputs: { "1A": true, "1B": true, "1C": false }, expectedOutputs: { "1Y": null } },
      { description: "A=1, B=0, C=1: NAND=1, OC floats", inputs: { "1A": true, "1B": false, "1C": true }, expectedOutputs: { "1Y": null } },
      { description: "A=1, B=1, C=1: NAND=0, OC pulls low", inputs: { "1A": true, "1B": true, "1C": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS12 Demo",
    description: "Triple 3-input NAND gates with open collector outputs.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 80, config: { switchCount: 3 } },
        { id: "D1", type: "74LS12", x: 180, y: 130 },
        { id: "D2", type: "PULL_UP_RESISTOR", x: 300, y: 100 },
        { id: "D3", type: "LED", x: 300, y: 140 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "1C" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
