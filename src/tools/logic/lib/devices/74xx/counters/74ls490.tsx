"use client";

/**
 * 74LS490 - Dual Decade Counter
 * 16-pin DIP package
 *
 * Pinout:
 * 1: 1CPA   16: VCC (not simulated)
 * 2: 1MR1   15: 2CPA
 * 3: 1MR2   14: 2MR1
 * 4: 1QD    13: 2MR2
 * 5: 1QA    12: 2QD
 * 6: 1QB    11: 2QA
 * 7: 1QC    10: 2QB
 * 8: GND     9: 2QC
 *
 * Two independent decade (BCD) counters
 * CPA = Clock input (negative-edge triggered)
 * MR1, MR2 = Master Reset (both must be high to reset)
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
  pinCount: 16,
  left: [
    { name: "1CPA", slot: -3.5 },
    { name: "1MR1", slot: -2.5 },
    { name: "1MR2", slot: -1.5 },
    { name: "1QD", slot: -0.5, kind: "output" },
    { name: "1QA", slot: 0.5, kind: "output" },
    { name: "1QB", slot: 1.5, kind: "output" },
    { name: "1QC", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "2CPA", slot: -3.5 },
    { name: "2MR1", slot: -2.5 },
    { name: "2MR2", slot: -1.5 },
    { name: "2QD", slot: -0.5, kind: "output" },
    { name: "2QA", slot: 0.5, kind: "output" },
    { name: "2QB", slot: 1.5, kind: "output" },
    { name: "2QC", slot: 2.5, kind: "output" },
  ],
};

function Component74LS490({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS490" sublabel="Dual Dec Ctr" />
  );
}

export const IC_74LS490_DEFINITION: DeviceDefinition = {
  displayName: "74LS490",
  description: "Dual Decade Counter (16-pin DIP)",
  isBasic: false,
  category: "74xx-counters",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    count1: 0,
    count2: 0,
    prevClk1: false,
    prevClk2: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let count1 = (context.state.get("count1") as number) ?? 0;
    let count2 = (context.state.get("count2") as number) ?? 0;
    const prevClk1 = context.state.get("prevClk1") as boolean | undefined;
    const prevClk2 = context.state.get("prevClk2") as boolean | undefined;

    const clk1 = getSingleInput(context.input, "1CPA");
    const clk2 = getSingleInput(context.input, "2CPA");
    const mr1_1 = getSingleInput(context.input, "1MR1");
    const mr1_2 = getSingleInput(context.input, "1MR2");
    const mr2_1 = getSingleInput(context.input, "2MR1");
    const mr2_2 = getSingleInput(context.input, "2MR2");

    // Master reset for counter 1 (both MR1 and MR2 must be high)
    if (mr1_1 === true && mr1_2 === true) {
      count1 = 0;
    } else if (isFallingEdge(prevClk1, clk1)) {
      count1 = count1 >= 9 ? 0 : count1 + 1;
    }

    // Master reset for counter 2 (both MR1 and MR2 must be high)
    if (mr2_1 === true && mr2_2 === true) {
      count2 = 0;
    } else if (isFallingEdge(prevClk2, clk2)) {
      count2 = count2 >= 9 ? 0 : count2 + 1;
    }

    return [{
      ticks: 0,
      output: {
        "1QA": (count1 & 1) !== 0,
        "1QB": (count1 & 2) !== 0,
        "1QC": (count1 & 4) !== 0,
        "1QD": (count1 & 8) !== 0,
        "2QA": (count2 & 1) !== 0,
        "2QB": (count2 & 2) !== 0,
        "2QC": (count2 & 4) !== 0,
        "2QD": (count2 & 8) !== 0,
      },
      state: { count1, count2, prevClk1: clk1, prevClk2: clk2 },
    }];
  },

  Component: Component74LS490,

  testCases: {
    sequences: [
      {
        description: "Counts on falling edge of 1CPA (BCD 0-9)",
        steps: [
          { tick: 0, inputs: { "1MR1": false, "1CPA": true }, expectedOutputs: { "1QA": false, "1QB": false, "1QC": false, "1QD": false } },
          { tick: 1, inputs: { "1MR1": false, "1CPA": false }, expectedOutputs: { "1QA": true, "1QB": false, "1QC": false, "1QD": false } },
          { tick: 2, inputs: { "1MR1": false, "1CPA": true } },
          { tick: 3, inputs: { "1MR1": false, "1CPA": false }, expectedOutputs: { "1QA": false, "1QB": true, "1QC": false, "1QD": false } },
        ],
      },
      {
        description: "MR1=H and MR2=H resets counter",
        initialState: { count1: 5, count2: 0, prevClk1: false, prevClk2: false },
        steps: [
          { tick: 0, inputs: { "1MR1": true, "1MR2": true }, expectedOutputs: { "1QA": false, "1QB": false, "1QC": false, "1QD": false } },
        ],
      },
      {
        description: "Only one MR high does not reset",
        initialState: { count1: 5, count2: 0, prevClk1: false, prevClk2: false },
        steps: [
          { tick: 0, inputs: { "1MR1": true, "1MR2": false }, expectedOutputs: { "1QA": true, "1QB": false, "1QC": true, "1QD": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS490 Demo",
    description: "Dual decade counter with independent resets.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 140 },
        { id: "D1", type: "FREE_CLOCK", x: 50, y: 100 },
        { id: "D2", type: "74LS490", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 100, y: 200 },
        { id: "D4", type: "LED", x: 100, y: 230 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1MR1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1MR2" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CPA" } },
        { from: { deviceId: "D2", pinName: "1QA" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QB" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
