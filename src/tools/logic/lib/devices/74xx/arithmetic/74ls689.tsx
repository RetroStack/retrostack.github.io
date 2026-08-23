"use client";

/**
 * 74LS689 - 8-Bit Identity Comparator (Open Collector)
 * 20-pin DIP package
 *
 * Similar to 74LS688 but with open collector output
 * P=Q output is open collector (pulls low when P equals Q)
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
    { name: "Q0", slot: -2.5 },
    { name: "P1", slot: -1.5 },
    { name: "Q1", slot: -0.5 },
    { name: "P2", slot: 0.5 },
    { name: "Q2", slot: 1.5 },
    { name: "P3", slot: 2.5 },
    { name: "Q3", slot: 3.5 },
  ],
  right: [
    { name: "PEQ", slot: -4.5, kind: "output", openCollector: true },
    { name: "P7", slot: -3.5 },
    { name: "Q7", slot: -2.5 },
    { name: "P6", slot: -1.5 },
    { name: "Q6", slot: -0.5 },
    { name: "P5", slot: 0.5 },
    { name: "Q5", slot: 1.5 },
    { name: "P4", slot: 2.5 },
    { name: "Q4", slot: 3.5 },
  ],
};

function Component74LS689({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS689" sublabel="8-bit Eq OC" />
  );
}

export const IC_74LS689_DEFINITION: DeviceDefinition = {
  displayName: "74LS689",
  description: "8-Bit Identity Comparator Open Collector (20-pin DIP)",
  isBasic: false,
  category: "74xx-arithmetic",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const g = getSingleInput(context.input, "G");

    // Enable is active-low
    if (g !== false) {
      return [{
        ticks: 0,
        output: { PEQ: null },
      }];
    }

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

    // Open collector: pull low when equal, high-Z otherwise
    const peq = pValue === qValue ? false : null;

    return [{
      ticks: 0,
      output: { PEQ: peq },
    }];
  },

  Component: Component74LS689,

  testCases: {
    truthTable: [
      { description: "G=L, P=Q: PEQ pulls low (OC)", inputs: { G: false, P0: true, Q0: true, P1: false, Q1: false }, expectedOutputs: { PEQ: false } },
      { description: "G=L, P!=Q: PEQ floats (OC high-Z)", inputs: { G: false, P0: true, Q0: false, P1: false, Q1: false }, expectedOutputs: { PEQ: null } },
      { description: "G=H (disabled): PEQ floats (OC high-Z)", inputs: { G: true, P0: true, Q0: true }, expectedOutputs: { PEQ: null } },
    ],
  },

  showcaseSchematic: {
    title: "74LS689 Demo",
    description: "8-bit identity comparator with open collector output.",
    width: 400,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 100 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 180, config: { switchCount: 4 } },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 280, config: { switchCount: 4 } },
        { id: "D3", type: "74LS689", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 320, y: 120 },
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
        { from: { deviceId: "D3", pinName: "PEQ" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
