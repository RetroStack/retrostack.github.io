"use client";

/**
 * 74LS22 - Dual 4-Input NAND Gates (Open Collector)
 * 14-pin DIP package
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 1B    13: 2D
 * 3: NC    12: 2C
 * 4: 1C    11: NC
 * 5: 1D    10: 2B
 * 6: 1Y     9: 2A
 * 7: GND    8: 2Y
 *
 * Open collector outputs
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
    { name: "1C", slot: -0.5 },
    { name: "1D", slot: 0.5 },
    { name: "1Y", slot: 2, kind: "output", openCollector: true },
  ],
  right: [
    { name: "2D", slot: -3 },
    { name: "2C", slot: -2 },
    { name: "2B", slot: -0.5 },
    { name: "2A", slot: 0.5 },
    { name: "2Y", slot: 2, kind: "output", openCollector: true },
  ],
};

function Component74LS22({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS22" sublabel="Dual 4-NAND OC" />
  );
}

export const IC_74LS22_DEFINITION: DeviceDefinition = {
  displayName: "74LS22",
  description: "Dual 4-Input NAND Gates Open Collector (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const a1 = getSingleInput(context.input, "1A");
    const b1 = getSingleInput(context.input, "1B");
    const c1 = getSingleInput(context.input, "1C");
    const d1 = getSingleInput(context.input, "1D");
    const a2 = getSingleInput(context.input, "2A");
    const b2 = getSingleInput(context.input, "2B");
    const c2 = getSingleInput(context.input, "2C");
    const d2 = getSingleInput(context.input, "2D");

    // Open collector: false when all inputs high (AND=1), null otherwise
    const y1 = (a1 === true && b1 === true && c1 === true && d1 === true) ? false : null;
    const y2 = (a2 === true && b2 === true && c2 === true && d2 === true) ? false : null;

    return [{
      ticks: 0,
      output: { "1Y": y1, "2Y": y2 },
    }];
  },

  Component: Component74LS22,

  testCases: {
    truthTable: [
      { description: "OC 4-NAND: 0,0,0,0 -> floating", inputs: { "1A": false, "1B": false, "1C": false, "1D": false }, expectedOutputs: { "1Y": null } },
      { description: "OC 4-NAND: 1,1,1,0 -> floating", inputs: { "1A": true, "1B": true, "1C": true, "1D": false }, expectedOutputs: { "1Y": null } },
      { description: "OC 4-NAND: 1,1,1,1 -> low", inputs: { "1A": true, "1B": true, "1C": true, "1D": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS22 Demo",
    description: "Dual 4-input NAND gates with open collector outputs.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 4 } },
        { id: "D1", type: "74LS22", x: 180, y: 140 },
        { id: "D2", type: "LED", x: 90, y: 200 },
        { id: "D3", type: "PULL_UP_RESISTOR", x: 90, y: 160 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "1C" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D1", pinName: "1D" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D3", pinName: "OUT" } },
      ],
    },
  },
};
