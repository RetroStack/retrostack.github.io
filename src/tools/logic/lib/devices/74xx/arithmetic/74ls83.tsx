"use client";

/**
 * 74LS83 - 4-Bit Binary Full Adder with Fast Carry
 * 16-pin DIP package (real IC pinout)
 * Adds two 4-bit numbers with carry
 *
 * Pinout:
 * 1: A4     16: VCC (not simulated)
 * 2: S3     15: B4
 * 3: A3     14: S4
 * 4: B3     13: C4 (carry out)
 * 5: VCC    12: C0 (carry in)
 * 6: S2     11: GND
 * 7: B2     10: A1
 * 8: A2      9: B1
 *            S1 is on pin 10 in some versions
 *
 * Note: 74LS83 has unusual VCC/GND placement
 * Simplified to standard 16-pin layout for simulation
 *
 * Standard layout used:
 * 1: A4     16: VCC
 * 2: S3     15: B4
 * 3: A3     14: S4
 * 4: B3     13: C4
 * 5: S2     12: C0
 * 6: B2     11: S1
 * 7: A2     10: B1
 * 8: GND     9: A1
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
    { name: "A4", slot: -3.5 },
    { name: "S3", slot: -2.5, kind: "output" },
    { name: "A3", slot: -1.5 },
    { name: "B3", slot: -0.5 },
    { name: "S2", slot: 0.5, kind: "output" },
    { name: "B2", slot: 1.5 },
    { name: "A2", slot: 2.5 },
  ],
  right: [
    { name: "B4", slot: -3.5 },
    { name: "S4", slot: -2.5, kind: "output" },
    { name: "C4", slot: -1.5, kind: "output" },
    { name: "C0", slot: -0.5 },
    { name: "S1", slot: 0.5, kind: "output" },
    { name: "B1", slot: 1.5 },
    { name: "A1", slot: 2.5 },
  ],
};

function Component74LS83({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS83" sublabel="4-bit Adder" />
  );
}

export const IC_74LS83_DEFINITION: DeviceDefinition = {
  displayName: "74LS83",
  description: "4-Bit Binary Full Adder (16-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Get input values
    let a = 0;
    let b = 0;
    for (let i = 1; i <= 4; i++) {
      if (getSingleInput(context.input, `A${i}`) === true) a |= (1 << (i - 1));
      if (getSingleInput(context.input, `B${i}`) === true) b |= (1 << (i - 1));
    }
    const c0 = getSingleInput(context.input, "C0") === true ? 1 : 0;

    // Add
    const sum = a + b + c0;
    const s = sum & 0xF;
    const c4 = (sum >> 4) & 1;

    return [{
      ticks: 0,
      output: {
        S1: (s & 1) === 1,
        S2: (s & 2) === 2,
        S3: (s & 4) === 4,
        S4: (s & 8) === 8,
        C4: c4 === 1,
      },
    }];
  },

  Component: Component74LS83,

  testCases: {
    truthTable: [
      { description: "0 + 0 + 0 = 0", inputs: { A1: false, A2: false, A3: false, A4: false, B1: false, B2: false, B3: false, B4: false, C0: false }, expectedOutputs: { S1: false, S2: false, S3: false, S4: false, C4: false } },
      { description: "1 + 1 + 0 = 2", inputs: { A1: true, A2: false, A3: false, A4: false, B1: true, B2: false, B3: false, B4: false, C0: false }, expectedOutputs: { S1: false, S2: true, S3: false, S4: false, C4: false } },
      { description: "15 + 1 = 16 (overflow)", inputs: { A1: true, A2: true, A3: true, A4: true, B1: true, B2: false, B3: false, B4: false, C0: false }, expectedOutputs: { S1: false, S2: false, S3: false, S4: false, C4: true } },
      { description: "7 + 8 + 1 = 16 (with carry in)", inputs: { A1: true, A2: true, A3: true, A4: false, B1: false, B2: false, B3: false, B4: true, C0: true }, expectedOutputs: { S1: false, S2: false, S3: false, S4: false, C4: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS83 Demo",
    description: "4-bit full adder. Adds A + B + C0, outputs S and C4.",
    width: 450,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "GND", x: 320, y: 160 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 4 } },
        { id: "D2", type: "DIP_SWITCH", x: 320, y: 220, config: { switchCount: 4 } },
        { id: "D3", type: "74LS83", x: 200, y: 200 },
        { id: "D4", type: "LED", x: 80, y: 160 },
        { id: "D5", type: "LED", x: 80, y: 210 },
        { id: "D6", type: "LED", x: 340, y: 120 },
        { id: "D7", type: "LED", x: 340, y: 160 },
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
        { from: { deviceId: "D3", pinName: "S4" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "C4" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
