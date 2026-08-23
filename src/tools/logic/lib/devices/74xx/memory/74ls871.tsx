"use client";

/**
 * 74LS871 - 4-Bit Identity Comparator with Enable
 * 20-pin DIP package
 *
 * Pinout:
 * 1: P0      20: VCC (not simulated)
 * 2: Q0      19: P3
 * 3: P1      18: Q3
 * 4: Q1      17: PEQ
 * 5: P2      16: EN
 * 6: Q2      15: NC
 * 7: NC      14: NC
 * 8: NC      13: NC
 * 9: NC      12: NC
 * 10: GND    11: NC
 *
 * Compares P[3:0] with Q[3:0]
 * PEQ = P equals Q (output)
 * EN = Enable (active-low)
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
  ],
  right: [
    { name: "P3", slot: -4.5 },
    { name: "Q3", slot: -3.5 },
    { name: "PEQ", slot: -2.5, kind: "output" },
    { name: "EN", slot: -1.5 },
  ],
};

function Component74LS871({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS871" sublabel="4-bit ID Cmp" />
  );
}

export const IC_74LS871_DEFINITION: DeviceDefinition = {
  displayName: "74LS871",
  description: "4-Bit Identity Comparator with Enable (20-pin DIP)",
  isBasic: false,
  category: "74xx-memory",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  compute: (context: DeviceContext): ComputeResults => {
    const en = getSingleInput(context.input, "EN");

    // Build P and Q values
    const p = (getSingleInput(context.input, "P0") === true ? 1 : 0) |
              (getSingleInput(context.input, "P1") === true ? 2 : 0) |
              (getSingleInput(context.input, "P2") === true ? 4 : 0) |
              (getSingleInput(context.input, "P3") === true ? 8 : 0);

    const q = (getSingleInput(context.input, "Q0") === true ? 1 : 0) |
              (getSingleInput(context.input, "Q1") === true ? 2 : 0) |
              (getSingleInput(context.input, "Q2") === true ? 4 : 0) |
              (getSingleInput(context.input, "Q3") === true ? 8 : 0);

    // P equals Q when enabled (active-low enable)
    let peq: LogicValue;
    if (en !== true) {
      peq = p === q;
    } else {
      peq = false; // Disabled, output low
    }

    return [{
      ticks: 0,
      output: { PEQ: peq },
    }];
  },

  Component: Component74LS871,

  testCases: {
    truthTable: [
      { description: "EN=L, P=Q: PEQ=H", inputs: { EN: false, P0: true, Q0: true, P1: false, Q1: false }, expectedOutputs: { PEQ: true } },
      { description: "EN=L, P!=Q: PEQ=L", inputs: { EN: false, P0: true, Q0: false, P1: false, Q1: false }, expectedOutputs: { PEQ: false } },
      { description: "EN=H (disabled): PEQ=L", inputs: { EN: true, P0: true, Q0: true }, expectedOutputs: { PEQ: false } },
    ],
  },

  showcaseSchematic: {
    title: "74LS871 Demo",
    description: "4-bit identity comparator with enable.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "GND", x: 300, y: 140 },
        { id: "D2", type: "74LS871", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 320, y: 140 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "P0" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "Q0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "EN" } },
        { from: { deviceId: "D2", pinName: "PEQ" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
};
