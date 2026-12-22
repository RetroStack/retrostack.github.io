"use client";

/**
 * 74LS168 - Synchronous Up/Down Decade Counter
 * 16-pin DIP package
 *
 * Pinout:
 * 1: U/D   16: VCC (not simulated)
 * 2: CLK   15: RCO
 * 3: A     14: QA
 * 4: B     13: QB
 * 5: C     12: QC
 * 6: D     11: QD
 * 7: ENP   10: ENT
 * 8: GND    9: LOAD
 *
 * U/D = Up/Down (H=up, L=down)
 * ENP, ENT = Enable inputs (both must be low to count)
 * LOAD = Load (active-low, synchronous)
 * RCO = Ripple Carry Out (active-low: LOW at the terminal count while ENT is LOW)
 * Counts 0-9 in BCD
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { SYNCHRONOUS_DECADE_DOWN, SYNCHRONOUS_DECADE_UP, isQ0AndQ3 } from "@/tools/logic/lib/devices/shared/decade-states";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isRisingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "U/D", slot: -3.5 },
    { name: "CLK", slot: -2.5 },
    { name: "A", slot: -1.5 },
    { name: "B", slot: -0.5 },
    { name: "C", slot: 0.5 },
    { name: "D", slot: 1.5 },
    { name: "ENP", slot: 2.5 },
  ],
  right: [
    { name: "RCO", slot: -3.5, kind: "output" },
    { name: "QA", slot: -2.5, kind: "output" },
    { name: "QB", slot: -1.5, kind: "output" },
    { name: "QC", slot: -0.5, kind: "output" },
    { name: "QD", slot: 0.5, kind: "output" },
    { name: "ENT", slot: 1.5 },
    { name: "LOAD", slot: 2.5 },
  ],
};

export const IC_74LS168_DEFINITION = defineDipDevice({
  displayName: "74LS168",
  description: "Synchronous Up/Down Decade Counter (16-pin DIP)",
  category: "74xx-counters",
  table: PIN_TABLE,
  sublabel: "U/D Decade",

  getInitialState: () => ({
    count: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let count = (context.state.get("count") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const load = getSingleInput(context.input, "LOAD");
    const enp = getSingleInput(context.input, "ENP");
    const ent = getSingleInput(context.input, "ENT");
    const ud = getSingleInput(context.input, "U/D");

    if (isRisingEdge(prevClk, clk)) {
      if (load === false) {
        // Synchronous load
        const a = getSingleInput(context.input, "A") === true ? 1 : 0;
        const b = getSingleInput(context.input, "B") === true ? 2 : 0;
        const c = getSingleInput(context.input, "C") === true ? 4 : 0;
        const d = getSingleInput(context.input, "D") === true ? 8 : 0;
        // The flip-flops take what is on the inputs, past 9 as well: it was
        // taken modulo 10, so a preset of 15 showed 5 (see decade-states.ts)
        count = d + c + b + a;
      } else if (enp === false && ent === false) {
        // Count enabled
        if (ud === true) {
          // Count up
          count = SYNCHRONOUS_DECADE_UP[count]!;
        } else {
          // Count down
          count = SYNCHRONOUS_DECADE_DOWN[count]!;
        }
      }
    }

    // RCO is active-low, as the enables are: LOW at the terminal count (9
    // counting up, 0 counting down) while ENT is LOW. It was driven HIGH
    // there, so a stage enabled from it counted at every count but 9.
    // Counting up it is decoded from Q0 and Q3 alone, so it is LOW in the
    // states 11, 13 and 15 as well, which the sheet says in so many words.
    const terminal = ud === true ? isQ0AndQ3(count) : ud === false && count === 0;
    const rco = !(ent === false && terminal);

    return [{
      ticks: 0,
      output: {
        QA: (count & 1) === 1,
        QB: (count & 2) === 2,
        QC: (count & 4) === 4,
        QD: (count & 8) === 8,
        RCO: rco,
      },
      state: { count, prevClk: clk },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "Counts up BCD when U/D=H and ENP=L, ENT=L",
        steps: [
          { tick: 0, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: false } },
          { tick: 1, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { QA: true, QB: false, QC: false, QD: false } },
          { tick: 2, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: false } },
          { tick: 3, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { QA: false, QB: true, QC: false, QD: false } },
        ],
      },
      {
        description: "Counts down BCD when U/D=L",
        initialState: { count: 5, prevClk: false },
        steps: [
          { tick: 0, inputs: { "U/D": false, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { QA: false, QB: false, QC: true, QD: false } },
        ],
      },
      {
        description: "RCO is LOW at count=9 when U/D=H and ENT=L (active-low, as the enables are)",
        initialState: { count: 9, prevClk: true },
        steps: [
          { tick: 0, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { RCO: false } },
        ],
      },
      {
        description: "RCO is LOW at count=0 when counting down",
        initialState: { count: 0, prevClk: true },
        steps: [
          { tick: 0, inputs: { "U/D": false, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { RCO: false } },
        ],
      },
      {
        description: "RCO stays HIGH away from the terminal count, and at it while ENT=H",
        initialState: { count: 4, prevClk: true },
        steps: [
          { tick: 0, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { RCO: true } },
          { tick: 1, inputs: { "U/D": true, LOAD: false, A: true, B: false, C: false, D: true, ENP: false, ENT: true, CLK: false } },
          { tick: 2, inputs: { "U/D": true, LOAD: false, A: true, B: false, C: false, D: true, ENP: false, ENT: true, CLK: true }, expectedOutputs: { QA: true, QD: true, RCO: true } },
        ],
      },
      {
        description: "Cascades: a stage enabled by RCO counts only as the stage before it passes 9",
        initialState: { count: 3, prevClk: false },
        steps: [
          // ENT and ENP fed from a first stage's RCO: HIGH (not at 9) holds this stage...
          { tick: 0, inputs: { "U/D": true, LOAD: true, ENP: true, ENT: true, CLK: true }, expectedOutputs: { QA: true, QB: true, QC: false, QD: false } },
          { tick: 1, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: false } },
          // ...and LOW (at 9) lets it take the next clock.
          { tick: 2, inputs: { "U/D": true, LOAD: true, ENP: false, ENT: false, CLK: true }, expectedOutputs: { QA: false, QB: false, QC: true, QD: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS168 Demo",
    description: "Synchronous up/down decade counter (0-9).",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 240 },
        { id: "D1", type: "VCC", x: 320, y: 200 },
        { id: "D2", type: "FREE_CLOCK", x: 50, y: 140 },
        { id: "D3", type: "74LS168", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 320, y: 120 },
        { id: "D5", type: "LED", x: 320, y: 150 },
        { id: "D6", type: "GND", x: 60, y: 290 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "U/D" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "LOAD" } },
        // The enables are active-low: tied to VCC the counter never counted
        { from: { deviceId: "D6", pinName: "OUT" }, to: { deviceId: "D3", pinName: "ENP" } },
        { from: { deviceId: "D6", pinName: "OUT" }, to: { deviceId: "D3", pinName: "ENT" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "QA" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "QB" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
});
