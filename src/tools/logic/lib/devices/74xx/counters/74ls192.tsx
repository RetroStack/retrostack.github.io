"use client";

/**
 * 74LS192 - Up/Down BCD Decade Counter with Clear
 * 16-pin DIP package (real IC pinout)
 * Separate up and down clock inputs
 *
 * Pinout:
 * 1: B      16: VCC (not simulated)
 * 2: QB     15: A
 * 3: QA     14: CLR
 * 4: DOWN   13: BO (Borrow Out)
 * 5: UP     12: CO (Carry Out)
 * 6: QC     11: LOAD
 * 7: QD     10: C
 * 8: GND     9: D
 *
 * UP = Count up clock (positive-edge)
 * DOWN = Count down clock (positive-edge)
 * LOAD = Async parallel load (active-low)
 * CLR = Async clear (active-high)
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { UP_DOWN_DECADE_DOWN, UP_DOWN_DECADE_UP, isQ0AndQ3 } from "@/tools/logic/lib/devices/shared/decade-states";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { isRisingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const BODY_WIDTH = 60;

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "B", slot: -3.5 },
    { name: "QB", slot: -2.5, kind: "output" },
    { name: "QA", slot: -1.5, kind: "output" },
    { name: "DOWN", slot: -0.5 },
    { name: "UP", slot: 0.5 },
    { name: "QC", slot: 1.5, kind: "output" },
    { name: "QD", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "A", slot: -3.5 },
    { name: "CLR", slot: -2.5 },
    { name: "BO", slot: -1.5, kind: "output" },
    { name: "CO", slot: -0.5, kind: "output" },
    { name: "LOAD", slot: 0.5 },
    { name: "C", slot: 1.5 },
    { name: "D", slot: 2.5 },
  ],
};

export const IC_74LS192_DEFINITION = defineDipDevice({
  displayName: "74LS192",
  description: "Up/Down BCD Decade Counter (16-pin DIP)",
  category: "74xx-counters",
  table: PIN_TABLE,

  getInitialState: () => ({ count: 0, prevUp: false, prevDown: false }),

  compute: (context: DeviceContext): ComputeResults => {
    let count = (context.state.get("count") as number) ?? 0;
    const prevUp = context.state.get("prevUp") as LogicValue;
    const prevDown = context.state.get("prevDown") as LogicValue;

    const clr = getSingleInput(context.input, "CLR");
    const load = getSingleInput(context.input, "LOAD");
    const up = getSingleInput(context.input, "UP");
    const down = getSingleInput(context.input, "DOWN");

    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const d = getSingleInput(context.input, "D") === true ? 8 : 0;
    // The flip-flops take what is on the inputs, past 9 as well: it was
    // clamped to 9, so a preset of 12 showed 9 (see decade-states.ts)
    const loadData = a | b | c | d;

    // Async clear
    if (clr === true) {
      count = 0;
    }
    // Async load
    else if (load === false) {
      count = loadData;
    }
    // Count up
    else if (isRisingEdge(prevUp, up) && down === true) {
      count = UP_DOWN_DECADE_UP[count]!;
    }
    // Count down
    else if (isRisingEdge(prevDown, down) && up === true) {
      count = UP_DOWN_DECADE_DOWN[count]!;
    }

    // CO repeats the LOW part of the UP clock at count 9, and BO that of the
    // DOWN clock at count 0, so each rises as the count rolls over and clocks
    // the next stage then. They were low during the HIGH part, half a period
    // early: two of these chained read 19 between 09 and 10.
    // CO is decoded from Q0 and Q3 (the sheet's equation), so it is given
    // at 11, 13 and 15 as it is at 9.
    const co = !(isQ0AndQ3(count) && up === false);
    const bo = !(count === 0 && down === false);

    return [{
      ticks: 0,
      output: {
        QA: (count & 1) === 1,
        QB: (count & 2) === 2,
        QC: (count & 4) === 4,
        QD: (count & 8) === 8,
        CO: co,
        BO: bo,
      },
      state: { count, prevUp: up, prevDown: down },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "Counts up on UP rising edge (BCD: 0-9)",
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: true, UP: false, DOWN: true } },
          { tick: 1, inputs: { CLR: false, LOAD: true, UP: true, DOWN: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "CO repeats the LOW part of the UP clock at count 9, and rises as the count rolls over",
        initialState: { count: 8, prevUp: false, prevDown: true },
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: true, UP: true, DOWN: true }, expectedOutputs: { QA: true, QD: true, CO: true, BO: true } },
          { tick: 1, inputs: { CLR: false, LOAD: true, UP: false, DOWN: true }, expectedOutputs: { QA: true, QD: true, CO: false } },
          { tick: 2, inputs: { CLR: false, LOAD: true, UP: true, DOWN: true }, expectedOutputs: { QA: false, QD: false, CO: true } },
        ],
      },
      {
        description: "BO repeats the LOW part of the DOWN clock at count 0",
        initialState: { count: 1, prevUp: true, prevDown: false },
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: true, UP: true, DOWN: true }, expectedOutputs: { QA: false, BO: true, CO: true } },
          { tick: 1, inputs: { CLR: false, LOAD: true, UP: true, DOWN: false }, expectedOutputs: { BO: false } },
          { tick: 2, inputs: { CLR: false, LOAD: true, UP: true, DOWN: true }, expectedOutputs: { QA: true, QD: true, BO: true } },
        ],
      },
      {
        description: "CLR (active-high) clears counter",
        initialState: { count: 5, prevUp: true, prevDown: true },
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: true, UP: true, DOWN: true }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Async load when LOAD=L",
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: false, UP: true, DOWN: true, A: false, B: true, C: true, D: false }, expectedOutputs: { QA: false, QB: true, QC: true, QD: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS192 Demo",
    description: "BCD up/down counter with separate UP and DOWN clocks.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 320, y: 100 },
        { id: "D1", type: "VCC", x: 60, y: 140 },
        { id: "D2", type: "FREE_CLOCK", x: 60, y: 190, config: { period: 10 } },
        { id: "D3", type: "74LS192", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 80, y: 100 },
        { id: "D5", type: "LED", x: 80, y: 220 },
        { id: "D6", type: "LED", x: 80, y: 260 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "LOAD" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "DOWN" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "UP" } },
        { from: { deviceId: "D3", pinName: "QA" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QC" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QD" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },

  renderBody: ({ mode, context }) => {
    const count = context.state.get("count") as number ?? 0;
    return (
      mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {count}
        </text>
      )
    );
  },
});
