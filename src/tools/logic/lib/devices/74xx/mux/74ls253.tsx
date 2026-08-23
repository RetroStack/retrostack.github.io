"use client";

/**
 * 74LS253 - Dual 4-to-1 Data Selector/Multiplexer with Tri-State
 * 16-pin DIP package (real IC pinout)
 * Two 4-to-1 muxes with common select and separate enables
 *
 * Pinout:
 * 1: 1G     16: VCC (not simulated)
 * 2: B      15: 2G
 * 3: 1C3    14: A
 * 4: 1C2    13: 2C3
 * 5: 1C1    12: 2C2
 * 6: 1C0    11: 2C1
 * 7: 1Y     10: 2C0
 * 8: GND     9: 2Y
 *
 * A, B = Select inputs
 * 1G, 2G = Output enables (active-low)
 * When G is high, output is high-Z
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
    { name: "B", slot: -2.5 },
    { name: "1C3", slot: -1.5 },
    { name: "1C2", slot: -0.5 },
    { name: "1C1", slot: 0.5 },
    { name: "1C0", slot: 1.5 },
    { name: "1Y", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "2G", slot: -3.5 },
    { name: "A", slot: -2.5 },
    { name: "2C3", slot: -1.5 },
    { name: "2C2", slot: -0.5 },
    { name: "2C1", slot: 0.5 },
    { name: "2C0", slot: 1.5 },
    { name: "2Y", slot: 2.5, kind: "output" },
  ],
};

function Component74LS253({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS253" sublabel="Dual 4-to-1" />
  );
}

export const IC_74LS253_DEFINITION: DeviceDefinition = {
  displayName: "74LS253",
  description: "Dual 4-to-1 Data Selector with Tri-State (16-pin DIP)",
  isBasic: false,
  category: "74xx-mux",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const aVal = getSingleInput(context.input, "A");
    const bVal = getSingleInput(context.input, "B");
    const g1 = getSingleInput(context.input, "1G");
    const g2 = getSingleInput(context.input, "2G");

    const addr = (bVal === true ? 2 : 0) | (aVal === true ? 1 : 0);

    let y1: LogicValue;
    let y2: LogicValue;

    if (g1 === true) {
      y1 = null;
    } else {
      y1 = getSingleInput(context.input, `1C${addr}`);
    }

    if (g2 === true) {
      y2 = null;
    } else {
      y2 = getSingleInput(context.input, `2C${addr}`);
    }

    return [{ ticks: 0, output: { "1Y": y1, "2Y": y2 } }];
  },

  Component: Component74LS253,

  testCases: {
    truthTable: [
      { description: "1G=L, select 1C0 (A=0,B=0): 1Y=1C0", inputs: { "1G": false, A: false, B: false, "1C0": true }, expectedOutputs: { "1Y": true } },
      { description: "1G=L, select 1C3 (A=1,B=1): 1Y=1C3", inputs: { "1G": false, A: true, B: true, "1C3": false }, expectedOutputs: { "1Y": false } },
      { description: "1G=H (disabled): 1Y high-Z", inputs: { "1G": true, A: false, B: false, "1C0": true }, expectedOutputs: { "1Y": null } },
      { description: "2G=L, select 2C2 (A=0,B=1): 2Y=2C2", inputs: { "2G": false, A: false, B: true, "2C2": true }, expectedOutputs: { "2Y": true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS253 Demo",
    description: "Dual 4-to-1 mux with tri-state. A/B select, separate enables.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 80 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 130, config: { switchCount: 4 } },
        { id: "D2", type: "DIP_SWITCH", x: 320, y: 110, config: { switchCount: 2 } },
        { id: "D3", type: "74LS253", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 80, y: 260 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1G" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D3", pinName: "1C0" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D3", pinName: "1C1" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D3", pinName: "1C2" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D3", pinName: "1C3" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D3", pinName: "1Y" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
