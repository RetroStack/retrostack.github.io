"use client";

/**
 * 74LS157 - Quad 2-to-1 Data Selector/Multiplexer
 * 16-pin DIP package (real IC pinout)
 * 4 independent 2-to-1 multiplexers with common select
 *
 * Pinout:
 * 1: S      16: VCC (not simulated)
 * 2: 1A     15: G (strobe, active-low enable)
 * 3: 1B     14: 4A
 * 4: 1Y     13: 4B
 * 5: 2A     12: 4Y
 * 6: 2B     11: 3A
 * 7: 2Y     10: 3B
 * 8: GND     9: 3Y
 *
 * S=L selects A inputs, S=H selects B inputs
 * G=L enables outputs, G=H forces all outputs low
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

function Component74LS157({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS157" sublabel="Quad 2-1 Mux" />
  );
}

export const IC_74LS157_DEFINITION: DeviceDefinition = {
  displayName: "74LS157",
  description: "Quad 2-to-1 Data Selector/Multiplexer (16-pin DIP)",
  isBasic: false,
  category: "74xx-mux",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const s = getSingleInput(context.input, "S");
    const g = getSingleInput(context.input, "G");

    const output: Record<string, LogicValue> = {};

    // If strobe is high, all outputs are low
    if (g === true) {
      output["1Y"] = false;
      output["2Y"] = false;
      output["3Y"] = false;
      output["4Y"] = false;
    } else {
      // Select: S=L selects A, S=H selects B
      const selectB = s === true;

      for (let i = 1; i <= 4; i++) {
        const a = getSingleInput(context.input, `${i}A`);
        const b = getSingleInput(context.input, `${i}B`);

        if (s === undefined || s === null) {
          output[`${i}Y`] = undefined;
        } else {
          output[`${i}Y`] = selectB ? b : a;
        }
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS157,

  testCases: {
    truthTable: [
      { description: "S=L selects A inputs", inputs: { G: false, S: false, "1A": true, "1B": false }, expectedOutputs: { "1Y": true } },
      { description: "S=H selects B inputs", inputs: { G: false, S: true, "1A": false, "1B": true }, expectedOutputs: { "1Y": true } },
      { description: "G=H disables all outputs", inputs: { G: true, S: false, "1A": true, "1B": true }, expectedOutputs: { "1Y": false, "2Y": false, "3Y": false, "4Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS157 Demo",
    description: "Quad 2-to-1 multiplexer. S selects between A (low) and B (high) inputs.",
    width: 450,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 350, y: 80 },
        { id: "D1", type: "PUSH_BUTTON", x: 60, y: 80 },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 4 } },
        { id: "D3", type: "DIP_SWITCH", x: 50, y: 240, config: { switchCount: 4 } },
        { id: "D4", type: "74LS157", x: 200, y: 200 },
        { id: "D5", type: "LED", x: 80, y: 165 },
        { id: "D6", type: "LED", x: 80, y: 255 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "G" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D4", pinName: "S" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D4", pinName: "1A" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D4", pinName: "2A" } },
        { from: { deviceId: "D3", pinName: "Q0" }, to: { deviceId: "D4", pinName: "1B" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D4", pinName: "2B" } },
        { from: { deviceId: "D4", pinName: "1Y" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "2Y" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
