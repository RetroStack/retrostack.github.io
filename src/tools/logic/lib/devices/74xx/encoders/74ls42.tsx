"use client";

/**
 * 74LS42 - BCD to Decimal Decoder (1-of-10)
 * 16-pin DIP package (real IC pinout)
 * Decodes 4-bit BCD to one of 10 outputs
 *
 * Pinout:
 * 1: 0      16: VCC (not simulated)
 * 2: 1      15: A
 * 3: 2      14: B
 * 4: 3      13: C
 * 5: 4      12: D
 * 6: 5      11: 9
 * 7: 6      10: 8
 * 8: GND     9: 7
 *
 * A, B, C, D = BCD inputs (A=LSB, D=MSB)
 * 0-9 = Decimal outputs (active-low)
 * For BCD 10-15, all outputs are high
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
    { name: "0", slot: -3.5, kind: "output" },
    { name: "1", slot: -2.5, kind: "output" },
    { name: "2", slot: -1.5, kind: "output" },
    { name: "3", slot: -0.5, kind: "output" },
    { name: "4", slot: 0.5, kind: "output" },
    { name: "5", slot: 1.5, kind: "output" },
    { name: "6", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "A", slot: -3.5 },
    { name: "B", slot: -2.5 },
    { name: "C", slot: -1.5 },
    { name: "D", slot: -0.5 },
    { name: "9", slot: 0.5, kind: "output" },
    { name: "8", slot: 1.5, kind: "output" },
    { name: "7", slot: 2.5, kind: "output" },
  ],
};

function Component74LS42({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS42" sublabel="BCD-Dec" />
  );
}

export const IC_74LS42_DEFINITION: DeviceDefinition = {
  displayName: "74LS42",
  description: "BCD to Decimal Decoder (16-pin DIP)",
  isBasic: false,
  category: "74xx-encoders",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const c = getSingleInput(context.input, "C");
    const d = getSingleInput(context.input, "D");

    const bcd = (d === true ? 8 : 0) | (c === true ? 4 : 0) | (b === true ? 2 : 0) | (a === true ? 1 : 0);

    const output: Record<string, LogicValue> = {};
    for (let i = 0; i <= 9; i++) {
      output[`${i}`] = bcd !== i; // Active-low: selected output is LOW
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS42,

  testCases: {
    truthTable: [
      { description: "BCD 0 selects output 0 (active-low)", inputs: { A: false, B: false, C: false, D: false }, expectedOutputs: { "0": false, "1": true, "2": true, "9": true } },
      { description: "BCD 5 selects output 5 (active-low)", inputs: { A: true, B: false, C: true, D: false }, expectedOutputs: { "5": false, "0": true, "4": true } },
      { description: "BCD 9 selects output 9 (active-low)", inputs: { A: true, B: false, C: false, D: true }, expectedOutputs: { "9": false, "0": true, "8": true } },
      { description: "Invalid BCD (10+): all outputs high", inputs: { A: false, B: true, C: false, D: true }, expectedOutputs: { "0": true, "1": true, "9": true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS42 Demo",
    description: "BCD to decimal decoder. Selected output goes LOW.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 320, y: 90, config: { switchCount: 4 } },
        { id: "D1", type: "74LS42", x: 180, y: 180 },
        { id: "D2", type: "LED", x: 80, y: 100 },
        { id: "D3", type: "LED", x: 80, y: 130 },
        { id: "D4", type: "LED", x: 80, y: 160 },
        { id: "D5", type: "LED", x: 80, y: 190 },
        { id: "D6", type: "LED", x: 80, y: 220 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "C" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D1", pinName: "D" } },
        { from: { deviceId: "D1", pinName: "0" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "1" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "2" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "3" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "4" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
