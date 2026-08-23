"use client";

/**
 * 74LS353 - Dual 4-to-1 Data Selector with Tri-State Inverted Outputs
 * 16-pin DIP package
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
 * G = Output enable (active-low)
 * A, B = Select inputs
 * C0-C3 = Data inputs
 * Y = Inverted output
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

function Component74LS353({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS353" sublabel="Dual 4-1 Mux" />
  );
}

export const IC_74LS353_DEFINITION: DeviceDefinition = {
  displayName: "74LS353",
  description: "Dual 4-to-1 Data Selector Tri-State Inverted (16-pin DIP)",
  isBasic: false,
  category: "74xx-mux",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g1 = getSingleInput(context.input, "1G");
    const g2 = getSingleInput(context.input, "2G");
    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const select = b + a;

    let y1: LogicValue = null;
    let y2: LogicValue = null;

    // Mux 1
    if (g1 === false) {
      const inputs1 = ["1C0", "1C1", "1C2", "1C3"];
      const selected1 = getSingleInput(context.input, inputs1[select]);
      y1 = !(selected1 === true); // Inverted output
    }

    // Mux 2
    if (g2 === false) {
      const inputs2 = ["2C0", "2C1", "2C2", "2C3"];
      const selected2 = getSingleInput(context.input, inputs2[select]);
      y2 = !(selected2 === true); // Inverted output
    }

    return [{
      ticks: 0,
      output: { "1Y": y1, "2Y": y2 },
    }];
  },

  Component: Component74LS353,

  testCases: {
    truthTable: [
      { description: "1G=L, select 1C0 (A=0,B=0): 1Y=NOT(1C0)", inputs: { "1G": false, A: false, B: false, "1C0": true }, expectedOutputs: { "1Y": false } },
      { description: "1G=L, select 1C2 (A=0,B=1): 1Y=NOT(1C2)", inputs: { "1G": false, A: false, B: true, "1C2": false }, expectedOutputs: { "1Y": true } },
      { description: "1G=H (disabled): 1Y=high-Z", inputs: { "1G": true, A: false, B: false, "1C0": true }, expectedOutputs: { "1Y": null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS353 Demo",
    description: "Dual 4-to-1 data selector with tri-state inverted outputs.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 100 },
        { id: "D1", type: "DIP_SWITCH", x: 320, y: 150, config: { switchCount: 2 } },
        { id: "D2", type: "VCC", x: 50, y: 180 },
        { id: "D3", type: "74LS353", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 90, y: 250 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1G" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D3", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1C0" } },
        { from: { deviceId: "D3", pinName: "1Y" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
