"use client";

/**
 * 74LS133 - 13-Input NAND Gate
 * 16-pin DIP package
 *
 * Pinout:
 * 1: A     16: VCC (not simulated)
 * 2: B     15: N
 * 3: C     14: M
 * 4: D     13: L
 * 5: E     12: K
 * 6: F     11: J
 * 7: G     10: I
 * 8: GND    9: H
 *
 * Y output on pin 9 (directly adjacent to GND)
 * Actually pin 9 is Y output, pin 8 is GND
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
  pinCount: 16,
  left: [
    { name: "A", slot: -3.5 },
    { name: "B", slot: -2.5 },
    { name: "C", slot: -1.5 },
    { name: "D", slot: -0.5 },
    { name: "E", slot: 0.5 },
    { name: "F", slot: 1.5 },
    { name: "G", slot: 2.5 },
  ],
  right: [
    { name: "N", slot: -3.5 },
    { name: "M", slot: -2.5 },
    { name: "L", slot: -1.5 },
    { name: "K", slot: -0.5 },
    { name: "J", slot: 0.5 },
    { name: "I", slot: 1.5 },
    { name: "Y", slot: 2.5, kind: "output" },
  ],
};

function Component74LS133({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS133" sublabel="13-in NAND" />
  );
}

export const IC_74LS133_DEFINITION: DeviceDefinition = {
  displayName: "74LS133",
  description: "13-Input NAND Gate (16-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const inputs = ["A", "B", "C", "D", "E", "F", "G", "I", "J", "K", "L", "M", "N"];
    const allHigh = inputs.every(pin => getSingleInput(context.input, pin) === true);

    // NAND: output low only when all inputs high
    const y = !allHigh;

    return [{
      ticks: 0,
      output: { Y: y },
    }];
  },

  Component: Component74LS133,

  testCases: {
    truthTable: [
      { description: "All inputs high → Y=L (NAND)", inputs: { A: true, B: true, C: true, D: true, E: true, F: true, G: true, I: true, J: true, K: true, L: true, M: true, N: true }, expectedOutputs: { Y: false } },
      { description: "One input low (A=L) → Y=H", inputs: { A: false, B: true, C: true, D: true, E: true, F: true, G: true, I: true, J: true, K: true, L: true, M: true, N: true }, expectedOutputs: { Y: true } },
      { description: "All inputs low → Y=H", inputs: { A: false, B: false, C: false, D: false, E: false, F: false, G: false, I: false, J: false, K: false, L: false, M: false, N: false }, expectedOutputs: { Y: true } },
      { description: "Only M low → Y=H", inputs: { A: true, B: true, C: true, D: true, E: true, F: true, G: true, I: true, J: true, K: true, L: true, M: false, N: true }, expectedOutputs: { Y: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS133 Demo",
    description: "13-input NAND gate. Output is low only when all inputs are high.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "VCC", x: 50, y: 120 },
        { id: "D1", type: "74LS133", x: 180, y: 180 },
        { id: "D2", type: "LED", x: 320, y: 240 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "B" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "C" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "D" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "E" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "F" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "G" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "I" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "K" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "L" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "M" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D1", pinName: "N" } },
        { from: { deviceId: "D1", pinName: "Y" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
