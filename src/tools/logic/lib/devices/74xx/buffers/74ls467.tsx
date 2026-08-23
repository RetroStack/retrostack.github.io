"use client";

/**
 * 74LS467 - Octal Buffer with Tri-State (Split Enables)
 * 20-pin DIP package
 *
 * Pinout:
 * 1: G1A    20: VCC (not simulated)
 * 2: G2A    19: G1B
 * 3: A1     18: G2B
 * 4: Y1     17: A8
 * 5: A2     16: Y8
 * 6: Y2     15: A7
 * 7: A3     14: Y7
 * 8: Y3     13: A6
 * 9: A4     12: Y6
 * 10: GND   11: Y5/A5
 *
 * G1A, G2A control Y1-Y4 (both must be low)
 * G1B, G2B control Y5-Y8 (both must be low)
 * Non-inverting buffers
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
    { name: "G1A", slot: -4.5 },
    { name: "G2A", slot: -3.5 },
    { name: "A1", slot: -2.5 },
    { name: "Y1", slot: -1.5, kind: "output" },
    { name: "A2", slot: -0.5 },
    { name: "Y2", slot: 0.5, kind: "output" },
    { name: "A3", slot: 1.5 },
    { name: "Y3", slot: 2.5, kind: "output" },
    { name: "A4", slot: 3.5 },
  ],
  right: [
    { name: "G1B", slot: -4.5 },
    { name: "G2B", slot: -3.5 },
    { name: "A8", slot: -2.5 },
    { name: "Y8", slot: -1.5, kind: "output" },
    { name: "A7", slot: -0.5 },
    { name: "Y7", slot: 0.5, kind: "output" },
    { name: "A6", slot: 1.5 },
    { name: "Y6", slot: 2.5, kind: "output" },
    { name: "A5", slot: 3.5 },
    { name: "Y5", slot: 4, kind: "output" },
    { name: "Y4", slot: 4.5, kind: "output" },
  ],
};

function Component74LS467({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS467" sublabel="Oct Buf Split" />
  );
}

export const IC_74LS467_DEFINITION: DeviceDefinition = {
  displayName: "74LS467",
  description: "Octal Buffer Tri-State Split Enable (20-pin DIP)",
  isBasic: false,
  category: "74xx-buffers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g1a = getSingleInput(context.input, "G1A");
    const g2a = getSingleInput(context.input, "G2A");
    const g1b = getSingleInput(context.input, "G1B");
    const g2b = getSingleInput(context.input, "G2B");

    // Group A enables Y1-Y4, Group B enables Y5-Y8
    const enabledA = g1a === false && g2a === false;
    const enabledB = g1b === false && g2b === false;

    const output: Record<string, LogicValue> = {};

    // Y1-Y4 controlled by G1A/G2A
    for (let i = 1; i <= 4; i++) {
      const input = getSingleInput(context.input, `A${i}`);
      output[`Y${i}`] = enabledA ? (input === true) : null;
    }

    // Y5-Y8 controlled by G1B/G2B
    for (let i = 5; i <= 8; i++) {
      const input = getSingleInput(context.input, `A${i}`);
      output[`Y${i}`] = enabledB ? (input === true) : null;
    }

    return [{
      ticks: 0,
      output,
    }];
  },

  Component: Component74LS467,

  testCases: {
    truthTable: [
      { description: "G1A=L, G2A=L (group A enabled): Y1=A1", inputs: { G1A: false, G2A: false, A1: true }, expectedOutputs: { Y1: true } },
      { description: "G1A=H (group A disabled): Y1 high-Z", inputs: { G1A: true, G2A: false, A1: true }, expectedOutputs: { Y1: null } },
      { description: "G1B=L, G2B=L (group B enabled): Y5=A5", inputs: { G1B: false, G2B: false, A5: true }, expectedOutputs: { Y5: true } },
      { description: "G1B=H (group B disabled): Y5 high-Z", inputs: { G1B: true, G2B: false, A5: true }, expectedOutputs: { Y5: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS467 Demo",
    description: "Octal buffer with split enables for each half.",
    width: 400,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 100 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 200, config: { switchCount: 4 } },
        { id: "D2", type: "74LS467", x: 180, y: 200 },
        { id: "D3", type: "LED", x: 110, y: 170 },
        { id: "D4", type: "LED", x: 110, y: 210 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "G1A" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "G2A" } },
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
