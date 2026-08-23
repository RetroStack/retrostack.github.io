"use client";

/**
 * 74LS393 - Dual 4-Bit Binary Counter
 * 14-pin DIP package (real IC pinout)
 * Two independent 4-bit binary ripple counters
 *
 * Pinout:
 * 1: 1A      14: VCC (not simulated)
 * 2: 1CLR    13: 2A
 * 3: 1QA     12: 2CLR
 * 4: 1QB     11: 2QA
 * 5: 1QC     10: 2QB
 * 6: 1QD      9: 2QC
 * 7: GND      8: 2QD
 *
 * A is clock input (negative-edge triggered)
 * CLR is asynchronous clear (active-high)
 * Counts on falling edge of A
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { isFallingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const BODY_WIDTH = 60;

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "1A", slot: -3 },
    { name: "1CLR", slot: -2 },
    { name: "1QA", slot: -1, kind: "output" },
    { name: "1QB", slot: 0, kind: "output" },
    { name: "1QC", slot: 1, kind: "output" },
    { name: "1QD", slot: 2, kind: "output" },
  ],
  right: [
    { name: "2A", slot: -3 },
    { name: "2CLR", slot: -2 },
    { name: "2QA", slot: -1, kind: "output" },
    { name: "2QB", slot: 0, kind: "output" },
    { name: "2QC", slot: 1, kind: "output" },
    { name: "2QD", slot: 2, kind: "output" },
  ],
};

function Component74LS393({ x, y, mode, context }: DeviceComponentProps) {
  // Get counts for display
  const count1 = context.state.get("count1") as number ?? 0;
  const count2 = context.state.get("count2") as number ?? 0;

  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS393">
      {mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={8} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {count1.toString(16).toUpperCase()}/{count2.toString(16).toUpperCase()}
        </text>
      )}
    </DipPackage>
  );
}

export const IC_74LS393_DEFINITION: DeviceDefinition = {
  displayName: "74LS393",
  description: "Dual 4-Bit Binary Counter (14-pin DIP)",
  isBasic: false,
  category: "74xx-counters",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    count1: 0,
    count2: 0,
    prevA1: false,
    prevA2: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let count1 = (context.state.get("count1") as number) ?? 0;
    let count2 = (context.state.get("count2") as number) ?? 0;
    const prevA1 = context.state.get("prevA1") as LogicValue;
    const prevA2 = context.state.get("prevA2") as LogicValue;

    const a1 = getSingleInput(context.input, "1A");
    const clr1 = getSingleInput(context.input, "1CLR");
    const a2 = getSingleInput(context.input, "2A");
    const clr2 = getSingleInput(context.input, "2CLR");

    // Counter 1: Clear is active-high, counts on falling edge
    if (clr1 === true) {
      count1 = 0;
    } else if (isFallingEdge(prevA1, a1)) {
      count1 = (count1 + 1) & 0xF;
    }

    // Counter 2: Clear is active-high, counts on falling edge
    if (clr2 === true) {
      count2 = 0;
    } else if (isFallingEdge(prevA2, a2)) {
      count2 = (count2 + 1) & 0xF;
    }

    return [{
      ticks: 0,
      output: {
        "1QA": (count1 & 1) === 1,
        "1QB": (count1 & 2) === 2,
        "1QC": (count1 & 4) === 4,
        "1QD": (count1 & 8) === 8,
        "2QA": (count2 & 1) === 1,
        "2QB": (count2 & 2) === 2,
        "2QC": (count2 & 4) === 4,
        "2QD": (count2 & 8) === 8,
      },
      state: {
        count1,
        count2,
        prevA1: a1,
        prevA2: a2,
      },
    }];
  },

  Component: Component74LS393,

  testCases: {
    sequences: [
      {
        description: "Counter 1: counts on falling edge of 1A",
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1A": true }, expectedOutputs: { "1QA": false, "1QB": false, "1QC": false, "1QD": false } },
          { tick: 1, inputs: { "1CLR": false, "1A": false }, expectedOutputs: { "1QA": true, "1QB": false, "1QC": false, "1QD": false } },
          { tick: 2, inputs: { "1CLR": false, "1A": true } },
          { tick: 3, inputs: { "1CLR": false, "1A": false }, expectedOutputs: { "1QA": false, "1QB": true, "1QC": false, "1QD": false } },
        ],
      },
      {
        description: "CLR=H resets counter",
        initialState: { count1: 7, count2: 0, prevA1: false, prevA2: false },
        steps: [
          { tick: 0, inputs: { "1CLR": true }, expectedOutputs: { "1QA": false, "1QB": false, "1QC": false, "1QD": false } },
        ],
      },
      {
        description: "Counter wraps from 15 to 0",
        initialState: { count1: 15, count2: 0, prevA1: true, prevA2: false },
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1A": false }, expectedOutputs: { "1QA": false, "1QB": false, "1QC": false, "1QD": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS393 Demo",
    description: "Dual 4-bit ripple counter. Counts on falling edge of A input.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 100 },
        { id: "D1", type: "FREE_CLOCK", x: 60, y: 60, config: { period: 10 } },
        { id: "D2", type: "74LS393", x: 180, y: 150 },
        { id: "D3", type: "LED", x: 80, y: 100 },
        { id: "D4", type: "LED", x: 80, y: 150 },
        { id: "D5", type: "LED", x: 80, y: 190 },
        { id: "D6", type: "LED", x: 80, y: 230 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1A" } },
        { from: { deviceId: "D2", pinName: "1QA" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QB" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QC" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QD" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
