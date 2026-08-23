"use client";

/**
 * 74LS368 - Hex Inverting Buffer with Tri-State Outputs (4+2 Enables)
 * 16-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1G     16: VCC (not simulated)
 * 2: 1A1    15: 2G
 * 3: 1Y1    14: 2A1
 * 4: 1A2    13: 2Y1
 * 5: 1Y2    12: 2A2
 * 6: 1A3    11: 2Y2
 * 7: 1Y3    10: 1A4
 * 8: GND     9: 1Y4
 *
 * 1G controls inverters 1A1-1A4 to 1Y1-1Y4 (4 inverters)
 * 2G controls inverters 2A1-2A2 to 2Y1-2Y2 (2 inverters)
 * Enable is active-low
 * When enabled: Y = NOT(A) (inverting)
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
    { name: "1G", slot: -3.5 },
    { name: "1A1", slot: -2.5 },
    { name: "1Y1", slot: -1.5, kind: "output" },
    { name: "1A2", slot: -0.5 },
    { name: "1Y2", slot: 0.5, kind: "output" },
    { name: "1A3", slot: 1.5 },
    { name: "1Y3", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "2G", slot: -3.5 },
    { name: "2A1", slot: -2.5 },
    { name: "2Y1", slot: -1.5, kind: "output" },
    { name: "2A2", slot: -0.5 },
    { name: "2Y2", slot: 0.5, kind: "output" },
    { name: "1A4", slot: 1.5 },
    { name: "1Y4", slot: 2.5, kind: "output" },
  ],
};

function Component74LS368({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS368" sublabel="Hex Inv 4+2" />
  );
}

export const IC_74LS368_DEFINITION: DeviceDefinition = {
  displayName: "74LS368",
  description: "Hex Inverting Buffer with Tri-State (4+2 Enables) (16-pin DIP)",
  isBasic: false,
  category: "74xx-buffers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g1 = getSingleInput(context.input, "1G");
    const g2 = getSingleInput(context.input, "2G");

    const output: Record<string, LogicValue> = {};

    // Group 1: 1A1-1A4 controlled by 1G (active-low)
    const enable1 = g1 === false;
    for (let i = 1; i <= 4; i++) {
      if (enable1) {
        const a = getSingleInput(context.input, `1A${i}`);
        output[`1Y${i}`] = a === true ? false : true; // Inverted
      } else {
        output[`1Y${i}`] = null; // High-Z
      }
    }

    // Group 2: 2A1-2A2 controlled by 2G (active-low)
    const enable2 = g2 === false;
    for (let i = 1; i <= 2; i++) {
      if (enable2) {
        const a = getSingleInput(context.input, `2A${i}`);
        output[`2Y${i}`] = a === true ? false : true; // Inverted
      } else {
        output[`2Y${i}`] = null; // High-Z
      }
    }

    return [{ ticks: 0, output }];
  },

  Component: Component74LS368,

  testCases: {
    truthTable: [
      { description: "1G=L (enabled): 1Y1=NOT(1A1)", inputs: { "1G": false, "1A1": true }, expectedOutputs: { "1Y1": false } },
      { description: "1G=L (enabled): 1Y1=NOT(1A1=L)=H", inputs: { "1G": false, "1A1": false }, expectedOutputs: { "1Y1": true } },
      { description: "1G=H (disabled): 1Y1 high-Z", inputs: { "1G": true, "1A1": true }, expectedOutputs: { "1Y1": null } },
      { description: "2G=L (enabled): 2Y1=NOT(2A1)", inputs: { "2G": false, "2A1": true }, expectedOutputs: { "2Y1": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS368 Demo",
    description: "Hex inverting buffer with separate enables for 4+2.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 80 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 130, config: { switchCount: 2 } },
        { id: "D2", type: "74LS368", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 80, y: 160 },
        { id: "D4", type: "LED", x: 80, y: 200 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1G" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "1A1" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "1A2" } },
        { from: { deviceId: "D2", pinName: "1Y1" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Y2" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
