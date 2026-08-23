"use client";

/**
 * 74LS51 - Dual 2-Wide 2-Input AND-OR-INVERT Gate
 * 14-pin DIP package
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 2A    13: 1B
 * 3: 2B    12: 1Y = (1A·1B + 1C·1D)'
 * 4: 2C    11: 1D
 * 5: 2D    10: 1C
 * 6: 2Y     9: NC
 * 7: GND    8: NC
 *
 * Gate 1: Y1 = NOT((1A AND 1B) OR (1C AND 1D))
 * Gate 2: Y2 = NOT((2A AND 2B) OR (2C AND 2D))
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
    { name: "1A", slot: -3 },
    { name: "2A", slot: -2 },
    { name: "2B", slot: -1 },
    { name: "2C", slot: 0 },
    { name: "2D", slot: 1 },
    { name: "2Y", slot: 2, kind: "output" },
  ],
  right: [
    { name: "1B", slot: -3 },
    { name: "1Y", slot: -2, kind: "output" },
    { name: "1D", slot: -1 },
    { name: "1C", slot: 0 },
  ],
};

function Component74LS51({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS51" sublabel="Dual AOI" />
  );
}

export const IC_74LS51_DEFINITION: DeviceDefinition = {
  displayName: "74LS51",
  description: "Dual 2-Wide 2-Input AND-OR-INVERT (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Gate 1: Y = NOT((A AND B) OR (C AND D))
    const a1 = getSingleInput(context.input, "1A");
    const b1 = getSingleInput(context.input, "1B");
    const c1 = getSingleInput(context.input, "1C");
    const d1 = getSingleInput(context.input, "1D");

    // Gate 2
    const a2 = getSingleInput(context.input, "2A");
    const b2 = getSingleInput(context.input, "2B");
    const c2 = getSingleInput(context.input, "2C");
    const d2 = getSingleInput(context.input, "2D");

    const computeAOI = (a: LogicValue, b: LogicValue, c: LogicValue, d: LogicValue): LogicValue => {
      // AND terms
      const and1 = a === true && b === true;
      const and2 = c === true && d === true;

      // OR of AND terms
      if (and1 || and2) {
        return false; // Inverted output
      }

      // Check for undefined
      const and1Undefined = (a === undefined || b === undefined) && !(a === false || b === false);
      const and2Undefined = (c === undefined || d === undefined) && !(c === false || d === false);

      if (and1Undefined || and2Undefined) {
        return undefined;
      }

      return true; // Neither AND term is true
    };

    const y1 = computeAOI(a1, b1, c1, d1);
    const y2 = computeAOI(a2, b2, c2, d2);

    return [{
      ticks: 0,
      output: { "1Y": y1, "2Y": y2 },
    }];
  },

  Component: Component74LS51,

  testCases: {
    truthTable: [
      // Y = NOT((A·B) + (C·D))
      { description: "Gate 1: All inputs low → Y=H", inputs: { "1A": false, "1B": false, "1C": false, "1D": false }, expectedOutputs: { "1Y": true } },
      { description: "Gate 1: A·B true → Y=L", inputs: { "1A": true, "1B": true, "1C": false, "1D": false }, expectedOutputs: { "1Y": false } },
      { description: "Gate 1: C·D true → Y=L", inputs: { "1A": false, "1B": false, "1C": true, "1D": true }, expectedOutputs: { "1Y": false } },
      { description: "Gate 2: Both AND terms false → Y=H", inputs: { "2A": true, "2B": false, "2C": false, "2D": true }, expectedOutputs: { "2Y": true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS51 Demo",
    description: "AND-OR-INVERT gate: Y = NOT((A·B) + (C·D))",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 4 } },
        { id: "D1", type: "74LS51", x: 180, y: 140 },
        { id: "D2", type: "LED", x: 320, y: 100 },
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
};
