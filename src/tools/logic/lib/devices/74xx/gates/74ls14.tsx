"use client";

/**
 * 74LS14 - Hex Schmitt-Trigger Inverters
 * 14-pin DIP package (real IC pinout)
 * Six inverters with Schmitt-trigger hysteresis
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
 * Each gate inverts its input with hysteresis
 * In simulation, behaves like regular inverters
 * (hysteresis is for analog noise immunity, not modeled)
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
    { name: "1Y", slot: -2, kind: "output" },
    { name: "2A", slot: -1 },
    { name: "2Y", slot: 0, kind: "output" },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output" },
  ],
  right: [
    { name: "6A", slot: -3 },
    { name: "6Y", slot: -2, kind: "output" },
    { name: "5A", slot: -1 },
    { name: "5Y", slot: 0, kind: "output" },
    { name: "4A", slot: 1 },
    { name: "4Y", slot: 2, kind: "output" },
  ],
};

function Component74LS14({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS14" sublabel="Hex Schmitt" />
  );
}

export const IC_74LS14_DEFINITION: DeviceDefinition = {
  displayName: "74LS14",
  description: "Hex Schmitt-Trigger Inverters (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const output: Record<string, LogicValue> = {};

    // Each gate is simply an inverter
    for (let i = 1; i <= 6; i++) {
      const a = getSingleInput(context.input, `${i}A`);
      // Invert: true becomes false, false becomes true, undefined stays undefined
      if (a === undefined || a === null) {
        output[`${i}Y`] = undefined;
      } else {
        output[`${i}Y`] = !a;
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS14,

  testCases: {
    truthTable: [
      { description: "Schmitt NOT: 0 -> 1", inputs: { "1A": false }, expectedOutputs: { "1Y": true } },
      { description: "Schmitt NOT: 1 -> 0", inputs: { "1A": true }, expectedOutputs: { "1Y": false } },
      { description: "All gates invert", inputs: { "1A": true, "2A": false, "3A": true }, expectedOutputs: { "1Y": false, "2Y": true, "3Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS14 Demo",
    description: "Hex Schmitt-trigger inverters. Six independent inverting gates.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 90, config: { switchCount: 3 } },
        { id: "D1", type: "74LS14", x: 180, y: 150 },
        { id: "D2", type: "LED", x: 80, y: 100 },
        { id: "D3", type: "LED", x: 80, y: 150 },
        { id: "D4", type: "LED", x: 80, y: 200 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "2A" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "3A" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "2Y" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "3Y" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
