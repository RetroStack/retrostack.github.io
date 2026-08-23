"use client";

/**
 * 74LS197 - Presettable Binary Counter/Latch
 * 14-pin DIP package
 *
 * Pinout:
 * 1: CLK1   14: VCC (not simulated)
 * 2: NC     13: CLK2
 * 3: QC     12: QD
 * 4: QB     11: LOAD
 * 5: QA     10: C
 * 6: CLR     9: D
 * 7: GND     8: A/B (shared input for A and B)
 *
 * Divide-by-2 (CLK1->QA) and divide-by-8 (CLK2->QB,QC,QD)
 * Connect QA to CLK2 for divide-by-16
 * CLR is active-low asynchronous clear
 * LOAD is active-low for parallel load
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
    { name: "CLK1", slot: -3 },
    { name: "QC", slot: -1, kind: "output" },
    { name: "QB", slot: 0, kind: "output" },
    { name: "QA", slot: 1, kind: "output" },
    { name: "CLR", slot: 2 },
  ],
  right: [
    { name: "CLK2", slot: -3 },
    { name: "QD", slot: -2, kind: "output" },
    { name: "LOAD", slot: -1 },
    { name: "C", slot: 0 },
    { name: "D", slot: 1 },
    { name: "AB", slot: 2 },
  ],
};

function Component74LS197({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS197" sublabel="Binary Ctr" />
  );
}

export const IC_74LS197_DEFINITION: DeviceDefinition = {
  displayName: "74LS197",
  description: "Presettable Binary Counter/Latch (14-pin DIP)",
  isBasic: false,
  category: "74xx-counters",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    qa: false,
    countB: 0,
    prevClk1: false,
    prevClk2: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let qa = (context.state.get("qa") as boolean) ?? false;
    let countB = (context.state.get("countB") as number) ?? 0;
    const prevClk1 = context.state.get("prevClk1") as boolean | undefined;
    const prevClk2 = context.state.get("prevClk2") as boolean | undefined;

    const clk1 = getSingleInput(context.input, "CLK1");
    const clk2 = getSingleInput(context.input, "CLK2");
    const clr = getSingleInput(context.input, "CLR");
    const load = getSingleInput(context.input, "LOAD");

    // Asynchronous clear
    if (clr === false) {
      qa = false;
      countB = 0;
    } else if (load === false) {
      // Parallel load (active-low)
      const ab = getSingleInput(context.input, "AB") === true;
      const c = getSingleInput(context.input, "C") === true ? 1 : 0;
      const d = getSingleInput(context.input, "D") === true ? 2 : 0;
      qa = ab;
      countB = d + c; // No limit for binary (0-7)
    } else {
      // Count on falling edges
      if (isFallingEdge(prevClk1, clk1)) {
        qa = !qa;
      }
      if (isFallingEdge(prevClk2, clk2)) {
        countB = countB >= 7 ? 0 : countB + 1;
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
      state: { qa, countB, prevClk1: clk1, prevClk2: clk2 },
    }];
  },

  Component: Component74LS197,

  testCases: {
    sequences: [
      {
        description: "QA toggles on CLK1 falling edge",
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: true, CLK1: true, CLK2: true } },
          { tick: 1, inputs: { CLR: true, LOAD: true, CLK1: false, CLK2: true }, expectedOutputs: { QA: true } },
          { tick: 2, inputs: { CLR: true, LOAD: true, CLK1: true, CLK2: true } },
          { tick: 3, inputs: { CLR: true, LOAD: true, CLK1: false, CLK2: true }, expectedOutputs: { QA: false } },
        ],
      },
      {
        description: "CLR (active-low) clears counters",
        initialState: { qa: true, countB: 5, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: true, CLK1: true, CLK2: true }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Parallel load when LOAD=L",
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: false, CLK1: true, CLK2: true, AB: true, C: false, D: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS197 Demo",
    description: "Presettable binary counter. Connect QA to CLK2 for 4-bit count.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 200 },
        { id: "D1", type: "FREE_CLOCK", x: 50, y: 80 },
        { id: "D2", type: "74LS197", x: 180, y: 140 },
        { id: "D3", type: "LED", x: 100, y: 150 },
        { id: "D4", type: "LED", x: 100, y: 130 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "LOAD" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLK1" } },
        { from: { deviceId: "D2", pinName: "QA" }, to: { deviceId: "D2", pinName: "CLK2" } },
        { from: { deviceId: "D2", pinName: "QA" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "QB" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
