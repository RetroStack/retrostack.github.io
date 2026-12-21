"use client";

/**
 * 74LS191 - Up/Down 4-Bit Binary Counter with Preset
 * 16-pin DIP package (real IC pinout)
 * Synchronous up/down counter with async load
 *
 * Pinout:
 * 1: B      16: VCC (not simulated)
 * 2: QB     15: A
 * 3: QA     14: CLK
 * 4: E      13: RCO
 * 5: D/U    12: MAX/MIN
 * 6: QC     11: LOAD
 * 7: QD     10: C
 * 8: GND     9: D
 *
 * D/U = Down/Up (H=down, L=up)
 * E = Enable (active-low)
 * LOAD = Async load (active-low)
 * RCO = Ripple clock output (repeats the LOW part of the clock at the terminal count, while enabled)
 * MAX/MIN = Terminal count output (HIGH at 15 counting up, at 0 counting down; enabled or not)
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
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
    { name: "E", slot: -0.5 },
    { name: "D/U", slot: 0.5 },
    { name: "QC", slot: 1.5, kind: "output" },
    { name: "QD", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "A", slot: -3.5 },
    { name: "CLK", slot: -2.5 },
    { name: "RCO", slot: -1.5, kind: "output" },
    { name: "MAX/MIN", slot: -0.5, kind: "output" },
    { name: "LOAD", slot: 0.5 },
    { name: "C", slot: 1.5 },
    { name: "D", slot: 2.5 },
  ],
};

export const IC_74LS191_DEFINITION = defineDipDevice({
  displayName: "74LS191",
  description: "Up/Down 4-Bit Binary Counter (16-pin DIP)",
  category: "74xx-counters",
  table: PIN_TABLE,

  getInitialState: () => ({ count: 0, prevClk: false }),

  compute: (context: DeviceContext): ComputeResults => {
    let count = (context.state.get("count") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const load = getSingleInput(context.input, "LOAD");
    const clk = getSingleInput(context.input, "CLK");
    const e = getSingleInput(context.input, "E");
    const du = getSingleInput(context.input, "D/U");

    const a = getSingleInput(context.input, "A") === true ? 1 : 0;
    const b = getSingleInput(context.input, "B") === true ? 2 : 0;
    const c = getSingleInput(context.input, "C") === true ? 4 : 0;
    const d = getSingleInput(context.input, "D") === true ? 8 : 0;
    const loadData = a | b | c | d;

    // Async load
    if (load === false) {
      count = loadData;
    }
    // Count on rising edge when enabled
    else if (e === false && isRisingEdge(prevClk, clk)) {
      if (du === true) {
        count = (count - 1 + 16) & 0xF; // Count down
      } else {
        count = (count + 1) & 0xF; // Count up
      }
    }

    // MAX/MIN is high at the terminal count, enabled or not: it shows the
    // count and the direction, nothing else.
    const terminalCount = du === true ? count === 0 : count === 15;
    const maxMin = terminalCount;
    // RCO repeats the LOW part of the clock at the terminal count while the
    // counter is enabled, so its rising edge comes as the count rolls over.
    // It was low during the HIGH part, half a period early: the next stage
    // stepped as this one reached its terminal count, not as it left it.
    const rco = !(terminalCount && e === false && clk === false);

    return [{
      ticks: 0,
      output: {
        QA: (count & 1) === 1,
        QB: (count & 2) === 2,
        QC: (count & 4) === 4,
        QD: (count & 8) === 8,
        "MAX/MIN": maxMin,
        RCO: rco,
      },
      state: { count, prevClk: clk },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "Counts up when D/U=L and E=L",
        steps: [
          { tick: 0, inputs: { LOAD: true, E: false, "D/U": false, CLK: false } },
          { tick: 1, inputs: { LOAD: true, E: false, "D/U": false, CLK: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Counts down when D/U=H and E=L",
        initialState: { count: 5, prevClk: false },
        steps: [
          { tick: 0, inputs: { LOAD: true, E: false, "D/U": true, CLK: true }, expectedOutputs: { QA: false, QB: false, QC: true, QD: false } },
        ],
      },
      {
        description: "RCO repeats the LOW part of the clock at count 15; MAX/MIN stays HIGH through it",
        initialState: { count: 14, prevClk: false },
        steps: [
          { tick: 0, inputs: { LOAD: true, E: false, "D/U": false, CLK: true }, expectedOutputs: { QA: true, QB: true, QC: true, QD: true, "MAX/MIN": true, RCO: true } },
          { tick: 1, inputs: { LOAD: true, E: false, "D/U": false, CLK: false }, expectedOutputs: { "MAX/MIN": true, RCO: false } },
          { tick: 2, inputs: { LOAD: true, E: false, "D/U": false, CLK: true }, expectedOutputs: { QA: false, QD: false, "MAX/MIN": false, RCO: true } },
        ],
      },
      {
        description: "Disabled at the terminal count: MAX/MIN still HIGH, RCO held HIGH",
        initialState: { count: 0, prevClk: true },
        steps: [
          { tick: 0, inputs: { LOAD: true, E: true, "D/U": true, CLK: false }, expectedOutputs: { "MAX/MIN": true, RCO: true } },
        ],
      },
      {
        description: "Async load when LOAD=L",
        steps: [
          { tick: 0, inputs: { LOAD: false, E: false, "D/U": false, CLK: false, A: true, B: false, C: true, D: false }, expectedOutputs: { QA: true, QB: false, QC: true, QD: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS191 Demo",
    description: "Up/down 4-bit counter. D/U high=down, low=up.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 320, y: 200 },
        { id: "D1", type: "GND", x: 60, y: 150 },
        { id: "D2", type: "FREE_CLOCK", x: 320, y: 100, config: { period: 10 } },
        { id: "D3", type: "74LS191", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 80, y: 100 },
        { id: "D5", type: "LED", x: 80, y: 210 },
        { id: "D6", type: "LED", x: 80, y: 250 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "LOAD" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "E" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "D/U" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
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
          {count.toString(16).toUpperCase()}
        </text>
      )
    );
  },
});
