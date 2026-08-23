"use client";

/**
 * 74LS153 - Dual 4-to-1 Data Selector/Multiplexer
 * 16-pin DIP package (real IC pinout)
 * 2 independent 4-to-1 multiplexers with common select
 *
 * Pinout:
 * 1: 1G      16: VCC (not simulated)
 * 2: B       15: 2G
 * 3: 1C3     14: A
 * 4: 1C2     13: 2C3
 * 5: 1C1     12: 2C2
 * 6: 1C0     11: 2C1
 * 7: 1Y      10: 2C0
 * 8: GND      9: 2Y
 *
 * A, B are common select inputs (B is MSB)
 * 1G, 2G are strobe/enable (active-low)
 * 1C0-1C3, 2C0-2C3 are data inputs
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

function Component74LS153({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS153" sublabel="Dual 4-1 Mux" />
  );
}

export const IC_74LS153_DEFINITION: DeviceDefinition = {
  displayName: "74LS153",
  description: "Dual 4-to-1 Data Selector/Multiplexer (16-pin DIP)",
  isBasic: false,
  category: "74xx-mux",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");
    const g1 = getSingleInput(context.input, "1G");
    const g2 = getSingleInput(context.input, "2G");

    let y1: LogicValue;
    let y2: LogicValue;

    // Mux 1
    if (g1 === true) {
      // Disabled - output low
      y1 = false;
    } else if (a === undefined || b === undefined || a === null || b === null) {
      y1 = undefined;
    } else {
      const addr = (b === true ? 2 : 0) | (a === true ? 1 : 0);
      y1 = getSingleInput(context.input, `1C${addr}`);
    }

    // Mux 2
    if (g2 === true) {
      y2 = false;
    } else if (a === undefined || b === undefined || a === null || b === null) {
      y2 = undefined;
    } else {
      const addr = (b === true ? 2 : 0) | (a === true ? 1 : 0);
      y2 = getSingleInput(context.input, `2C${addr}`);
    }

    return [{
      ticks: 0,
      output: {
        "1Y": y1,
        "2Y": y2,
      },
    }];
  },

  Component: Component74LS153,

  testCases: {
    truthTable: [
      { description: "Mux1 select C0 (addr=0)", inputs: { "1G": false, A: false, B: false, "1C0": true, "1C1": false }, expectedOutputs: { "1Y": true } },
      { description: "Mux1 select C3 (addr=3)", inputs: { "1G": false, A: true, B: true, "1C3": true, "1C0": false }, expectedOutputs: { "1Y": true } },
      { description: "Mux1 disabled (G=H)", inputs: { "1G": true, A: false, B: false, "1C0": true }, expectedOutputs: { "1Y": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS153 Demo",
    description: "Dual 4-to-1 multiplexer with common select (A, B).",
    width: 450,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 90 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 160, config: { switchCount: 4 } },
        { id: "D2", type: "DIP_SWITCH", x: 300, y: 150, config: { switchCount: 2 } },
        { id: "D3", type: "74LS153", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 80, y: 280 },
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
