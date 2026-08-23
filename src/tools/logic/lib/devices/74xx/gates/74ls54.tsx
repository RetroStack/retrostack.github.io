"use client";

/**
 * 74LS54 - 4-Wide AND-OR-INVERT Gate
 * 14-pin DIP package
 *
 * Pinout:
 * 1: A     14: VCC (not simulated)
 * 2: B     13: NC
 * 3: C     12: H
 * 4: D     11: G
 * 5: E     10: NC
 * 6: Y      9: F
 * 7: GND    8: NC
 *
 * Y = NOT((A·B) + (C·D) + (E·F) + (G·H))
 * 4-wide 2-input AND-OR-INVERT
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
    { name: "Y", slot: 2, kind: "output" },
  ],
  right: [
    { name: "H", slot: -2 },
    { name: "G", slot: -1 },
    { name: "F", slot: 1 },
  ],
};

function Component74LS54({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS54" sublabel="4-Wide AOI" />
  );
}

export const IC_74LS54_DEFINITION: DeviceDefinition = {
  displayName: "74LS54",
  description: "4-Wide AND-OR-INVERT Gate (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Y = NOT((A·B) + (C·D) + (E·F) + (G·H))
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const c = getSingleInput(context.input, "C");
    const d = getSingleInput(context.input, "D");
    const e = getSingleInput(context.input, "E");
    const f = getSingleInput(context.input, "F");
    const g = getSingleInput(context.input, "G");
    const h = getSingleInput(context.input, "H");

    // AND terms
    const and1 = a === true && b === true;
    const and2 = c === true && d === true;
    const and3 = e === true && f === true;
    const and4 = g === true && h === true;

    // OR of AND terms, then invert
    if (and1 || and2 || and3 || and4) {
      return [{
        ticks: 0,
        output: { "Y": false },
      }];
    }

    // Check for undefined in AND terms (only if not definitively false)
    const and1Undefined = (a === undefined || b === undefined) && !(a === false || b === false);
    const and2Undefined = (c === undefined || d === undefined) && !(c === false || d === false);
    const and3Undefined = (e === undefined || f === undefined) && !(e === false || f === false);
    const and4Undefined = (g === undefined || h === undefined) && !(g === false || h === false);

    if (and1Undefined || and2Undefined || and3Undefined || and4Undefined) {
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

  Component: Component74LS54,

  testCases: {
    truthTable: [
      // Y = NOT((A·B) + (C·D) + (E·F) + (G·H))
      { description: "All inputs low → Y=H", inputs: { A: false, B: false, C: false, D: false, E: false, F: false, G: false, H: false }, expectedOutputs: { Y: true } },
      { description: "A·B true → Y=L", inputs: { A: true, B: true, C: false, D: false, E: false, F: false, G: false, H: false }, expectedOutputs: { Y: false } },
      { description: "E·F true → Y=L", inputs: { A: false, B: false, C: false, D: false, E: true, F: true, G: false, H: false }, expectedOutputs: { Y: false } },
      { description: "G·H true → Y=L", inputs: { A: false, B: false, C: false, D: false, E: false, F: false, G: true, H: true }, expectedOutputs: { Y: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS54 Demo",
    description: "4-wide AOI: Y = NOT((A·B) + (C·D) + (E·F) + (G·H))",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 150, config: { switchCount: 8 } },
        { id: "D1", type: "74LS54", x: 200, y: 140 },
        { id: "D2", type: "LED", x: 100, y: 180 },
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
