"use client";

/**
 * 74LS466 - Octal Inverting Buffer with Tri-State Outputs
 * 20-pin DIP package
 *
 * Pinout:
 * 1: G1     20: VCC (not simulated)
 * 2: G2     19: A8
 * 3: A1     18: Y8
 * 4: Y1     17: A7
 * 5: A2     16: Y7
 * 6: Y2     15: A6
 * 7: A3     14: Y6
 * 8: Y3     13: A5
 * 9: A4     12: Y5
 * 10: GND   11: Y4
 *
 * G1, G2 = Output enables (both active-low)
 * Inverting buffers (Y = NOT A)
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
  pinCount: 20,
  left: [
    { name: "G1", slot: -4.5 },
    { name: "G2", slot: -3.5 },
    { name: "A1", slot: -2.5 },
    { name: "Y1", slot: -1.5, kind: "output" },
    { name: "A2", slot: -0.5 },
    { name: "Y2", slot: 0.5, kind: "output" },
    { name: "A3", slot: 1.5 },
    { name: "Y3", slot: 2.5, kind: "output" },
    { name: "A4", slot: 3.5 },
  ],
  right: [
    { name: "A8", slot: -4.5 },
    { name: "Y8", slot: -3.5, kind: "output" },
    { name: "A7", slot: -2.5 },
    { name: "Y7", slot: -1.5, kind: "output" },
    { name: "A6", slot: -0.5 },
    { name: "Y6", slot: 0.5, kind: "output" },
    { name: "A5", slot: 1.5 },
    { name: "Y5", slot: 2.5, kind: "output" },
    { name: "Y4", slot: 3.5, kind: "output" },
  ],
};

function Component74LS466({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS466" sublabel="Oct Inv Buf" />
  );
}

export const IC_74LS466_DEFINITION: DeviceDefinition = {
  displayName: "74LS466",
  description: "Octal Inverting Buffer with Tri-State (20-pin DIP)",
  isBasic: false,
  category: "74xx-buffers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g1 = getSingleInput(context.input, "G1");
    const g2 = getSingleInput(context.input, "G2");

    // Both enables must be low for outputs to be active
    const enabled = g1 === false && g2 === false;

    const output: Record<string, LogicValue> = {};
    for (let i = 1; i <= 8; i++) {
      const input = getSingleInput(context.input, `A${i}`);
      // Inverting output
      output[`Y${i}`] = enabled ? !(input === true) : null;
    }

    return [{
      ticks: 0,
      output,
    }];
  },

  Component: Component74LS466,

  testCases: {
    truthTable: [
      { description: "G1=L, G2=L (enabled): Y1=NOT(A1)", inputs: { G1: false, G2: false, A1: true }, expectedOutputs: { Y1: false } },
      { description: "G1=L, G2=L (enabled): Y1=NOT(A1=L)=H", inputs: { G1: false, G2: false, A1: false }, expectedOutputs: { Y1: true } },
      { description: "G1=H (disabled): Y1 high-Z", inputs: { G1: true, G2: false, A1: true }, expectedOutputs: { Y1: null } },
      { description: "G2=H (disabled): Y1 high-Z", inputs: { G1: false, G2: true, A1: true }, expectedOutputs: { Y1: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS466 Demo",
    description: "Octal inverting buffer with tri-state outputs.",
    width: 400,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 100 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 200, config: { switchCount: 4 } },
        { id: "D2", type: "74LS466", x: 180, y: 200 },
        { id: "D3", type: "LED", x: 110, y: 170 },
        { id: "D4", type: "LED", x: 110, y: 210 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "G1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "G2" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "A1" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "A2" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "A3" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "A4" } },
        { from: { deviceId: "D2", pinName: "Y1" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "Y2" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
