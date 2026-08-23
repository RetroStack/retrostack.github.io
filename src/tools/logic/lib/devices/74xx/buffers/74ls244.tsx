"use client";

/**
 * 74LS244 - Octal Buffer with Tri-State Outputs
 * 20-pin DIP package (real IC pinout)
 * Two groups of 4 buffers with separate enables
 *
 * Pinout:
 * 1: 1G     20: VCC (not simulated)
 * 2: 1A1    19: 2G
 * 3: 2Y4    18: 1Y1
 * 4: 1A2    17: 2A4
 * 5: 2Y3    16: 1Y2
 * 6: 1A3    15: 2A3
 * 7: 2Y2    14: 1Y3
 * 8: 1A4    13: 2A2
 * 9: 2Y1    12: 1Y4
 * 10: GND   11: 2A1
 *
 * 1G controls 1A1-1A4 -> 1Y1-1Y4
 * 2G controls 2A1-2A4 -> 2Y1-2Y4
 * Both enables are active-low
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
    { name: "1G", slot: -4.5 },
    { name: "1A1", slot: -3.5 },
    { name: "2Y4", slot: -2.5, kind: "output" },
    { name: "1A2", slot: -1.5 },
    { name: "2Y3", slot: -0.5, kind: "output" },
    { name: "1A3", slot: 0.5 },
    { name: "2Y2", slot: 1.5, kind: "output" },
    { name: "1A4", slot: 2.5 },
    { name: "2Y1", slot: 3.5, kind: "output" },
  ],
  right: [
    { name: "2G", slot: -4.5 },
    { name: "1Y1", slot: -3.5, kind: "output" },
    { name: "2A4", slot: -2.5 },
    { name: "1Y2", slot: -1.5, kind: "output" },
    { name: "2A3", slot: -0.5 },
    { name: "1Y3", slot: 0.5, kind: "output" },
    { name: "2A2", slot: 1.5 },
    { name: "1Y4", slot: 2.5, kind: "output" },
    { name: "2A1", slot: 3.5 },
  ],
};

function Component74LS244({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS244" sublabel="Octal Buffer" />
  );
}

export const IC_74LS244_DEFINITION: DeviceDefinition = {
  displayName: "74LS244",
  description: "Octal Buffer with Tri-State Outputs (20-pin DIP)",
  isBasic: false,
  category: "74xx-buffers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g1 = getSingleInput(context.input, "1G");
    const g2 = getSingleInput(context.input, "2G");

    const output: Record<string, LogicValue> = {};

    // Group 1: 1A -> 1Y (controlled by 1G, active-low)
    for (let i = 1; i <= 4; i++) {
      if (g1 === false) {
        output[`1Y${i}`] = getSingleInput(context.input, `1A${i}`);
      } else {
        output[`1Y${i}`] = null; // High-Z
      }
    }

    // Group 2: 2A -> 2Y (controlled by 2G, active-low)
    for (let i = 1; i <= 4; i++) {
      if (g2 === false) {
        output[`2Y${i}`] = getSingleInput(context.input, `2A${i}`);
      } else {
        output[`2Y${i}`] = null; // High-Z
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS244,

  testCases: {
    truthTable: [
      { description: "Group 1 enabled (1G=L): buffers A to Y", inputs: { "1G": false, "1A1": true, "1A2": false, "1A3": true, "1A4": false }, expectedOutputs: { "1Y1": true, "1Y2": false, "1Y3": true, "1Y4": false } },
      { description: "Group 1 disabled (1G=H): outputs high-Z", inputs: { "1G": true, "1A1": true, "1A2": true }, expectedOutputs: { "1Y1": null, "1Y2": null, "1Y3": null, "1Y4": null } },
      { description: "Group 2 enabled (2G=L): buffers A to Y", inputs: { "2G": false, "2A1": false, "2A2": true, "2A3": false, "2A4": true }, expectedOutputs: { "2Y1": false, "2Y2": true, "2Y3": false, "2Y4": true } },
      { description: "Group 2 disabled (2G=H): outputs high-Z", inputs: { "2G": true, "2A1": true }, expectedOutputs: { "2Y1": null, "2Y2": null, "2Y3": null, "2Y4": null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS244 Demo",
    description: "Octal buffer. 1G/2G enable groups of 4 buffers (active-low).",
    width: 450,
    height: 450,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 60 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 170, config: { switchCount: 4 } },
        { id: "D2", type: "74LS244", x: 200, y: 200 },
        { id: "D3", type: "LED", x: 340, y: 130 },
        { id: "D4", type: "LED", x: 340, y: 170 },
        { id: "D5", type: "LED", x: 340, y: 210 },
        { id: "D6", type: "LED", x: 340, y: 270 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1G" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "1A1" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "1A2" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "1A3" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "1A4" } },
        { from: { deviceId: "D2", pinName: "1Y1" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Y2" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Y3" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Y4" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
