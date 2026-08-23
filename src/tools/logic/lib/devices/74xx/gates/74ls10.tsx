"use client";

/**
 * 74LS10 - Triple 3-input NAND gates
 * 14-pin DIP package (real IC pinout)
 * Contains 3 independent 3-input NAND gates
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 1B    13: 1C
 * 3: 2A    12: 1Y
 * 4: 2B    11: 3C
 * 5: 2C    10: 3B
 * 6: 2Y     9: 3A
 * 7: GND    8: 3Y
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
    { name: "2A", slot: -1 },
    { name: "2B", slot: 0 },
    { name: "2C", slot: 1 },
    { name: "2Y", slot: 2, kind: "output" },
  ],
  right: [
    { name: "1C", slot: -3 },
    { name: "1Y", slot: -2, kind: "output" },
    { name: "3C", slot: -1 },
    { name: "3B", slot: 0 },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output" },
  ],
};

function Component74LS10({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS10" />
  );
}

export const IC_74LS10_DEFINITION: DeviceDefinition = {
  displayName: "74LS10",
  description: "Triple 3-input NAND gates (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // 3-input NAND: output is false only when all inputs are true
    const nand3 = (a: LogicValue, b: LogicValue, c: LogicValue): LogicValue => {
      if (a === true && b === true && c === true) return false;
      if (a === undefined || b === undefined || c === undefined || a === null || b === null || c === null) return undefined;
      return true;
    };

    const y1 = nand3(
      getSingleInput(context.input, "1A"),
      getSingleInput(context.input, "1B"),
      getSingleInput(context.input, "1C")
    );
    const y2 = nand3(
      getSingleInput(context.input, "2A"),
      getSingleInput(context.input, "2B"),
      getSingleInput(context.input, "2C")
    );
    const y3 = nand3(
      getSingleInput(context.input, "3A"),
      getSingleInput(context.input, "3B"),
      getSingleInput(context.input, "3C")
    );

    return [{
      ticks: 0,
      output: {
        "1Y": y1,
        "2Y": y2,
        "3Y": y3,
      },
    }];
  },

  Component: Component74LS10,

  testCases: {
    truthTable: [
      { description: "3-input NAND: 0,0,0 -> 1", inputs: { "1A": false, "1B": false, "1C": false }, expectedOutputs: { "1Y": true } },
      { description: "3-input NAND: 1,1,0 -> 1", inputs: { "1A": true, "1B": true, "1C": false }, expectedOutputs: { "1Y": true } },
      { description: "3-input NAND: 1,1,1 -> 0", inputs: { "1A": true, "1B": true, "1C": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS10 Demo",
    description: "Triple 3-input NAND IC. All inputs must be high for output to be low.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 3 } },
        { id: "D1", type: "74LS10", x: 180, y: 150 },
        { id: "D2", type: "LED", x: 320, y: 130 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "1C" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
