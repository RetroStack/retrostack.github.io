"use client";

/**
 * 74LS684 - 8-Bit Magnitude Comparator
 * 20-pin DIP package
 *
 * Pinout:
 * 1: P0     20: VCC (not simulated)
 * 2: Q0     19: P7
 * 3: P1     18: Q7
 * 4: Q1     17: P=Q
 * 5: P2     16: P>Q
 * 6: Q2     15: P6
 * 7: P3     14: Q6
 * 8: Q3     13: P5
 * 9: P4     12: Q5
 * 10: GND   11: Q4
 *
 * Same as 74LS682 but with different output characteristics
 * P=Q output is active-low (low when P equals Q)
 * P>Q output is active-low (low when P is greater than Q)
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
    { name: "P0", slot: -4.5 },
    { name: "Q0", slot: -3.5 },
    { name: "P1", slot: -2.5 },
    { name: "Q1", slot: -1.5 },
    { name: "P2", slot: -0.5 },
    { name: "Q2", slot: 0.5 },
    { name: "P3", slot: 1.5 },
    { name: "Q3", slot: 2.5 },
    { name: "P4", slot: 3.5 },
  ],
  right: [
    { name: "P7", slot: -4.5 },
    { name: "Q7", slot: -3.5 },
    { name: "PEQ", slot: -2.5, kind: "output" },
    { name: "PGT", slot: -1.5, kind: "output" },
    { name: "P6", slot: -0.5 },
    { name: "Q6", slot: 0.5 },
    { name: "P5", slot: 1.5 },
    { name: "Q5", slot: 2.5 },
    { name: "Q4", slot: 3.5 },
  ],
};

function Component74LS684({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS684" sublabel="8-bit Comp" />
  );
}

export const IC_74LS684_DEFINITION: DeviceDefinition = {
  displayName: "74LS684",
  description: "8-Bit Magnitude Comparator (20-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    let pValue = 0;
    let qValue = 0;

    for (let i = 0; i < 8; i++) {
      if (getSingleInput(context.input, `P${i}`) === true) {
        pValue |= (1 << i);
      }
      if (getSingleInput(context.input, `Q${i}`) === true) {
        qValue |= (1 << i);
      }
    }

    // Active-low outputs
    const peq = pValue === qValue ? false : true;  // Low when equal
    const pgt = pValue > qValue ? false : true;    // Low when P > Q

    return [{
      ticks: 0,
      output: { PEQ: peq, PGT: pgt },
    }];
  },

  Component: Component74LS684,

  testCases: {
    truthTable: [
      { description: "P=Q: PEQ=L (active-low), PGT=H", inputs: { P0: true, Q0: true, P1: false, Q1: false }, expectedOutputs: { PEQ: false, PGT: true } },
      { description: "P>Q: PEQ=H, PGT=L (active-low)", inputs: { P0: true, Q0: false, P1: false, Q1: false }, expectedOutputs: { PEQ: true, PGT: false } },
      { description: "P<Q: PEQ=H, PGT=H", inputs: { P0: false, Q0: true, P1: false, Q1: false }, expectedOutputs: { PEQ: true, PGT: true } },
    ],
  },

  showcaseSchematic: {
    title: "74LS684 Demo",
    description: "8-bit magnitude comparator with P=Q and P>Q outputs.",
    width: 400,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 4 } },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 280, config: { switchCount: 4 } },
        { id: "D2", type: "74LS684", x: 180, y: 200 },
        { id: "D3", type: "LED", x: 320, y: 160 },
        { id: "D4", type: "LED", x: 320, y: 190 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D2", pinName: "P0" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D2", pinName: "P1" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D2", pinName: "P2" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D2", pinName: "P3" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D2", pinName: "Q0" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D2", pinName: "Q1" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D2", pinName: "Q2" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D2", pinName: "Q3" } },
        { from: { deviceId: "D2", pinName: "PEQ" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "PGT" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
