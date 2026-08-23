"use client";

/**
 * 74LS02 - Quad 2-input NOR gates
 * 14-pin DIP package (real IC pinout)
 * Contains 4 independent NOR gates
 *
 * Pinout:
 * 1: 1Y    14: VCC (not simulated)
 * 2: 1A    13: 4Y
 * 3: 1B    12: 4B
 * 4: 2Y    11: 4A
 * 5: 2A    10: 3Y
 * 6: 2B     9: 3B
 * 7: GND    8: 3A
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
    { name: "1Y", slot: -3, kind: "output" },
    { name: "1A", slot: -2 },
    { name: "1B", slot: -1 },
    { name: "2Y", slot: 0, kind: "output" },
    { name: "2A", slot: 1 },
    { name: "2B", slot: 2 },
  ],
  right: [
    { name: "4Y", slot: -3, kind: "output" },
    { name: "4B", slot: -2 },
    { name: "4A", slot: -1 },
    { name: "3Y", slot: 0, kind: "output" },
    { name: "3B", slot: 1 },
    { name: "3A", slot: 2 },
  ],
};

function Component74LS02({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS02" />
  );
}

export const IC_74LS02_DEFINITION: DeviceDefinition = {
  displayName: "74LS02",
  description: "Quad 2-input NOR gates (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // NOR gate: output is true only when both inputs are false
    const nor = (a: LogicValue, b: LogicValue): LogicValue => {
      if (a === true || b === true) return false;
      if (a === undefined || b === undefined || a === null || b === null) return undefined;
      return true;
    };

    // Gate 1: 1A, 1B -> 1Y
    const y1 = nor(getSingleInput(context.input, "1A"), getSingleInput(context.input, "1B"));
    // Gate 2: 2A, 2B -> 2Y
    const y2 = nor(getSingleInput(context.input, "2A"), getSingleInput(context.input, "2B"));
    // Gate 3: 3A, 3B -> 3Y
    const y3 = nor(getSingleInput(context.input, "3A"), getSingleInput(context.input, "3B"));
    // Gate 4: 4A, 4B -> 4Y
    const y4 = nor(getSingleInput(context.input, "4A"), getSingleInput(context.input, "4B"));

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

  Component: Component74LS02,

  testCases: {
    truthTable: [
      { description: "NOR: 0,0 -> 1", inputs: { "1A": false, "1B": false }, expectedOutputs: { "1Y": true } },
      { description: "NOR: 0,1 -> 0", inputs: { "1A": false, "1B": true }, expectedOutputs: { "1Y": false } },
      { description: "NOR: 1,0 -> 0", inputs: { "1A": true, "1B": false }, expectedOutputs: { "1Y": false } },
      { description: "NOR: 1,1 -> 0", inputs: { "1A": true, "1B": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS02 Demo",
    description: "Quad NOR IC. Toggle switches control inputs, LEDs show outputs.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 4 } },
        { id: "D1", type: "74LS02", x: 180, y: 150 },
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
