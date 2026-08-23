"use client";

/**
 * 74LS04 - Hex Inverter
 * 14-pin DIP package (real IC pinout)
 * Contains 6 independent inverters
 *
 * Pinout:
 * 1: 1A    14: VCC (not simulated)
 * 2: 1Y    13: 6A
 * 3: 2A    12: 6Y
 * 4: 2Y    11: 5A
 * 5: 3A    10: 5Y
 * 6: 3Y     9: 4A
 * 7: GND    8: 4Y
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
    { name: "1Y", slot: -2, kind: "output" },
    { name: "2A", slot: -1 },
    { name: "2Y", slot: 0, kind: "output" },
    { name: "3A", slot: 1 },
    { name: "3Y", slot: 2, kind: "output" },
  ],
  right: [
    { name: "6A", slot: -3 },
    { name: "6Y", slot: -2, kind: "output" },
    { name: "5A", slot: -1 },
    { name: "5Y", slot: 0, kind: "output" },
    { name: "4A", slot: 1 },
    { name: "4Y", slot: 2, kind: "output" },
  ],
};

function Component74LS04({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS04" />
  );
}

export const IC_74LS04_DEFINITION: DeviceDefinition = {
  displayName: "74LS04",
  description: "Hex Inverter (14-pin DIP)",
  isBasic: false,
  category: "74xx-gates",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const invert = (input: LogicValue): LogicValue => {
      if (input === true) return false;
      if (input === false) return true;
      return input; // undefined stays undefined
    };

    return [{
      ticks: 0,
      output: {
        "1Y": invert(getSingleInput(context.input, "1A")),
        "2Y": invert(getSingleInput(context.input, "2A")),
        "3Y": invert(getSingleInput(context.input, "3A")),
        "4Y": invert(getSingleInput(context.input, "4A")),
        "5Y": invert(getSingleInput(context.input, "5A")),
        "6Y": invert(getSingleInput(context.input, "6A")),
      },
    }];
  },

  Component: Component74LS04,

  testCases: {
    truthTable: [
      { description: "NOT: 0 -> 1", inputs: { "1A": false }, expectedOutputs: { "1Y": true } },
      { description: "NOT: 1 -> 0", inputs: { "1A": true }, expectedOutputs: { "1Y": false } },
      { description: "All gates invert correctly", inputs: { "1A": true, "2A": false, "3A": true }, expectedOutputs: { "1Y": false, "2Y": true, "3Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS04 Demo",
    description: "Hex Inverter. Each input is inverted to its corresponding output.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 3 } },
        { id: "D1", type: "74LS04", x: 180, y: 150 },
        { id: "D2", type: "LED", x: 60, y: 115 },
        { id: "D3", type: "LED", x: 60, y: 150 },
        { id: "D4", type: "LED", x: 60, y: 185 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D1", pinName: "1A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D1", pinName: "2A" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D1", pinName: "3A" } },
        { from: { deviceId: "D1", pinName: "1Y" }, to: { deviceId: "D2", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "2Y" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D1", pinName: "3Y" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
