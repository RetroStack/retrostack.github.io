"use client";

/**
 * 74LS00 - Quad 2-input NAND gates
 * 14-pin DIP package (real IC pinout)
 * Contains 4 independent NAND gates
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

function Component74LS00({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS00" />
  );
}

export const IC_74LS00_DEFINITION: DeviceDefinition = {
  displayName: "74LS00",
  description: "Quad 2-input NAND gates (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Gate 1: 1A, 1B -> 1Y
    const a1 = getSingleInput(context.input, "1A");
    const b1 = getSingleInput(context.input, "1B");
    const y1 = (a1 === true && b1 === true) ? false : (a1 === undefined || b1 === undefined) ? undefined : true;

    // Gate 2: 2A, 2B -> 2Y
    const a2 = getSingleInput(context.input, "2A");
    const b2 = getSingleInput(context.input, "2B");
    const y2 = (a2 === true && b2 === true) ? false : (a2 === undefined || b2 === undefined) ? undefined : true;

    // Gate 3: 3A, 3B -> 3Y
    const a3 = getSingleInput(context.input, "3A");
    const b3 = getSingleInput(context.input, "3B");
    const y3 = (a3 === true && b3 === true) ? false : (a3 === undefined || b3 === undefined) ? undefined : true;

    // Gate 4: 4A, 4B -> 4Y
    const a4 = getSingleInput(context.input, "4A");
    const b4 = getSingleInput(context.input, "4B");
    const y4 = (a4 === true && b4 === true) ? false : (a4 === undefined || b4 === undefined) ? undefined : true;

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

  Component: Component74LS00,

  testCases: {
    truthTable: [
      { description: "NAND: 0,0 -> 1", inputs: { "1A": false, "1B": false }, expectedOutputs: { "1Y": true } },
      { description: "NAND: 0,1 -> 1", inputs: { "1A": false, "1B": true }, expectedOutputs: { "1Y": true } },
      { description: "NAND: 1,0 -> 1", inputs: { "1A": true, "1B": false }, expectedOutputs: { "1Y": true } },
      { description: "NAND: 1,1 -> 0", inputs: { "1A": true, "1B": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS00 Demo",
    description: "Quad NAND IC. Toggle switches control inputs, LEDs show outputs.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 4 } },
        { id: "D1", type: "74LS00", x: 180, y: 150 },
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
