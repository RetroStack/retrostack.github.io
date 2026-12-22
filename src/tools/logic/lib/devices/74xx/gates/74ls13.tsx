"use client";

/**
 * 74LS13 - Dual 4-Input NAND Schmitt Trigger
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
 * Schmitt trigger inputs with hysteresis (simulated as regular NAND)
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "1A", slot: -3 },
    { name: "1B", slot: -2 },
    { name: "1C", slot: -0.5 },
    { name: "1D", slot: 0.5 },
    { name: "1Y", slot: 2, kind: "output" },
  ],
  right: [
    { name: "2D", slot: -3 },
    { name: "2C", slot: -2 },
    { name: "2B", slot: -0.5 },
    { name: "2A", slot: 0.5 },
    { name: "2Y", slot: 2, kind: "output" },
  ],
};

export const IC_74LS13_DEFINITION = defineDipDevice({
  displayName: "74LS13",
  description: "Dual 4-Input NAND Schmitt Trigger (14-pin DIP)",
  category: "74xx-gates",
  table: PIN_TABLE,
  passInvalidOn: { except: [] },
  sublabel: "Dual 4-NAND ST",

  compute: (context: DeviceContext): ComputeResults => {
    const a1 = getSingleInput(context.input, "1A");
    const b1 = getSingleInput(context.input, "1B");
    const c1 = getSingleInput(context.input, "1C");
    const d1 = getSingleInput(context.input, "1D");
    const a2 = getSingleInput(context.input, "2A");
    const b2 = getSingleInput(context.input, "2B");
    const c2 = getSingleInput(context.input, "2C");
    const d2 = getSingleInput(context.input, "2D");

    // NAND: output low only when all inputs high
    const y1 = !(a1 === true && b1 === true && c1 === true && d1 === true);
    const y2 = !(a2 === true && b2 === true && c2 === true && d2 === true);

    return [{
      ticks: 0,
      output: { "1Y": y1, "2Y": y2 },
    }];
  },

  testCases: {
    truthTable: [
      { description: "4-input NAND: 0,0,0,0 -> 1", inputs: { "1A": false, "1B": false, "1C": false, "1D": false }, expectedOutputs: { "1Y": true } },
      { description: "4-input NAND: 1,1,1,0 -> 1", inputs: { "1A": true, "1B": true, "1C": true, "1D": false }, expectedOutputs: { "1Y": true } },
      { description: "4-input NAND: 1,1,1,1 -> 0", inputs: { "1A": true, "1B": true, "1C": true, "1D": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS13 Demo",
    description: "Dual 4-input NAND gates with Schmitt trigger inputs.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 4 } },
        { id: "D1", type: "74LS13", x: 180, y: 140 },
        { id: "D2", type: "LED", x: 90, y: 200 },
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
});
