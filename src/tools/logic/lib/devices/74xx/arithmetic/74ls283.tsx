"use client";

/**
 * 74LS283 - 4-Bit Binary Full Adder with Fast Carry
 * 16-pin DIP package (real IC pinout)
 * Adds two 4-bit binary numbers with carry input
 *
 * Pinout:
 * 1: S2     16: VCC (not simulated)
 * 2: B2     15: B3
 * 3: A2     14: A3
 * 4: S1     13: S3
 * 5: A1     12: A4
 * 6: B1     11: B4
 * 7: C0      10: S4
 * 8: GND     9: C4
 *
 * A1-A4, B1-B4 are inputs (1 is LSB)
 * S1-S4 are sum outputs
 * C0 is carry in, C4 is carry out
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
    { name: "S2", slot: -3.5, kind: "output" },
    { name: "B2", slot: -2.5 },
    { name: "A2", slot: -1.5 },
    { name: "S1", slot: -0.5, kind: "output" },
    { name: "A1", slot: 0.5 },
    { name: "B1", slot: 1.5 },
    { name: "C0", slot: 2.5 },
  ],
  right: [
    { name: "B3", slot: -3.5 },
    { name: "A3", slot: -2.5 },
    { name: "S3", slot: -1.5, kind: "output" },
    { name: "A4", slot: -0.5 },
    { name: "B4", slot: 0.5 },
    { name: "S4", slot: 1.5, kind: "output" },
    { name: "C4", slot: 2.5, kind: "output" },
  ],
};

function Component74LS283({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS283" sublabel="4-bit Adder" />
  );
}

export const IC_74LS283_DEFINITION: DeviceDefinition = {
  displayName: "74LS283",
  description: "4-Bit Binary Full Adder with Fast Carry (16-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Get inputs
    const a1 = getSingleInput(context.input, "A1");
    const a2 = getSingleInput(context.input, "A2");
    const a3 = getSingleInput(context.input, "A3");
    const a4 = getSingleInput(context.input, "A4");
    const b1 = getSingleInput(context.input, "B1");
    const b2 = getSingleInput(context.input, "B2");
    const b3 = getSingleInput(context.input, "B3");
    const b4 = getSingleInput(context.input, "B4");
    const c0 = getSingleInput(context.input, "C0");

    // Check for undefined/null inputs
    if (a1 === undefined || a2 === undefined || a3 === undefined || a4 === undefined ||
        b1 === undefined || b2 === undefined || b3 === undefined || b4 === undefined ||
        c0 === undefined ||
        a1 === null || a2 === null || a3 === null || a4 === null ||
        b1 === null || b2 === null || b3 === null || b4 === null ||
        c0 === null) {
      return [{
        ticks: 0,
        output: {
          S1: undefined,
          S2: undefined,
          S3: undefined,
          S4: undefined,
          C4: undefined,
        },
      }];
    }

    // Convert to numbers
    const a = (a4 ? 8 : 0) | (a3 ? 4 : 0) | (a2 ? 2 : 0) | (a1 ? 1 : 0);
    const b = (b4 ? 8 : 0) | (b3 ? 4 : 0) | (b2 ? 2 : 0) | (b1 ? 1 : 0);
    const carry = c0 ? 1 : 0;

    // Add
    const sum = a + b + carry;

    return [{
      ticks: 0,
      output: {
        S1: (sum & 1) === 1,
        S2: (sum & 2) === 2,
        S3: (sum & 4) === 4,
        S4: (sum & 8) === 8,
        C4: (sum & 16) === 16,
      },
    }];
  },

  Component: Component74LS283,

  testCases: {
    truthTable: [
      { description: "0 + 0 + 0 = 0", inputs: { A1: false, A2: false, A3: false, A4: false, B1: false, B2: false, B3: false, B4: false, C0: false }, expectedOutputs: { S1: false, S2: false, S3: false, S4: false, C4: false } },
      { description: "5 + 3 = 8", inputs: { A1: true, A2: false, A3: true, A4: false, B1: true, B2: true, B3: false, B4: false, C0: false }, expectedOutputs: { S1: false, S2: false, S3: false, S4: true, C4: false } },
      { description: "15 + 15 + 1 = 31 (max with carry)", inputs: { A1: true, A2: true, A3: true, A4: true, B1: true, B2: true, B3: true, B4: true, C0: true }, expectedOutputs: { S1: true, S2: true, S3: true, S4: true, C4: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS283 Demo",
    description: "4-bit binary adder. A + B + Cin = Sum + Cout.",
    width: 450,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 280 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 120, config: { switchCount: 4 } },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 220, config: { switchCount: 4 } },
        { id: "D3", type: "74LS283", x: 200, y: 200 },
        { id: "D4", type: "LED", x: 80, y: 160 },
        { id: "D5", type: "LED", x: 100, y: 160 },
        { id: "D6", type: "LED", x: 120, y: 160 },
        { id: "D7", type: "LED", x: 140, y: 160 },
        { id: "D8", type: "LED", x: 340, y: 280 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "C0" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A1" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D3", pinName: "A2" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D3", pinName: "A3" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D3", pinName: "A4" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "B1" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "B2" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "B3" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "B4" } },
        { from: { deviceId: "D3", pinName: "S1" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "S2" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "S3" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "S4" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "C4" }, to: { deviceId: "D8", pinName: "IN" } },
      ],
    },
  },
};
