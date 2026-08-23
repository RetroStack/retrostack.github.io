"use client";

/**
 * 74LS92 - Divide-by-12 Counter
 * 14-pin DIP package
 *
 * Pinout:
 * 1: CLKB   14: VCC (not simulated)
 * 2: NC     13: NC
 * 3: NC     12: QA
 * 4: NC     11: QD
 * 5: VCC    10: GND
 * 6: R01     9: QB
 * 7: R02     8: QC
 *
 * Note: Pin 5 is VCC, Pin 10 is GND in this package
 * CLKA input is actually pin 14 (shared with VCC in original)
 * Divide-by-2 (CLKA->QA) and divide-by-6 (CLKB->QB,QC,QD)
 * Connect QA to CLKB for divide-by-12
 * R01 and R02 are reset inputs (both high = reset)
 *
 * Simplified: Using CLKA and CLKB as separate clock inputs
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isFallingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "CLKB", slot: -3 },
    { name: "CLKA", slot: -1 },
    { name: "R01", slot: 1 },
    { name: "R02", slot: 2 },
  ],
  right: [
    { name: "QA", slot: -3, kind: "output" },
    { name: "QD", slot: -2, kind: "output" },
    { name: "QB", slot: 0, kind: "output" },
    { name: "QC", slot: 1, kind: "output" },
  ],
};

function Component74LS92({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS92" sublabel="Div-by-12" />
  );
}

export const IC_74LS92_DEFINITION: DeviceDefinition = {
  displayName: "74LS92",
  description: "Divide-by-12 Counter (14-pin DIP)",
  isBasic: false,
  category: "74xx-counters",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    qa: false,
    countB: 0,
    prevClkA: false,
    prevClkB: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let qa = (context.state.get("qa") as boolean) ?? false;
    let countB = (context.state.get("countB") as number) ?? 0;
    const prevClkA = context.state.get("prevClkA") as boolean | undefined;
    const prevClkB = context.state.get("prevClkB") as boolean | undefined;

    const clkA = getSingleInput(context.input, "CLKA");
    const clkB = getSingleInput(context.input, "CLKB");
    const r01 = getSingleInput(context.input, "R01");
    const r02 = getSingleInput(context.input, "R02");

    // Reset when both R01 and R02 are high
    if (r01 === true && r02 === true) {
      qa = false;
      countB = 0;
    } else {
      // Divide-by-2 section (CLKA -> QA)
      if (isFallingEdge(prevClkA, clkA)) {
        qa = !qa;
      }
      // Divide-by-6 section (CLKB -> QB, QC, QD)
      if (isFallingEdge(prevClkB, clkB)) {
        countB = countB >= 5 ? 0 : countB + 1;
      }
    }

    return [{
      ticks: 0,
      output: {
        QA: qa,
        QB: (countB & 1) === 1,
        QC: (countB & 2) === 2,
        QD: (countB & 4) === 4,
      },
      state: { qa, countB, prevClkA: clkA, prevClkB: clkB },
    }];
  },

  Component: Component74LS92,

  testCases: {
    sequences: [
      {
        description: "Reset when R01 and R02 are high",
        initialState: { qa: true, countB: 5, prevClkA: true, prevClkB: true },
        steps: [
          { tick: 0, inputs: { R01: true, R02: true, CLKA: true, CLKB: true }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Divide-by-2 on CLKA falling edge",
        initialState: { qa: false, countB: 0, prevClkA: true, prevClkB: true },
        steps: [
          { tick: 0, inputs: { R01: false, R02: false, CLKA: false, CLKB: true }, expectedOutputs: { QA: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS92 Demo",
    description: "Divide-by-12 counter. Connect QA to CLKB for full division.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 180 },
        { id: "D1", type: "FREE_CLOCK", x: 50, y: 100 },
        { id: "D2", type: "74LS92", x: 180, y: 140 },
        { id: "D3", type: "LED", x: 300, y: 80 },
        { id: "D4", type: "LED", x: 300, y: 120 },
        { id: "D5", type: "LED", x: 300, y: 160 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "R01" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "R02" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLKA" } },
        { from: { deviceId: "D2", pinName: "QA" }, to: { deviceId: "D2", pinName: "CLKB" } },
        { from: { deviceId: "D2", pinName: "QA" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QB" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QC" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
