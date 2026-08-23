"use client";

/**
 * 74LS688 - 8-Bit Identity Comparator
 * 20-pin DIP package (real IC pinout)
 * Compares two 8-bit words for equality
 *
 * Pinout:
 * 1: G      20: VCC (not simulated)
 * 2: P0     19: Q0
 * 3: P1     18: Q1
 * 4: P2     17: Q2
 * 5: P3     16: Q3
 * 6: P4     15: Q4
 * 7: P5     14: Q5
 * 8: P6     13: Q6
 * 9: P7     12: Q7
 * 10: GND   11: P=Q
 *
 * G = Enable (active-low)
 * P0-P7, Q0-Q7 = Data inputs
 * P=Q = Output (active-low when P equals Q and G is low)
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
    { name: "G", slot: -4.5 },
    { name: "P0", slot: -3.5 },
    { name: "P1", slot: -2.5 },
    { name: "P2", slot: -1.5 },
    { name: "P3", slot: -0.5 },
    { name: "P4", slot: 0.5 },
    { name: "P5", slot: 1.5 },
    { name: "P6", slot: 2.5 },
    { name: "P7", slot: 3.5 },
  ],
  right: [
    { name: "Q0", slot: -4.5 },
    { name: "Q1", slot: -3.5 },
    { name: "Q2", slot: -2.5 },
    { name: "Q3", slot: -1.5 },
    { name: "Q4", slot: -0.5 },
    { name: "Q5", slot: 0.5 },
    { name: "Q6", slot: 1.5 },
    { name: "Q7", slot: 2.5 },
    { name: "P=Q", slot: 3.5, kind: "output" },
  ],
};

function Component74LS688({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS688" sublabel="8-bit Comp" />
  );
}

export const IC_74LS688_DEFINITION: DeviceDefinition = {
  displayName: "74LS688",
  description: "8-Bit Identity Comparator (20-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g = getSingleInput(context.input, "G");

    if (g === true) {
      // Disabled - output is HIGH
      return [{ ticks: 0, output: { "P=Q": true } }];
    }

    // Compare all 8 bits
    let equal = true;
    for (let i = 0; i < 8; i++) {
      const p = getSingleInput(context.input, `P${i}`);
      const q = getSingleInput(context.input, `Q${i}`);
      if ((p === true) !== (q === true)) {
        equal = false;
        break;
      }
    }

    // Output is active-low: LOW when equal
    return [{ ticks: 0, output: { "P=Q": !equal } }];
  },

  Component: Component74LS688,

  testCases: {
    truthTable: [
      { description: "G=L, P=Q: output P=Q=L (active-low)", inputs: { G: false, P0: true, Q0: true, P1: false, Q1: false }, expectedOutputs: { "P=Q": false } },
      { description: "G=L, P!=Q: output P=Q=H", inputs: { G: false, P0: true, Q0: false, P1: false, Q1: false }, expectedOutputs: { "P=Q": true } },
      { description: "G=H (disabled): output=H regardless of inputs", inputs: { G: true, P0: true, Q0: true }, expectedOutputs: { "P=Q": true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS688 Demo",
    description: "8-bit identity comparator. P=Q goes LOW when P equals Q.",
    width: 450,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 80 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 4 } },
        { id: "D2", type: "DIP_SWITCH", x: 350, y: 100, config: { switchCount: 4 } },
        { id: "D3", type: "74LS688", x: 200, y: 200 },
        { id: "D4", type: "LED", x: 340, y: 280 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "G" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D3", pinName: "P0" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D3", pinName: "P1" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D3", pinName: "P2" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D3", pinName: "P3" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "Q0" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "Q1" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "Q2" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "Q3" } },
        { from: { deviceId: "D3", pinName: "P=Q" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
