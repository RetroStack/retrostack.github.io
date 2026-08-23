"use client";

/**
 * 74LS152 - 8-to-1 Data Selector
 * 14-pin DIP package
 *
 * Pinout:
 * 1: D4    14: VCC (not simulated)
 * 2: D3    13: D5
 * 3: D2    12: D6
 * 4: D1    11: D7
 * 5: D0    10: A
 * 6: W      9: B
 * 7: GND    8: C
 *
 * Selects one of 8 data inputs (D0-D7) based on select inputs (A, B, C)
 * W = Inverted output (active-low)
 * No enable pin (always enabled)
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
  pinCount: 14,
  left: [
    { name: "D4", slot: -3 },
    { name: "D3", slot: -2 },
    { name: "D2", slot: -1 },
    { name: "D1", slot: 0 },
    { name: "D0", slot: 1 },
    { name: "W", slot: 2, kind: "output" },
  ],
  right: [
    { name: "D5", slot: -3 },
    { name: "D6", slot: -2 },
    { name: "D7", slot: -1 },
    { name: "A", slot: 0 },
    { name: "B", slot: 1 },
    { name: "C", slot: 2 },
  ],
};

function Component74LS152({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS152" sublabel="8-to-1 Mux" />
  );
}

export const IC_74LS152_DEFINITION: DeviceDefinition = {
  displayName: "74LS152",
  description: "8-to-1 Data Selector (14-pin DIP)",
  isBasic: false,
  category: "74xx-mux",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const select = c + b + a;

    const inputs = ["D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7"];
    const selectedInput = getSingleInput(context.input, inputs[select]);

    // W is inverted output
    const w = !(selectedInput === true);

    return [{
      ticks: 0,
      output: { W: w },
    }];
  },

  Component: Component74LS152,

  testCases: {
    truthTable: [
      { description: "Select=0: D0=H → W=L (inverted)", inputs: { A: false, B: false, C: false, D0: true }, expectedOutputs: { W: false } },
      { description: "Select=0: D0=L → W=H (inverted)", inputs: { A: false, B: false, C: false, D0: false }, expectedOutputs: { W: true } },
      { description: "Select=1: D1=H → W=L", inputs: { A: true, B: false, C: false, D1: true }, expectedOutputs: { W: false } },
      { description: "Select=3: D3=H → W=L", inputs: { A: true, B: true, C: false, D3: true }, expectedOutputs: { W: false } },
      { description: "Select=5: D5=L → W=H", inputs: { A: true, B: false, C: true, D5: false }, expectedOutputs: { W: true } },
      { description: "Select=7: D7=H → W=L", inputs: { A: true, B: true, C: true, D7: true }, expectedOutputs: { W: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS152 Demo",
    description: "8-to-1 data selector with inverted output.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 3 } },
        { id: "D1", type: "VCC", x: 50, y: 180 },
        { id: "D2", type: "74LS152", x: 180, y: 150 },
        { id: "D3", type: "LED", x: 90, y: 210 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D2", pinName: "B" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D2", pinName: "C" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "D0" } },
        { from: { deviceId: "D2", pinName: "W" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
