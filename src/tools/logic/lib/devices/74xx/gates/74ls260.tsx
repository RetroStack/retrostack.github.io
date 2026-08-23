"use client";

/**
 * 74LS260 - Dual 5-Input NOR Gates
 * 14-pin DIP package
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 1B    13: 1Y
 * 3: 1C    12: 2A
 * 4: 1D    11: 2B
 * 5: 1E    10: 2C
 * 6: 2Y     9: 2D
 * 7: GND    8: 2E
 *
 * Y = NOT(A OR B OR C OR D OR E)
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
    { name: "1B", slot: -2 },
    { name: "1C", slot: -1 },
    { name: "1D", slot: 0 },
    { name: "1E", slot: 1 },
    { name: "2Y", slot: 2, kind: "output" },
  ],
  right: [
    { name: "1Y", slot: -3, kind: "output" },
    { name: "2A", slot: -2 },
    { name: "2B", slot: -1 },
    { name: "2C", slot: 0 },
    { name: "2D", slot: 1 },
    { name: "2E", slot: 2 },
  ],
};

function Component74LS260({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS260" sublabel="Dual 5-NOR" />
  );
}

export const IC_74LS260_DEFINITION: DeviceDefinition = {
  displayName: "74LS260",
  description: "Dual 5-Input NOR Gates (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Gate 1: 5-input NOR
    const a1 = getSingleInput(context.input, "1A");
    const b1 = getSingleInput(context.input, "1B");
    const c1 = getSingleInput(context.input, "1C");
    const d1 = getSingleInput(context.input, "1D");
    const e1 = getSingleInput(context.input, "1E");

    // Gate 2: 5-input NOR
    const a2 = getSingleInput(context.input, "2A");
    const b2 = getSingleInput(context.input, "2B");
    const c2 = getSingleInput(context.input, "2C");
    const d2 = getSingleInput(context.input, "2D");
    const e2 = getSingleInput(context.input, "2E");

    // NOR: output is true only when all inputs are false
    // If any input is true, output is false
    // If any input is undefined and no input is true, output is undefined
    const computeNor5 = (a: LogicValue, b: LogicValue, c: LogicValue, d: LogicValue, e: LogicValue): LogicValue => {
      if (a === true || b === true || c === true || d === true || e === true) {
        return false;
      }
      if (a === undefined || b === undefined || c === undefined || d === undefined || e === undefined) {
        return undefined;
      }
      return true; // All inputs are false
    };

    const y1 = computeNor5(a1, b1, c1, d1, e1);
    const y2 = computeNor5(a2, b2, c2, d2, e2);

    return [{
      ticks: 0,
      output: { "1Y": y1, "2Y": y2 },
    }];
  },

  Component: Component74LS260,

  testCases: {
    truthTable: [
      // Gate 1 tests
      { description: "Gate 1: All inputs LOW → output HIGH", inputs: { "1A": false, "1B": false, "1C": false, "1D": false, "1E": false }, expectedOutputs: { "1Y": true } },
      { description: "Gate 1: 1A HIGH → output LOW", inputs: { "1A": true, "1B": false, "1C": false, "1D": false, "1E": false }, expectedOutputs: { "1Y": false } },
      { description: "Gate 1: 1C HIGH → output LOW", inputs: { "1A": false, "1B": false, "1C": true, "1D": false, "1E": false }, expectedOutputs: { "1Y": false } },
      { description: "Gate 1: 1E HIGH → output LOW", inputs: { "1A": false, "1B": false, "1C": false, "1D": false, "1E": true }, expectedOutputs: { "1Y": false } },
      { description: "Gate 1: All inputs HIGH → output LOW", inputs: { "1A": true, "1B": true, "1C": true, "1D": true, "1E": true }, expectedOutputs: { "1Y": false } },
      // Gate 2 tests
      { description: "Gate 2: All inputs LOW → output HIGH", inputs: { "2A": false, "2B": false, "2C": false, "2D": false, "2E": false }, expectedOutputs: { "2Y": true } },
      { description: "Gate 2: 2B HIGH → output LOW", inputs: { "2A": false, "2B": true, "2C": false, "2D": false, "2E": false }, expectedOutputs: { "2Y": false } },
      { description: "Gate 2: 2D HIGH → output LOW", inputs: { "2A": false, "2B": false, "2C": false, "2D": true, "2E": false }, expectedOutputs: { "2Y": false } },
      { description: "Gate 2: All inputs HIGH → output LOW", inputs: { "2A": true, "2B": true, "2C": true, "2D": true, "2E": true }, expectedOutputs: { "2Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS260 Demo",
    description: "Dual 5-input NOR gates.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 4,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 5 } },
        { id: "D1", type: "74LS260", x: 180, y: 140 },
        { id: "D2", type: "LED", x: 320, y: 100 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "1C" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D1", pinName: "1D" } },
        { from: { deviceId: "D0", pinName: "Q4" }, to: { deviceId: "D1", pinName: "1E" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
