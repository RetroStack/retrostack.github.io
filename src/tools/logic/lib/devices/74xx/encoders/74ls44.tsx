"use client";

/**
 * 74LS44 - Excess-3-Gray to Decimal Decoder
 * 16-pin DIP package
 *
 * Pinout similar to 74LS43 but decodes Excess-3 Gray code
 *
 * Excess-3 Gray code mapping:
 * Gray -> Decimal
 * 0010 -> 0
 * 0110 -> 1
 * 0111 -> 2
 * 0101 -> 3
 * 0100 -> 4
 * 1100 -> 5
 * 1101 -> 6
 * 1111 -> 7
 * 1110 -> 8
 * 1010 -> 9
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

const GRAY_TO_DECIMAL: Record<number, number> = {
  0b0010: 0,
  0b0110: 1,
  0b0111: 2,
  0b0101: 3,
  0b0100: 4,
  0b1100: 5,
  0b1101: 6,
  0b1111: 7,
  0b1110: 8,
  0b1010: 9,
};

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

function Component74LS44({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS44" sublabel="XS3Gray-Dec" />
  );
}

export const IC_74LS44_DEFINITION: DeviceDefinition = {
  displayName: "74LS44",
  description: "Excess-3-Gray to Decimal Decoder (16-pin DIP)",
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

    // Read gray code input
    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const d = getSingleInput(context.input, "D") === true ? 8 : 0;
    const grayValue = d + c + b + a;

    const decValue = GRAY_TO_DECIMAL[grayValue];

    const output: Record<string, LogicValue> = {};
    for (let i = 0; i <= 9; i++) {
      // Active-low: selected output is low, others are high
      // Invalid codes result in all outputs high
      output[`Y${i}`] = (decValue !== undefined && decValue === i) ? false : true;
    }

    return [{
      ticks: 0,
      output,
    }];
  },

  Component: Component74LS44,

  testCases: {
    truthTable: [
      // Excess-3 Gray code decode
      { description: "Gray=0010 → Y0 low (dec 0)", inputs: { BI: true, A: false, B: true, C: false, D: false }, expectedOutputs: { Y0: false, Y1: true, Y9: true } },
      { description: "Gray=0110 → Y1 low (dec 1)", inputs: { BI: true, A: false, B: true, C: true, D: false }, expectedOutputs: { Y0: true, Y1: false, Y2: true } },
      { description: "Gray=1010 → Y9 low (dec 9)", inputs: { BI: true, A: false, B: true, C: false, D: true }, expectedOutputs: { Y8: true, Y9: false } },
      { description: "BI=L blanks all outputs", inputs: { BI: false, A: false, B: true, C: false, D: false }, expectedOutputs: { Y0: true, Y1: true, Y9: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS44 Demo",
    description: "Excess-3 Gray to decimal decoder.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 320, y: 100 },
        { id: "D1", type: "DIP_SWITCH", x: 320, y: 200, config: { switchCount: 4 } },
        { id: "D2", type: "74LS44", x: 180, y: 180 },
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
