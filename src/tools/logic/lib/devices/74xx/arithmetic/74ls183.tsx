"use client";

/**
 * 74LS183 - Dual Carry-Save Full Adder
 * 14-pin DIP package
 *
 * Pinout:
 * 1: 1X     14: VCC (not simulated)
 * 2: 1P     13: 2X
 * 3: 1CN    12: 2P
 * 4: 1Y     11: 2CN
 * 5: 1S     10: 2Y
 * 6: 1C      9: 2S
 * 7: GND     8: 2C
 *
 * Two independent full adders
 * X, Y = Data inputs
 * CN = Carry input (active-low)
 * P = Propagate output (P = X XOR Y)
 * S = Sum output
 * C = Carry output (active-low)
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
    { name: "1X", slot: -3 },
    { name: "1P", slot: -2, kind: "output" },
    { name: "1CN", slot: -1 },
    { name: "1Y", slot: 0 },
    { name: "1S", slot: 1, kind: "output" },
    { name: "1C", slot: 2, kind: "output" },
  ],
  right: [
    { name: "2X", slot: -3 },
    { name: "2P", slot: -2, kind: "output" },
    { name: "2CN", slot: -1 },
    { name: "2Y", slot: 0 },
    { name: "2S", slot: 1, kind: "output" },
    { name: "2C", slot: 2, kind: "output" },
  ],
};

function Component74LS183({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS183" sublabel="Dual CSA" />
  );
}

export const IC_74LS183_DEFINITION: DeviceDefinition = {
  displayName: "74LS183",
  description: "Dual Carry-Save Full Adder (14-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    // Adder 1
    const x1 = getSingleInput(context.input, "1X") === true;
    const y1 = getSingleInput(context.input, "1Y") === true;
    const cn1 = getSingleInput(context.input, "1CN") !== true; // Active-low carry in

    const p1 = x1 !== y1; // XOR for propagate
    const sum1 = (x1 ? 1 : 0) + (y1 ? 1 : 0) + (cn1 ? 1 : 0);
    const s1 = (sum1 & 1) !== 0;
    const c1 = sum1 >= 2; // Carry generated, output is active-low

    // Adder 2
    const x2 = getSingleInput(context.input, "2X") === true;
    const y2 = getSingleInput(context.input, "2Y") === true;
    const cn2 = getSingleInput(context.input, "2CN") !== true; // Active-low carry in

    const p2 = x2 !== y2; // XOR for propagate
    const sum2 = (x2 ? 1 : 0) + (y2 ? 1 : 0) + (cn2 ? 1 : 0);
    const s2 = (sum2 & 1) !== 0;
    const c2 = sum2 >= 2; // Carry generated, output is active-low

    return [{
      ticks: 0,
      output: {
        "1P": p1,
        "1S": s1,
        "1C": !c1, // Active-low output
        "2P": p2,
        "2S": s2,
        "2C": !c2, // Active-low output
      },
    }];
  },

  Component: Component74LS183,

  testCases: {
    truthTable: [
      { description: "Adder 1: 0+0+0=0,C=0", inputs: { "1X": false, "1Y": false, "1CN": true }, expectedOutputs: { "1S": false, "1C": true, "1P": false } },
      { description: "Adder 1: 1+0+0=1,C=0", inputs: { "1X": true, "1Y": false, "1CN": true }, expectedOutputs: { "1S": true, "1C": true, "1P": true } },
      { description: "Adder 1: 1+1+0=0,C=1", inputs: { "1X": true, "1Y": true, "1CN": true }, expectedOutputs: { "1S": false, "1C": false, "1P": false } },
      { description: "Adder 1: 1+1+1=1,C=1", inputs: { "1X": true, "1Y": true, "1CN": false }, expectedOutputs: { "1S": true, "1C": false, "1P": false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS183 Demo",
    description: "Dual carry-save full adder.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 60, y: 200 },
        { id: "D2", type: "74LS183", x: 180, y: 150 },
        { id: "D3", type: "LED", x: 100, y: 170 },
        { id: "D4", type: "LED", x: 100, y: 200 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1X" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CN" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1Y" } },
        { from: { deviceId: "D2", pinName: "1S" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1C" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
