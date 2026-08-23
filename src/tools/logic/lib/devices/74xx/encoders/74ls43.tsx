"use client";

/**
 * 74LS43 - Excess-3 to Decimal Decoder
 * 16-pin DIP package
 *
 * Pinout:
 * 1: B      16: VCC (not simulated)
 * 2: C      15: f (invalid)
 * 3: LT     14: g (invalid)
 * 4: BI     13: A
 * 5: RBI    12: Y0
 * 6: D      11: Y1
 * 7: A      10: Y2
 * 8: GND     9: Y3
 *
 * Actually the real 74LS43 has different pinout. Let me use the standard:
 * 1: 0      16: VCC
 * 2: 1      15: BI
 * 3: 2      14: 9
 * 4: 3      13: 8
 * 5: 4      12: 7
 * 6: 5      11: 6
 * 7: 6      10: D
 * 8: GND     9: C/B/A inputs
 *
 * Excess-3 input (A,B,C,D) decodes to decimal 0-9
 * Active-low outputs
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

function Component74LS43({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS43" sublabel="XS3-Dec" />
  );
}

export const IC_74LS43_DEFINITION: DeviceDefinition = {
  displayName: "74LS43",
  description: "Excess-3 to Decimal Decoder (16-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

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

  Component: Component74LS43,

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
};
