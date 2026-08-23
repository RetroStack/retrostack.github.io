"use client";

/**
 * 74LS82 - 2-Bit Binary Full Adder
 * 14-pin DIP package
 *
 * Pinout:
 * 1: B2     14: VCC (not simulated)
 * 2: A2     13: C0
 * 3: S2     12: A1
 * 4: B3     11: B1
 * 5: A3     10: S1
 * 6: S3      9: C3
 * 7: GND     8: NC
 *
 * Two 2-bit full adders
 * A1,A2,A3 + B1,B2,B3 + C0 = S1,S2,S3 + C3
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
    { name: "B2", slot: -3 },
    { name: "A2", slot: -2 },
    { name: "S2", slot: -1, kind: "output" },
    { name: "B3", slot: 0 },
    { name: "A3", slot: 1 },
    { name: "S3", slot: 2, kind: "output" },
  ],
  right: [
    { name: "C0", slot: -3 },
    { name: "A1", slot: -2 },
    { name: "B1", slot: -1 },
    { name: "S1", slot: 0, kind: "output" },
    { name: "C3", slot: 1, kind: "output" },
  ],
};

function Component74LS82({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS82" sublabel="2-bit Adder" />
  );
}

export const IC_74LS82_DEFINITION: DeviceDefinition = {
  displayName: "74LS82",
  description: "2-Bit Binary Full Adder (14-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Get inputs
    const a1 = getSingleInput(context.input, "A1") === true ? 1 : 0;
    const a2 = getSingleInput(context.input, "A2") === true ? 2 : 0;
    const a3 = getSingleInput(context.input, "A3") === true ? 4 : 0;
    const b1 = getSingleInput(context.input, "B1") === true ? 1 : 0;
    const b2 = getSingleInput(context.input, "B2") === true ? 2 : 0;
    const b3 = getSingleInput(context.input, "B3") === true ? 4 : 0;
    const c0 = getSingleInput(context.input, "C0") === true ? 1 : 0;

    const a = a1 | a2 | a3;
    const b = b1 | b2 | b3;
    const sum = a + b + c0;

    return [{
      ticks: 0,
      output: {
        S1: (sum & 1) !== 0,
        S2: (sum & 2) !== 0,
        S3: (sum & 4) !== 0,
        C3: (sum & 8) !== 0,
      },
    }];
  },

  Component: Component74LS82,

  testCases: {
    truthTable: [
      // 2-bit binary full adder
      { description: "0+0+0=0", inputs: { A1: false, A2: false, A3: false, B1: false, B2: false, B3: false, C0: false }, expectedOutputs: { S1: false, S2: false, S3: false, C3: false } },
      { description: "1+1+0=2", inputs: { A1: true, A2: false, A3: false, B1: true, B2: false, B3: false, C0: false }, expectedOutputs: { S1: false, S2: true, S3: false, C3: false } },
      { description: "3+3+0=6", inputs: { A1: true, A2: true, A3: false, B1: true, B2: true, B3: false, C0: false }, expectedOutputs: { S1: false, S2: true, S3: true, C3: false } },
      { description: "7+7+1=15", inputs: { A1: true, A2: true, A3: true, B1: true, B2: true, B3: true, C0: true }, expectedOutputs: { S1: true, S2: true, S3: true, C3: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS82 Demo",
    description: "2-bit binary full adder.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 300, y: 100 },
        { id: "D2", type: "74LS82", x: 180, y: 150 },
        { id: "D3", type: "LED", x: 320, y: 160 },
        { id: "D4", type: "LED", x: 320, y: 190 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B1" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "C0" } },
        { from: { deviceId: "D2", pinName: "S1" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "C3" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
