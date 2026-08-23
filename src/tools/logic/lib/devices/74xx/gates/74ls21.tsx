"use client";

/**
 * 74LS21 - Dual 4-Input AND Gates
 * 14-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1A     14: VCC (not simulated)
 * 2: 1B     13: 2D
 * 3: NC     12: 2C
 * 4: 1C     11: NC
 * 5: 1D     10: 2B
 * 6: 1Y      9: 2A
 * 7: GND     8: 2Y
 *
 * Each gate: Y = A AND B AND C AND D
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
    { name: "1C", slot: -1 },
    { name: "1D", slot: 0 },
    { name: "1Y", slot: 1, kind: "output" },
  ],
  right: [
    { name: "2D", slot: -3 },
    { name: "2C", slot: -2 },
    { name: "2B", slot: -1 },
    { name: "2A", slot: 0 },
    { name: "2Y", slot: 1, kind: "output" },
  ],
};

function Component74LS21({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS21" sublabel="Dual 4-AND" />
  );
}

export const IC_74LS21_DEFINITION: DeviceDefinition = {
  displayName: "74LS21",
  description: "Dual 4-Input AND Gates (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const output: Record<string, LogicValue> = {};

    // Gate 1
    const a1 = getSingleInput(context.input, "1A");
    const b1 = getSingleInput(context.input, "1B");
    const c1 = getSingleInput(context.input, "1C");
    const d1 = getSingleInput(context.input, "1D");
    output["1Y"] = a1 === true && b1 === true && c1 === true && d1 === true;

    // Gate 2
    const a2 = getSingleInput(context.input, "2A");
    const b2 = getSingleInput(context.input, "2B");
    const c2 = getSingleInput(context.input, "2C");
    const d2 = getSingleInput(context.input, "2D");
    output["2Y"] = a2 === true && b2 === true && c2 === true && d2 === true;

    return [{ ticks: 0, output }];
  },

  Component: Component74LS21,

  testCases: {
    truthTable: [
      { description: "4-input AND: all 0 -> 0", inputs: { "1A": false, "1B": false, "1C": false, "1D": false }, expectedOutputs: { "1Y": false } },
      { description: "4-input AND: one 0 -> 0", inputs: { "1A": true, "1B": true, "1C": true, "1D": false }, expectedOutputs: { "1Y": false } },
      { description: "4-input AND: all 1 -> 1", inputs: { "1A": true, "1B": true, "1C": true, "1D": true }, expectedOutputs: { "1Y": true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS21 Demo",
    description: "Dual 4-input AND gates. Y = A AND B AND C AND D.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 4 } },
        { id: "D1", type: "74LS21", x: 180, y: 140 },
        { id: "D2", type: "LED", x: 80, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "1C" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D1", pinName: "1D" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
