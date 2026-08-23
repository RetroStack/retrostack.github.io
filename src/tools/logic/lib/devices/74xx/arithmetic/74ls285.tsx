"use client";

/**
 * 74LS285 - 4x4 Bit Parallel Binary Multiplier (High Order)
 * 16-pin DIP package
 *
 * Used with 74LS284 to create complete 4x4 multiplier
 *
 * Pinout:
 * 1: ZIN    16: VCC (not simulated)
 * 2: A0     15: F7
 * 3: B0     14: F6
 * 4: A1     13: F5
 * 5: B1     12: NC
 * 6: A2     11: B3
 * 7: B2     10: A3
 * 8: GND     9: NC
 *
 * A = 4-bit input
 * B = 4-bit input
 * ZIN = Carry input from 74LS284
 * F = High 3 bits of product (bits 5-7)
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
    { name: "ZIN", slot: -3.5 },
    { name: "A0", slot: -2.5 },
    { name: "B0", slot: -1.5 },
    { name: "A1", slot: -0.5 },
    { name: "B1", slot: 0.5 },
    { name: "A2", slot: 1.5 },
    { name: "B2", slot: 2.5 },
  ],
  right: [
    { name: "F7", slot: -3.5, kind: "output" },
    { name: "F6", slot: -2.5, kind: "output" },
    { name: "F5", slot: -1.5, kind: "output" },
    { name: "B3", slot: 0.5 },
    { name: "A3", slot: 1.5 },
  ],
};

function Component74LS285({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS285" sublabel="4x4 Mult Hi" />
  );
}

export const IC_74LS285_DEFINITION: DeviceDefinition = {
  displayName: "74LS285",
  description: "4x4 Bit Parallel Binary Multiplier - High Order (16-pin DIP)",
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

    // High 3 bits (bits 5-7) of the 8-bit product
    return [{
      ticks: 0,
      output: {
        F5: (product & 32) !== 0,
        F6: (product & 64) !== 0,
        F7: (product & 128) !== 0,
      },
    }];
  },

  Component: Component74LS285,

  testCases: {
    truthTable: [
      { description: "0 × 0 = 0, high bits = 0", inputs: { A0: false, A1: false, A2: false, A3: false, B0: false, B1: false, B2: false, B3: false }, expectedOutputs: { F5: false, F6: false, F7: false } },
      { description: "8 × 8 = 64 (0b1000000), F6=1", inputs: { A0: false, A1: false, A2: false, A3: true, B0: false, B1: false, B2: false, B3: true }, expectedOutputs: { F5: false, F6: true, F7: false } },
      { description: "15 × 15 = 225 (0b11100001), F5-F7 = 111", inputs: { A0: true, A1: true, A2: true, A3: true, B0: true, B1: true, B2: true, B3: true }, expectedOutputs: { F5: true, F6: true, F7: true } },
      { description: "12 × 12 = 144 (0b10010000), F7=1", inputs: { A0: false, A1: false, A2: true, A3: true, B0: false, B1: false, B2: true, B3: true }, expectedOutputs: { F5: false, F6: false, F7: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS285 Demo",
    description: "4x4 bit parallel binary multiplier (high order outputs).",
    width: 400,
    height: 340,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 60, y: 200 },
        { id: "D2", type: "74LS285", x: 180, y: 160 },
        { id: "D3", type: "LED", x: 320, y: 100 },
        { id: "D4", type: "LED", x: 320, y: 130 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A2" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A3" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B2" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B3" } },
        { from: { deviceId: "D2", pinName: "F7" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "F6" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
