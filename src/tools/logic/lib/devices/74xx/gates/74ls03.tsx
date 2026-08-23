"use client";

/**
 * 74LS03 - Quad 2-Input NAND Gates (Open Collector)
 * 14-pin DIP package
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 1B    13: 4B
 * 3: 1Y    12: 4A
 * 4: 2A    11: 4Y
 * 5: 2B    10: 3B
 * 6: 2Y     9: 3A
 * 7: GND    8: 3Y
 *
 * Open collector outputs - can only pull low or float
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

function Component74LS03({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS03" sublabel="Quad NAND OC" />
  );
}

export const IC_74LS03_DEFINITION: DeviceDefinition = {
  displayName: "74LS03",
  description: "Quad 2-Input NAND Gates Open Collector (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const a1 = getSingleInput(context.input, "1A");
    const b1 = getSingleInput(context.input, "1B");
    const a2 = getSingleInput(context.input, "2A");
    const b2 = getSingleInput(context.input, "2B");
    const a3 = getSingleInput(context.input, "3A");
    const b3 = getSingleInput(context.input, "3B");
    const a4 = getSingleInput(context.input, "4A");
    const b4 = getSingleInput(context.input, "4B");

    // Open collector: false when NAND=0 (AND=1), null when NAND=1 (AND=0)
    const y1 = (a1 === true && b1 === true) ? false : null;
    const y2 = (a2 === true && b2 === true) ? false : null;
    const y3 = (a3 === true && b3 === true) ? false : null;
    const y4 = (a4 === true && b4 === true) ? false : null;

    return [{
      ticks: 0,
      output: { "1Y": y1, "2Y": y2, "3Y": y3, "4Y": y4 },
    }];
  },

  Component: Component74LS03,

  testCases: {
    truthTable: [
      { description: "A=0, B=0: NAND=1, OC floats", inputs: { "1A": false, "1B": false }, expectedOutputs: { "1Y": null } },
      { description: "A=0, B=1: NAND=1, OC floats", inputs: { "1A": false, "1B": true }, expectedOutputs: { "1Y": null } },
      { description: "A=1, B=0: NAND=1, OC floats", inputs: { "1A": true, "1B": false }, expectedOutputs: { "1Y": null } },
      { description: "A=1, B=1: NAND=0, OC pulls low", inputs: { "1A": true, "1B": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS03 Demo",
    description: "Quad 2-input NAND gates with open collector outputs.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 2 } },
        { id: "D1", type: "74LS03", x: 180, y: 140 },
        { id: "D2", type: "LED", x: 90, y: 100 },
        { id: "D3", type: "PULL_UP_RESISTOR", x: 90, y: 60 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1B" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D3", pinName: "OUT" } },
      ],
    },
  },
};
