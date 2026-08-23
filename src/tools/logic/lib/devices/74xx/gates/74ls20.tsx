"use client";

/**
 * 74LS20 - Dual 4-input NAND gates
 * 14-pin DIP package (real IC pinout)
 * Contains 2 independent 4-input NAND gates
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 1B    13: 2D
 * 3: NC    12: 2C
 * 4: 1C    11: NC
 * 5: 1D    10: 2B
 * 6: 1Y     9: 2A
 * 7: GND    8: 2Y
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
    { name: "1C", slot: 0 },
    { name: "1D", slot: 1 },
    { name: "1Y", slot: 2, kind: "output" },
  ],
  right: [
    { name: "2D", slot: -3 },
    { name: "2C", slot: -2 },
    { name: "2B", slot: 0 },
    { name: "2A", slot: 1 },
    { name: "2Y", slot: 2, kind: "output" },
  ],
};

function Component74LS20({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS20" />
  );
}

export const IC_74LS20_DEFINITION: DeviceDefinition = {
  displayName: "74LS20",
  description: "Dual 4-input NAND gates (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // 4-input NAND: output is false only when all inputs are true
    const nand4 = (a: LogicValue, b: LogicValue, c: LogicValue, d: LogicValue): LogicValue => {
      if (a === true && b === true && c === true && d === true) return false;
      if (a === undefined || b === undefined || c === undefined || d === undefined || a === null || b === null || c === null || d === null) return undefined;
      return true;
    };

    const y1 = nand4(
      getSingleInput(context.input, "1A"),
      getSingleInput(context.input, "1B"),
      getSingleInput(context.input, "1C"),
      getSingleInput(context.input, "1D")
    );
    const y2 = nand4(
      getSingleInput(context.input, "2A"),
      getSingleInput(context.input, "2B"),
      getSingleInput(context.input, "2C"),
      getSingleInput(context.input, "2D")
    );

    return [{
      ticks: 0,
      output: {
        "1Y": y1,
        "2Y": y2,
      },
    }];
  },

  Component: Component74LS20,

  testCases: {
    truthTable: [
      { description: "4-input NAND: 0,0,0,0 -> 1", inputs: { "1A": false, "1B": false, "1C": false, "1D": false }, expectedOutputs: { "1Y": true } },
      { description: "4-input NAND: 1,1,1,0 -> 1", inputs: { "1A": true, "1B": true, "1C": true, "1D": false }, expectedOutputs: { "1Y": true } },
      { description: "4-input NAND: 1,1,1,1 -> 0", inputs: { "1A": true, "1B": true, "1C": true, "1D": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS20 Demo",
    description: "Dual 4-input NAND IC. All inputs must be high for output to be low.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 4 } },
        { id: "D1", type: "74LS20", x: 180, y: 150 },
        { id: "D2", type: "LED", x: 320, y: 190 },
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
