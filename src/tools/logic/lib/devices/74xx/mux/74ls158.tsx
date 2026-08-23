"use client";

/**
 * 74LS158 - Quad 2-to-1 Data Selector/Multiplexer with Inverted Outputs
 * 16-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: S      16: VCC (not simulated)
 * 2: 1A     15: G (enable, active low)
 * 3: 1B     14: 4A
 * 4: 1Y     13: 4B
 * 5: 2A     12: 4Y
 * 6: 2B     11: 3A
 * 7: 2Y     10: 3B
 * 8: GND     9: 3Y
 *
 * When G=L, Y = NOT(S ? B : A)
 * When G=H, outputs are HIGH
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
    { name: "S", slot: -3.5 },
    { name: "1A", slot: -2.5 },
    { name: "1B", slot: -1.5 },
    { name: "1Y", slot: -0.5, kind: "output" },
    { name: "2A", slot: 0.5 },
    { name: "2B", slot: 1.5 },
    { name: "2Y", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "G", slot: -3.5 },
    { name: "4A", slot: -2.5 },
    { name: "4B", slot: -1.5 },
    { name: "4Y", slot: -0.5, kind: "output" },
    { name: "3A", slot: 0.5 },
    { name: "3B", slot: 1.5 },
    { name: "3Y", slot: 2.5, kind: "output" },
  ],
};

function Component74LS158({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS158" sublabel="Quad 2-to-1 Inv" />
  );
}

export const IC_74LS158_DEFINITION: DeviceDefinition = {
  displayName: "74LS158",
  description: "Quad 2-to-1 Data Selector/Mux with Inverted Outputs (16-pin DIP)",
  isBasic: false,
  category: "74xx-mux",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g = getSingleInput(context.input, "G");
    const s = getSingleInput(context.input, "S");

    const output: Record<string, LogicValue> = {};

    for (let i = 1; i <= 4; i++) {
      if (g === true) {
        // Disabled - outputs are HIGH
        output[`${i}Y`] = true;
      } else {
        const a = getSingleInput(context.input, `${i}A`);
        const b = getSingleInput(context.input, `${i}B`);
        const selected = s === true ? b : a;
        // Inverted output
        output[`${i}Y`] = selected === true ? false : true;
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS158,

  testCases: {
    truthTable: [
      { description: "S=L selects A, output inverted", inputs: { G: false, S: false, "1A": true, "1B": false }, expectedOutputs: { "1Y": false } },
      { description: "S=H selects B, output inverted", inputs: { G: false, S: true, "1A": false, "1B": true }, expectedOutputs: { "1Y": false } },
      { description: "S=L, A=L, output inverted to HIGH", inputs: { G: false, S: false, "1A": false, "1B": true }, expectedOutputs: { "1Y": true } },
      { description: "G=H disables all outputs to HIGH", inputs: { G: true, S: false, "1A": true, "1B": true }, expectedOutputs: { "1Y": true, "2Y": true, "3Y": true, "4Y": true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS158 Demo",
    description: "Quad 2-to-1 mux with inverted outputs. S selects A or B.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 320, y: 60 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 3 } },
        { id: "D2", type: "74LS158", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 80, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "G" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "S" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "1A" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "1B" } },
        { from: { deviceId: "D2", pinName: "1Y" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
