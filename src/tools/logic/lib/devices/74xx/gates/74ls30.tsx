"use client";

/**
 * 74LS30 - Single 8-input NAND gate
 * 14-pin DIP package (real IC pinout)
 * Contains 1 8-input NAND gate
 *
 * Pinout:
 * 1: A     14: VCC (not simulated)
 * 2: B     13: NC
 * 3: C     12: H
 * 4: D     11: G
 * 5: E     10: NC
 * 6: F      9: NC
 * 7: GND    8: Y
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
    { name: "A", slot: -3 },
    { name: "B", slot: -2 },
    { name: "C", slot: -1 },
    { name: "D", slot: 0 },
    { name: "E", slot: 1 },
    { name: "F", slot: 2 },
  ],
  right: [
    { name: "H", slot: -2 },
    { name: "G", slot: -1 },
    { name: "Y", slot: 2, kind: "output" },
  ],
};

function Component74LS30({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS30" />
  );
}

export const IC_74LS30_DEFINITION: DeviceDefinition = {
  displayName: "74LS30",
  description: "Single 8-input NAND gate (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const c = getSingleInput(context.input, "C");
    const d = getSingleInput(context.input, "D");
    const e = getSingleInput(context.input, "E");
    const f = getSingleInput(context.input, "F");
    const g = getSingleInput(context.input, "G");
    const h = getSingleInput(context.input, "H");

    // 8-input NAND: output is false only when all inputs are true
    let y: LogicValue;
    if (a === true && b === true && c === true && d === true &&
        e === true && f === true && g === true && h === true) {
      y = false;
    } else if (a === undefined || b === undefined || c === undefined || d === undefined ||
               e === undefined || f === undefined || g === undefined || h === undefined ||
               a === null || b === null || c === null || d === null ||
               e === null || f === null || g === null || h === null) {
      y = undefined;
    } else {
      y = true;
    }

    return [{
      ticks: 0,
      output: { Y: y },
    }];
  },

  Component: Component74LS30,

  testCases: {
    truthTable: [
      { description: "8-input NAND: all 0 -> 1", inputs: { A: false, B: false, C: false, D: false, E: false, F: false, G: false, H: false }, expectedOutputs: { Y: true } },
      { description: "8-input NAND: one 0 -> 1", inputs: { A: true, B: true, C: true, D: true, E: true, F: true, G: true, H: false }, expectedOutputs: { Y: true } },
      { description: "8-input NAND: all 1 -> 0", inputs: { A: true, B: true, C: true, D: true, E: true, F: true, G: true, H: true }, expectedOutputs: { Y: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS30 Demo",
    description: "8-input NAND IC. All inputs must be high for output to be low.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 120, config: { switchCount: 8 } },
        { id: "D1", type: "74LS30", x: 180, y: 150 },
        { id: "D2", type: "LED", x: 320, y: 190 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "C" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D1", pinName: "D" } },
        { from: { deviceId: "D0", pinName: "Q4" }, to: { deviceId: "D1", pinName: "E" } },
        { from: { deviceId: "D0", pinName: "Q5" }, to: { deviceId: "D1", pinName: "F" } },
        { from: { deviceId: "D0", pinName: "Q6" }, to: { deviceId: "D1", pinName: "G" } },
        { from: { deviceId: "D0", pinName: "Q7" }, to: { deviceId: "D1", pinName: "H" } },
        { from: { deviceId: "D1", pinName: "Y" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
