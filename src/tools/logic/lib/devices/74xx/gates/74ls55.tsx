"use client";

/**
 * 74LS55 - 2-Wide 4-Input AND-OR-INVERT Gate
 * 14-pin DIP package
 *
 * Pinout:
 * 1: A     14: VCC (not simulated)
 * 2: B     13: H
 * 3: C     12: G
 * 4: D     11: F
 * 5: NC    10: E
 * 6: NC     9: NC
 * 7: GND    8: Y
 *
 * Y = NOT((A·B·C·D) + (E·F·G·H))
 * 2-wide 4-input AND-OR-INVERT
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
  ],
  right: [
    { name: "H", slot: -3 },
    { name: "G", slot: -2 },
    { name: "F", slot: -1 },
    { name: "E", slot: 0 },
    { name: "Y", slot: 2, kind: "output" },
  ],
};

function Component74LS55({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS55" sublabel="2x4 AOI" />
  );
}

export const IC_74LS55_DEFINITION: DeviceDefinition = {
  displayName: "74LS55",
  description: "2-Wide 4-Input AND-OR-INVERT Gate (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Y = NOT((A·B·C·D) + (E·F·G·H))
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const c = getSingleInput(context.input, "C");
    const d = getSingleInput(context.input, "D");
    const e = getSingleInput(context.input, "E");
    const f = getSingleInput(context.input, "F");
    const g = getSingleInput(context.input, "G");
    const h = getSingleInput(context.input, "H");

    // AND terms (4-input AND)
    const and1 = a === true && b === true && c === true && d === true;
    const and2 = e === true && f === true && g === true && h === true;

    // OR of AND terms, then invert
    if (and1 || and2) {
      return [{
        ticks: 0,
        output: { "Y": false },
      }];
    }

    // Check for undefined in AND terms
    const and1HasFalse = a === false || b === false || c === false || d === false;
    const and2HasFalse = e === false || f === false || g === false || h === false;
    const and1Undefined = !and1HasFalse && (a === undefined || b === undefined || c === undefined || d === undefined);
    const and2Undefined = !and2HasFalse && (e === undefined || f === undefined || g === undefined || h === undefined);

    if (and1Undefined || and2Undefined) {
      return [{
        ticks: 0,
        output: { "Y": undefined },
      }];
    }

    return [{
      ticks: 0,
      output: { "Y": true },
    }];
  },

  Component: Component74LS55,

  testCases: {
    truthTable: [
      // Y = NOT((A·B·C·D) + (E·F·G·H))
      { description: "All inputs low → Y=H", inputs: { A: false, B: false, C: false, D: false, E: false, F: false, G: false, H: false }, expectedOutputs: { Y: true } },
      { description: "A·B·C·D all true → Y=L", inputs: { A: true, B: true, C: true, D: true, E: false, F: false, G: false, H: false }, expectedOutputs: { Y: false } },
      { description: "E·F·G·H all true → Y=L", inputs: { A: false, B: false, C: false, D: false, E: true, F: true, G: true, H: true }, expectedOutputs: { Y: false } },
      { description: "Three of four true → Y=H", inputs: { A: true, B: true, C: true, D: false, E: false, F: false, G: false, H: false }, expectedOutputs: { Y: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS55 Demo",
    description: "2-wide 4-input AOI: Y = NOT((A·B·C·D) + (E·F·G·H))",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 150, config: { switchCount: 8 } },
        { id: "D1", type: "74LS55", x: 200, y: 140 },
        { id: "D2", type: "LED", x: 340, y: 180 },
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
