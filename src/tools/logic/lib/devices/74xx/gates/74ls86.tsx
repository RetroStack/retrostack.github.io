"use client";

/**
 * 74LS86 - Quad 2-input XOR gates
 * 14-pin DIP package (real IC pinout)
 * Contains 4 independent XOR gates
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 1B    13: 4B
 * 3: 1Y    12: 4A
 * 4: 2A    11: 4Y
 * 5: 2B    10: 3B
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
    { name: "1Y", slot: -1, kind: "output" },
    { name: "2A", slot: 0 },
    { name: "2B", slot: 1 },
    { name: "2Y", slot: 2, kind: "output" },
  ],
  right: [
    { name: "4B", slot: -3 },
    { name: "4A", slot: -2 },
    { name: "4Y", slot: -1, kind: "output" },
    { name: "3B", slot: 0 },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output" },
  ],
};

function Component74LS86({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS86" />
  );
}

export const IC_74LS86_DEFINITION: DeviceDefinition = {
  displayName: "74LS86",
  description: "Quad 2-input XOR gates (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // XOR gate: output is true if inputs are different
    const xor = (a: LogicValue, b: LogicValue): LogicValue => {
      if (a === undefined || b === undefined || a === null || b === null) return undefined;
      return a !== b;
    };

    // Gate 1: 1A, 1B -> 1Y
    const y1 = xor(getSingleInput(context.input, "1A"), getSingleInput(context.input, "1B"));
    // Gate 2: 2A, 2B -> 2Y
    const y2 = xor(getSingleInput(context.input, "2A"), getSingleInput(context.input, "2B"));
    // Gate 3: 3A, 3B -> 3Y
    const y3 = xor(getSingleInput(context.input, "3A"), getSingleInput(context.input, "3B"));
    // Gate 4: 4A, 4B -> 4Y
    const y4 = xor(getSingleInput(context.input, "4A"), getSingleInput(context.input, "4B"));

    return [{
      ticks: 0,
      output: {
        "1Y": y1,
        "2Y": y2,
        "3Y": y3,
        "4Y": y4,
      },
    }];
  },

  Component: Component74LS86,

  testCases: {
    truthTable: [
      { description: "XOR: 0,0 -> 0", inputs: { "1A": false, "1B": false }, expectedOutputs: { "1Y": false } },
      { description: "XOR: 0,1 -> 1", inputs: { "1A": false, "1B": true }, expectedOutputs: { "1Y": true } },
      { description: "XOR: 1,0 -> 1", inputs: { "1A": true, "1B": false }, expectedOutputs: { "1Y": true } },
      { description: "XOR: 1,1 -> 0", inputs: { "1A": true, "1B": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS86 Demo",
    description: "Quad XOR IC. Toggle switches control inputs, LEDs show outputs.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 4 } },
        { id: "D1", type: "74LS86", x: 180, y: 150 },
        { id: "D2", type: "LED", x: 320, y: 110 },
        { id: "D3", type: "LED", x: 320, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "2A" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D1", pinName: "2B" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "2Y" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
