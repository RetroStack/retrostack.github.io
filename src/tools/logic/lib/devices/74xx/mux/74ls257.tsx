"use client";

/**
 * 74LS257 - Quad 2-to-1 Data Selector/Multiplexer with Tri-State Outputs
 * 16-pin DIP package (real IC pinout)
 * Four 2-input multiplexers with common select and output enable
 *
 * Pinout:
 * 1: S      16: VCC (not simulated)
 * 2: 1A     15: G
 * 3: 1B     14: 4A
 * 4: 1Y     13: 4B
 * 5: 2A     12: 4Y
 * 6: 2B     11: 3A
 * 7: 2Y     10: 3B
 * 8: GND     9: 3Y
 *
 * S = Select (L=A, H=B)
 * G = Output enable (active-low, H=high-Z)
 * A/B = Data inputs
 * Y = Data outputs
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

function Component74LS257({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS257" sublabel="Quad 2-to-1" />
  );
}

export const IC_74LS257_DEFINITION: DeviceDefinition = {
  displayName: "74LS257",
  description: "Quad 2-to-1 Data Selector with Tri-State (16-pin DIP)",
  isBasic: false,
  category: "74xx-mux",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const s = getSingleInput(context.input, "S");
    const g = getSingleInput(context.input, "G");

    const output: Record<string, LogicValue> = {};

    for (let i = 1; i <= 4; i++) {
      if (g === true) {
        // High-Z when disabled
        output[`${i}Y`] = null;
      } else {
        const a = getSingleInput(context.input, `${i}A`);
        const b = getSingleInput(context.input, `${i}B`);
        // S low = A, S high = B
        output[`${i}Y`] = s === true ? b : a;
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS257,

  testCases: {
    truthTable: [
      { description: "G=L, S=L: selects A inputs", inputs: { G: false, S: false, "1A": true, "1B": false }, expectedOutputs: { "1Y": true } },
      { description: "G=L, S=H: selects B inputs", inputs: { G: false, S: true, "1A": true, "1B": false }, expectedOutputs: { "1Y": false } },
      { description: "G=H (disabled): outputs high-Z", inputs: { G: true, S: false, "1A": true }, expectedOutputs: { "1Y": null, "2Y": null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS257 Demo",
    description: "Quad 2-to-1 mux with tri-state. S selects A or B inputs.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 320, y: 80 },
        { id: "D1", type: "PUSH_BUTTON", x: 60, y: 80 },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 130, config: { switchCount: 4 } },
        { id: "D3", type: "74LS257", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 80, y: 160 },
        { id: "D5", type: "LED", x: 80, y: 250 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "G" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D3", pinName: "S" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "1A" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "1B" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "2A" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "2B" } },
        { from: { deviceId: "D3", pinName: "1Y" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "2Y" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
