"use client";

/**
 * 74LS134 - 12-Input NAND Gate with Tri-State Output
 * 16-pin DIP package
 *
 * Pinout:
 * 1: A      16: VCC (not simulated)
 * 2: B      15: L
 * 3: C      14: M
 * 4: D      13: OE
 * 5: E      12: Y
 * 6: F      11: K
 * 7: G      10: J
 * 8: GND     9: H
 *
 * Y = NAND(A,B,C,D,E,F,G,H,J,K,L,M) when OE is low
 * Y = high-impedance when OE is high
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
    { name: "L", slot: -3.5 },
    { name: "M", slot: -2.5 },
    { name: "OE", slot: -1.5 },
    { name: "Y", slot: -0.5, kind: "output" },
    { name: "K", slot: 0.5 },
    { name: "J", slot: 1.5 },
    { name: "H", slot: 2.5 },
  ],
};

function Component74LS134({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS134" sublabel="12-NAND 3S" />
  );
}

export const IC_74LS134_DEFINITION: DeviceDefinition = {
  displayName: "74LS134",
  description: "12-Input NAND Gate with Tri-State (16-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const oe = getSingleInput(context.input, "OE");

    // Output enable is active-low
    if (oe !== false) {
      return [{
        ticks: 0,
        output: { Y: null },
      }];
    }

    const inputs = ["A", "B", "C", "D", "E", "F", "G", "H", "J", "K", "L", "M"];
    const allHigh = inputs.every(name => getSingleInput(context.input, name) === true);

    return [{
      ticks: 0,
      output: { Y: !allHigh },
    }];
  },

  Component: Component74LS134,

  testCases: {
    truthTable: [
      { description: "OE=H → Y=high-Z (disabled)", inputs: { OE: true, A: true, B: true, C: true, D: true, E: true, F: true, G: true, H: true, J: true, K: true, L: true, M: true }, expectedOutputs: { Y: null } },
      { description: "OE=L, all inputs high → Y=L (NAND)", inputs: { OE: false, A: true, B: true, C: true, D: true, E: true, F: true, G: true, H: true, J: true, K: true, L: true, M: true }, expectedOutputs: { Y: false } },
      { description: "OE=L, one input low (A=L) → Y=H", inputs: { OE: false, A: false, B: true, C: true, D: true, E: true, F: true, G: true, H: true, J: true, K: true, L: true, M: true }, expectedOutputs: { Y: true } },
      { description: "OE=L, all inputs low → Y=H", inputs: { OE: false, A: false, B: false, C: false, D: false, E: false, F: false, G: false, H: false, J: false, K: false, L: false, M: false }, expectedOutputs: { Y: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS134 Demo",
    description: "12-input NAND gate with tri-state output.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 320, y: 130 },
        { id: "D2", type: "74LS134", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 320, y: 170 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "C" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "D" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "E" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "F" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "G" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "H" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "K" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "L" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "M" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "OE" } },
        { from: { deviceId: "D2", pinName: "Y" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
