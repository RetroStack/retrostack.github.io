"use client";

/**
 * 74LS390 - Dual Decade Counter
 * 16-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1CLKA  16: VCC (not simulated)
 * 2: 1CLR   15: 2CLKA
 * 3: 1QA    14: 2CLR
 * 4: 1CLKB  13: 2QA
 * 5: 1QB    12: 2CLKB
 * 6: 1QC    11: 2QB
 * 7: 1QD    10: 2QC
 * 8: GND     9: 2QD
 *
 * Each counter is a divide-by-2 (CLKA->QA) and divide-by-5 (CLKB->QB,QC,QD)
 * Connect QA to CLKB for BCD decade counter (0-9)
 * CLR is active-high asynchronous clear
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
    { name: "1CLKA", slot: -3.5 },
    { name: "1CLR", slot: -2.5 },
    { name: "1QA", slot: -1.5, kind: "output" },
    { name: "1CLKB", slot: -0.5 },
    { name: "1QB", slot: 0.5, kind: "output" },
    { name: "1QC", slot: 1.5, kind: "output" },
    { name: "1QD", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "2CLKA", slot: -3.5 },
    { name: "2CLR", slot: -2.5 },
    { name: "2QA", slot: -1.5, kind: "output" },
    { name: "2CLKB", slot: -0.5 },
    { name: "2QB", slot: 0.5, kind: "output" },
    { name: "2QC", slot: 1.5, kind: "output" },
    { name: "2QD", slot: 2.5, kind: "output" },
  ],
};

function Component74LS390({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS390" sublabel="Dual Decade" />
  );
}

export const IC_74LS390_DEFINITION: DeviceDefinition = {
  displayName: "74LS390",
  description: "Dual Decade Counter (16-pin DIP)",
  isBasic: false,
  category: "74xx-counters",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    qa1: false,
    countB1: 0,
    qa2: false,
    countB2: 0,
    prevClkA1: false,
    prevClkB1: false,
    prevClkA2: false,
    prevClkB2: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let qa1 = (context.state.get("qa1") as boolean) ?? false;
    let countB1 = (context.state.get("countB1") as number) ?? 0;
    let qa2 = (context.state.get("qa2") as boolean) ?? false;
    let countB2 = (context.state.get("countB2") as number) ?? 0;
    const prevClkA1 = context.state.get("prevClkA1") as boolean | undefined;
    const prevClkB1 = context.state.get("prevClkB1") as boolean | undefined;
    const prevClkA2 = context.state.get("prevClkA2") as boolean | undefined;
    const prevClkB2 = context.state.get("prevClkB2") as boolean | undefined;

    const clkA1 = getSingleInput(context.input, "1CLKA");
    const clkB1 = getSingleInput(context.input, "1CLKB");
    const clr1 = getSingleInput(context.input, "1CLR");
    const clkA2 = getSingleInput(context.input, "2CLKA");
    const clkB2 = getSingleInput(context.input, "2CLKB");
    const clr2 = getSingleInput(context.input, "2CLR");

    // Counter 1
    if (clr1 === true) {
      qa1 = false;
      countB1 = 0;
    } else {
      // Divide-by-2 section (CLKA -> QA)
      if (isFallingEdge(prevClkA1, clkA1)) {
        qa1 = !qa1;
      }
      // Divide-by-5 section (CLKB -> QB, QC, QD)
      if (isFallingEdge(prevClkB1, clkB1)) {
        countB1 = countB1 >= 4 ? 0 : countB1 + 1;
      }
    }

    // Counter 2
    if (clr2 === true) {
      qa2 = false;
      countB2 = 0;
    } else {
      // Divide-by-2 section (CLKA -> QA)
      if (isFallingEdge(prevClkA2, clkA2)) {
        qa2 = !qa2;
      }
      // Divide-by-5 section (CLKB -> QB, QC, QD)
      if (isFallingEdge(prevClkB2, clkB2)) {
        countB2 = countB2 >= 4 ? 0 : countB2 + 1;
      }
    }

    return [{
      ticks: 0,
      output: {
        "1QA": qa1,
        "1QB": (countB1 & 1) === 1,
        "1QC": (countB1 & 2) === 2,
        "1QD": (countB1 & 4) === 4,
        "2QA": qa2,
        "2QB": (countB2 & 1) === 1,
        "2QC": (countB2 & 2) === 2,
        "2QD": (countB2 & 4) === 4,
      },
      state: {
        qa1, countB1, qa2, countB2,
        prevClkA1: clkA1, prevClkB1: clkB1,
        prevClkA2: clkA2, prevClkB2: clkB2,
      },
    }];
  },

  Component: Component74LS390,

  testCases: {
    sequences: [
      {
        description: "Divide-by-2: QA toggles on falling edge of CLKA",
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1CLKA": true } },
          { tick: 1, inputs: { "1CLR": false, "1CLKA": false }, expectedOutputs: { "1QA": true } },
          { tick: 2, inputs: { "1CLR": false, "1CLKA": true }, expectedOutputs: { "1QA": true } },
          { tick: 3, inputs: { "1CLR": false, "1CLKA": false }, expectedOutputs: { "1QA": false } },
        ],
      },
      {
        description: "Divide-by-5: QB,QC,QD count 0-4 on falling CLKB",
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1CLKB": true } },
          { tick: 1, inputs: { "1CLR": false, "1CLKB": false }, expectedOutputs: { "1QB": true, "1QC": false, "1QD": false } },
          { tick: 2, inputs: { "1CLR": false, "1CLKB": true } },
          { tick: 3, inputs: { "1CLR": false, "1CLKB": false }, expectedOutputs: { "1QB": false, "1QC": true, "1QD": false } },
        ],
      },
      {
        description: "CLR=H resets all outputs",
        initialState: { qa1: true, countB1: 3, qa2: false, countB2: 0, prevClkA1: false, prevClkB1: false, prevClkA2: false, prevClkB2: false },
        steps: [
          { tick: 0, inputs: { "1CLR": true }, expectedOutputs: { "1QA": false, "1QB": false, "1QC": false, "1QD": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS390 Demo",
    description: "Dual decade counter. Connect QA to CLKB for BCD count.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 100 },
        { id: "D1", type: "FREE_CLOCK", x: 50, y: 60 },
        { id: "D2", type: "74LS390", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 80, y: 150 },
        { id: "D4", type: "LED", x: 80, y: 190 },
        { id: "D5", type: "LED", x: 80, y: 230 },
        { id: "D6", type: "LED", x: 80, y: 270 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CLKA" } },
        { from: { deviceId: "D2", pinName: "1QA" }, to: { deviceId: "D2", pinName: "1CLKB" } },
        { from: { deviceId: "D2", pinName: "1QA" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QB" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QC" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QD" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
