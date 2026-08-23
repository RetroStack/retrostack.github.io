"use client";

/**
 * 74LS284 - 4x4 Bit Parallel Binary Multiplier (Low Order)
 * 16-pin DIP package
 *
 * Used with 74LS285 to create complete 4x4 multiplier
 *
 * Pinout:
 * 1: F4     16: VCC (not simulated)
 * 2: A0     15: F3
 * 3: B0     14: F2
 * 4: A1     13: F1
 * 5: B1     12: F0
 * 6: A2     11: B3
 * 7: B2     10: A3
 * 8: GND     9: Z
 *
 * A = 4-bit input
 * B = 4-bit input
 * F = Low 5 bits of product
 * Z = Carry output for 74LS285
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
    { name: "F4", slot: -3.5, kind: "output" },
    { name: "A0", slot: -2.5 },
    { name: "B0", slot: -1.5 },
    { name: "A1", slot: -0.5 },
    { name: "B1", slot: 0.5 },
    { name: "A2", slot: 1.5 },
    { name: "B2", slot: 2.5 },
  ],
  right: [
    { name: "F3", slot: -3.5, kind: "output" },
    { name: "F2", slot: -2.5, kind: "output" },
    { name: "F1", slot: -1.5, kind: "output" },
    { name: "F0", slot: -0.5, kind: "output" },
    { name: "B3", slot: 0.5 },
    { name: "A3", slot: 1.5 },
    { name: "Z", slot: 2.5, kind: "output" },
  ],
};

function Component74LS284({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS284" sublabel="4x4 Mult Lo" />
  );
}

export const IC_74LS284_DEFINITION: DeviceDefinition = {
  displayName: "74LS284",
  description: "4x4 Bit Parallel Binary Multiplier - Low Order (16-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Get A input
    const a = (getSingleInput(context.input, "A0") === true ? 1 : 0) |
              (getSingleInput(context.input, "A1") === true ? 2 : 0) |
              (getSingleInput(context.input, "A2") === true ? 4 : 0) |
              (getSingleInput(context.input, "A3") === true ? 8 : 0);

    // Get B input
    const b = (getSingleInput(context.input, "B0") === true ? 1 : 0) |
              (getSingleInput(context.input, "B1") === true ? 2 : 0) |
              (getSingleInput(context.input, "B2") === true ? 4 : 0) |
              (getSingleInput(context.input, "B3") === true ? 8 : 0);

    // Full 4x4 multiplication
    const product = a * b;

    // Low 5 bits go to F0-F4, Z is the carry for high order bits
    return [{
      ticks: 0,
      output: {
        F0: (product & 1) !== 0,
        F1: (product & 2) !== 0,
        F2: (product & 4) !== 0,
        F3: (product & 8) !== 0,
        F4: (product & 16) !== 0,
        Z: product > 31, // Carry if product >= 32
      },
    }];
  },

  Component: Component74LS284,

  testCases: {
    truthTable: [
      { description: "0 × 0 = 0", inputs: { A0: false, A1: false, A2: false, A3: false, B0: false, B1: false, B2: false, B3: false }, expectedOutputs: { F0: false, F1: false, F2: false, F3: false, F4: false, Z: false } },
      { description: "3 × 2 = 6 (0b00110)", inputs: { A0: true, A1: true, A2: false, A3: false, B0: false, B1: true, B2: false, B3: false }, expectedOutputs: { F0: false, F1: true, F2: true, F3: false, F4: false, Z: false } },
      { description: "5 × 5 = 25 (0b11001)", inputs: { A0: true, A1: false, A2: true, A3: false, B0: true, B1: false, B2: true, B3: false }, expectedOutputs: { F0: true, F1: false, F2: false, F3: true, F4: true, Z: false } },
      { description: "15 × 15 = 225, low 5 bits = 1 (Z set)", inputs: { A0: true, A1: true, A2: true, A3: true, B0: true, B1: true, B2: true, B3: true }, expectedOutputs: { F0: true, F1: false, F2: false, F3: false, F4: false, Z: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS284 Demo",
    description: "4x4 bit parallel binary multiplier (low order outputs).",
    width: 400,
    height: 340,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 60, y: 200 },
        { id: "D2", type: "74LS284", x: 180, y: 160 },
        { id: "D3", type: "LED", x: 320, y: 110 },
        { id: "D4", type: "LED", x: 320, y: 140 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B1" } },
        { from: { deviceId: "D2", pinName: "F0" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "F1" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
