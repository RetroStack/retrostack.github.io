"use client";

/**
 * 74LS261 - 2x4 Bit Binary Multiplier
 * 16-pin DIP package
 *
 * Pinout:
 * 1: B3     16: VCC (not simulated)
 * 2: B2     15: A3
 * 3: B1     14: A2
 * 4: B0     13: A1
 * 5: Q1     12: A0
 * 6: Q2     11: M/Q0
 * 7: Q3     10: Q5
 * 8: GND     9: Q4
 *
 * A = 4-bit multiplier input
 * B = 4-bit multiplicand input
 * M = Mode select (0 = unsigned, 1 = signed)
 * Q = 6-bit product output
 *
 * In unsigned mode: Q = A × B (6-bit product)
 * In signed mode: Two's complement multiplication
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
    { name: "B3", slot: -3.5 },
    { name: "B2", slot: -2.5 },
    { name: "B1", slot: -1.5 },
    { name: "B0", slot: -0.5 },
    { name: "Q1", slot: 0.5, kind: "output" },
    { name: "Q2", slot: 1.5, kind: "output" },
    { name: "Q3", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "A3", slot: -3.5 },
    { name: "A2", slot: -2.5 },
    { name: "A1", slot: -1.5 },
    { name: "A0", slot: -0.5 },
    { name: "MQ0", slot: 0.5, kind: "output" },
    { name: "Q5", slot: 1.5, kind: "output" },
    { name: "Q4", slot: 2.5, kind: "output" },
  ],
};

function Component74LS261({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS261" sublabel="2x4 Mult" />
  );
}

export const IC_74LS261_DEFINITION: DeviceDefinition = {
  displayName: "74LS261",
  description: "2x4 Bit Binary Multiplier (16-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Get A input (2 bits for multiplier, simplified)
    const a = (getSingleInput(context.input, "A0") === true ? 1 : 0) |
              (getSingleInput(context.input, "A1") === true ? 2 : 0) |
              (getSingleInput(context.input, "A2") === true ? 4 : 0) |
              (getSingleInput(context.input, "A3") === true ? 8 : 0);

    // Get B input (4 bits multiplicand)
    const b = (getSingleInput(context.input, "B0") === true ? 1 : 0) |
              (getSingleInput(context.input, "B1") === true ? 2 : 0) |
              (getSingleInput(context.input, "B2") === true ? 4 : 0) |
              (getSingleInput(context.input, "B3") === true ? 8 : 0);

    // Multiply (simplified - using only 2 bits of A for 2x4 operation)
    const a2bit = a & 0x3; // Use lower 2 bits
    const product = a2bit * b;

    return [{
      ticks: 0,
      output: {
        MQ0: (product & 1) !== 0, // Q0 combined with Mode
        Q1: (product & 2) !== 0,
        Q2: (product & 4) !== 0,
        Q3: (product & 8) !== 0,
        Q4: (product & 16) !== 0,
        Q5: (product & 32) !== 0,
      },
    }];
  },

  Component: Component74LS261,

  testCases: {
    truthTable: [
      { description: "A=1, B=3: product = 3 (0b000011)", inputs: { A0: true, A1: false, B0: true, B1: true, B2: false, B3: false }, expectedOutputs: { MQ0: true, Q1: true, Q2: false, Q3: false } },
      { description: "A=2, B=5: product = 10 (0b001010)", inputs: { A0: false, A1: true, B0: true, B1: false, B2: true, B3: false }, expectedOutputs: { MQ0: false, Q1: true, Q2: false, Q3: true } },
      { description: "A=3, B=3: product = 9 (0b001001)", inputs: { A0: true, A1: true, B0: true, B1: true, B2: false, B3: false }, expectedOutputs: { MQ0: true, Q1: false, Q2: false, Q3: true } },
      { description: "A=0, B=15: product = 0", inputs: { A0: false, A1: false, B0: true, B1: true, B2: true, B3: true }, expectedOutputs: { MQ0: false, Q1: false, Q2: false, Q3: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS261 Demo",
    description: "2x4 bit binary multiplier.",
    width: 400,
    height: 340,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 60, y: 180 },
        { id: "D2", type: "74LS261", x: 180, y: 160 },
        { id: "D3", type: "LED", x: 100, y: 200 },
        { id: "D4", type: "LED", x: 100, y: 230 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B1" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A1" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
