"use client";

/**
 * 74LS366 - Hex Inverting Buffer with Tri-State Outputs (Common Enable)
 * 16-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: G1     16: VCC (not simulated)
 * 2: 1A     15: G2
 * 3: 1Y     14: 6A
 * 4: 2A     13: 6Y
 * 5: 2Y     12: 5A
 * 6: 3A     11: 5Y
 * 7: 3Y     10: 4A
 * 8: GND     9: 4Y
 *
 * G1, G2 = Enables (both must be LOW to enable outputs)
 * When enabled: Y = NOT(A) (inverting buffer)
 * When disabled: Y = high-Z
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
    { name: "G1", slot: -3.5 },
    { name: "1A", slot: -2.5 },
    { name: "1Y", slot: -1.5, kind: "output" },
    { name: "2A", slot: -0.5 },
    { name: "2Y", slot: 0.5, kind: "output" },
    { name: "3A", slot: 1.5 },
    { name: "3Y", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "G2", slot: -3.5 },
    { name: "6A", slot: -2.5 },
    { name: "6Y", slot: -1.5, kind: "output" },
    { name: "5A", slot: -0.5 },
    { name: "5Y", slot: 0.5, kind: "output" },
    { name: "4A", slot: 1.5 },
    { name: "4Y", slot: 2.5, kind: "output" },
  ],
};

function Component74LS366({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS366" sublabel="Hex Inv 3S" />
  );
}

export const IC_74LS366_DEFINITION: DeviceDefinition = {
  displayName: "74LS366",
  description: "Hex Inverting Buffer with Tri-State Outputs (16-pin DIP)",
  isBasic: false,
  category: "74xx-buffers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g1 = getSingleInput(context.input, "G1");
    const g2 = getSingleInput(context.input, "G2");

    // Enabled when both G1 and G2 are LOW
    const enabled = g1 === false && g2 === false;

    const output: Record<string, LogicValue> = {};
    for (let i = 1; i <= 6; i++) {
      if (enabled) {
        const a = getSingleInput(context.input, `${i}A`);
        output[`${i}Y`] = a === true ? false : true; // Inverted
      } else {
        output[`${i}Y`] = null; // High-Z
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS366,

  testCases: {
    truthTable: [
      { description: "G1=L, G2=L (enabled): 1Y=NOT(1A)", inputs: { G1: false, G2: false, "1A": true }, expectedOutputs: { "1Y": false } },
      { description: "G1=L, G2=L (enabled): 1Y=NOT(1A=L)=H", inputs: { G1: false, G2: false, "1A": false }, expectedOutputs: { "1Y": true } },
      { description: "G1=H (disabled): outputs high-Z", inputs: { G1: true, G2: false, "1A": true }, expectedOutputs: { "1Y": null } },
      { description: "G2=H (disabled): outputs high-Z", inputs: { G1: false, G2: true, "1A": true }, expectedOutputs: { "1Y": null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS366 Demo",
    description: "Hex inverting buffer with tri-state. G1=G2=L enables.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 80 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 130, config: { switchCount: 2 } },
        { id: "D2", type: "74LS366", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 80, y: 160 },
        { id: "D4", type: "LED", x: 80, y: 200 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "G1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "G2" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "1A" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "2A" } },
        { from: { deviceId: "D2", pinName: "1Y" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "2Y" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
