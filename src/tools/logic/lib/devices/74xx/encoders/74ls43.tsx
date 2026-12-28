"use client";

/**
 * 74LS43 - Excess-3 to Decimal Decoder
 * 16-pin DIP package
 *
 * As drawn here, down the left and down the right:
 *   left:  Y0, Y1, Y2, Y3, Y4, Y5, Y6
 *   right: BI, Y9, Y8, Y7, D, C, B, A
 *
 * Excess-3 input (A,B,C,D) decodes to decimal 0-9
 * Active-low outputs
 * BI = blanking input (active-low): all ten outputs HIGH
 *
 * Where it differs from the chip. The chip, by the 5443's sheet in the
 * datasheet corpus, has Y0 to Y6 on pins 1 to 7, Y7 to Y9 on 9 to 11 and D,
 * C, B, A on 12 to 15, and no blanking input. BI is this device's own, drawn
 * where the chip has VCC.
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "Y0", slot: -3.5, kind: "output" },
    { name: "Y1", slot: -2.5, kind: "output" },
    { name: "Y2", slot: -1.5, kind: "output" },
    { name: "Y3", slot: -0.5, kind: "output" },
    { name: "Y4", slot: 0.5, kind: "output" },
    { name: "Y5", slot: 1.5, kind: "output" },
    { name: "Y6", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "BI", slot: -3.5 },
    { name: "Y9", slot: -2.5, kind: "output" },
    { name: "Y8", slot: -1.5, kind: "output" },
    { name: "Y7", slot: -0.5, kind: "output" },
    { name: "D", slot: 0.5 },
    { name: "C", slot: 1.5 },
    { name: "B", slot: 2.5 },
    { name: "A", slot: 3.5 },
  ],
};

export const IC_74LS43_DEFINITION = defineDipDevice({
  displayName: "74LS43",
  description: "Excess-3 to Decimal Decoder (16-pin DIP)",
  category: "74xx-encoders",
  table: PIN_TABLE,
  passInvalidOn: { except: ["BI"] },
  sublabel: "XS3-Dec",

  compute: (context: DeviceContext): ComputeResults => {
    const bi = getSingleInput(context.input, "BI");

    // Blanking input (active-low) - all outputs high (inactive)
    if (bi === false) {
      return [{
        ticks: 0,
        output: { Y0: true, Y1: true, Y2: true, Y3: true, Y4: true, Y5: true, Y6: true, Y7: true, Y8: true, Y9: true },
      }];
    }

    // Excess-3 decode: input value - 3 = decimal output
    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const d = getSingleInput(context.input, "D") === true ? 8 : 0;
    const xs3Value = d + c + b + a;
    const decValue = xs3Value - 3;

    const output: Record<string, LogicValue> = {};
    for (let i = 0; i <= 9; i++) {
      // Active-low: selected output is low, others are high
      // Invalid codes (0-2, 13-15) result in all outputs high
      output[`Y${i}`] = (decValue >= 0 && decValue <= 9 && decValue === i) ? false : true;
    }

    return [{
      ticks: 0,
      output,
    }];
  },

  testCases: {
    truthTable: [
      // Excess-3 decode: input - 3 = decimal output
      { description: "XS3=0011 (3) → Y0 low (dec 0)", inputs: { BI: true, A: true, B: true, C: false, D: false }, expectedOutputs: { Y0: false, Y1: true, Y9: true } },
      { description: "XS3=0100 (4) → Y1 low (dec 1)", inputs: { BI: true, A: false, B: false, C: true, D: false }, expectedOutputs: { Y0: true, Y1: false, Y2: true } },
      { description: "XS3=1100 (12) → Y9 low (dec 9)", inputs: { BI: true, A: false, B: false, C: true, D: true }, expectedOutputs: { Y8: true, Y9: false } },
      { description: "BI=L blanks all outputs", inputs: { BI: false, A: true, B: true, C: false, D: false }, expectedOutputs: { Y0: true, Y1: true, Y9: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS43 Demo",
    description: "Excess-3 to decimal decoder. Input 0011 (3) = decimal 0.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 320, y: 100 },
        { id: "D1", type: "DIP_SWITCH", x: 320, y: 200, config: { switchCount: 4 } },
        { id: "D2", type: "74LS43", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 100, y: 120 },
        { id: "D4", type: "LED", x: 100, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "BI" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "B" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "C" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "D" } },
        { from: { deviceId: "D2", pinName: "Y0" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "Y1" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
