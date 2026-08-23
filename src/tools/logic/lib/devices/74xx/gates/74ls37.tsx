"use client";

/**
 * 74LS37 - Quad 2-Input NAND Buffers
 * 14-pin DIP package
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 1B    13: 4B
 * 3: 1Y    12: 4A
 * 4: 2A    11: 4Y
 * 5: 2B    10: 3B
 * 6: 2Y     9: 3A
 * 7: GND    8: 3Y
 *
 * High drive NAND buffers (30mA output current)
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

function Component74LS37({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS37" sublabel="Quad NAND Buf" />
  );
}

export const IC_74LS37_DEFINITION: DeviceDefinition = {
  displayName: "74LS37",
  description: "Quad 2-Input NAND Buffers (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const a1 = getSingleInput(context.input, "1A");
    const b1 = getSingleInput(context.input, "1B");
    const a2 = getSingleInput(context.input, "2A");
    const b2 = getSingleInput(context.input, "2B");
    const a3 = getSingleInput(context.input, "3A");
    const b3 = getSingleInput(context.input, "3B");
    const a4 = getSingleInput(context.input, "4A");
    const b4 = getSingleInput(context.input, "4B");

    // NAND: output is false only when both inputs are true
    const y1 = !(a1 === true && b1 === true);
    const y2 = !(a2 === true && b2 === true);
    const y3 = !(a3 === true && b3 === true);
    const y4 = !(a4 === true && b4 === true);

    return [{
      ticks: 0,
      output: { "1Y": y1, "2Y": y2, "3Y": y3, "4Y": y4 },
    }];
  },

  Component: Component74LS37,

  testCases: {
    truthTable: [
      { description: "2-input NAND: 0,0 -> 1", inputs: { "1A": false, "1B": false }, expectedOutputs: { "1Y": true } },
      { description: "2-input NAND: 1,0 -> 1", inputs: { "1A": true, "1B": false }, expectedOutputs: { "1Y": true } },
      { description: "2-input NAND: 1,1 -> 0", inputs: { "1A": true, "1B": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS37 Demo",
    description: "Quad 2-input NAND buffers with high drive capability.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 2 } },
        { id: "D1", type: "74LS37", x: 180, y: 140 },
        { id: "D2", type: "LED", x: 90, y: 100 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "1B" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
      ],
    },
  },
};
