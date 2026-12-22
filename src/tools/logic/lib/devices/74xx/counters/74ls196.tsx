"use client";

/**
 * 74LS196 - Presettable Decade Counter/Latch
 * 14-pin DIP package
 *
 * Pinout:
 * 1: CLK1   14: VCC (not simulated)
 * 2: B      13: CLK2
 * 3: QC     12: QD
 * 4: QB     11: LOAD
 * 5: QA     10: C
 * 6: CLR     9: D
 * 7: GND     8: AB (the A input)
 *
 * The part has four data inputs, A to D, which load QA to QD. This model had
 * three: one pin named AB "shared" by A and B, with C loading QB and D
 * loading QC, so QD could not be loaded at all. AB is the A input and keeps
 * its name, because saved sheets wire it by that name; B is its own pin, in
 * the position the drawing had left empty. (The positions on this drawing are
 * not the vendors' pin numbers: docs/pinout-conflicts.md.)
 *
 * Divide-by-2 (CLK1->QA) and divide-by-5 (CLK2->QB,QC,QD)
 * Connect QA to CLK2 for decade counting
 * CLR is active-low asynchronous clear
 * LOAD is active-low for parallel load
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { DIVIDE_BY_5 } from "@/tools/logic/lib/devices/shared/decade-states";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isFallingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "CLK1", slot: -3 },
    { name: "B", slot: -2 },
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

export const IC_74LS196_DEFINITION = defineDipDevice({
  displayName: "74LS196",
  description: "Presettable Decade Counter/Latch (14-pin DIP)",
  category: "74xx-counters",
  table: PIN_TABLE,
  sublabel: "Decade Ctr",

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
      // Parallel load (active-low): A, B, C and D load QA, QB, QC and QD.
      // The outputs follow the data, so a value past the divide-by-5
      // section's count (5 to 7) is shown as loaded.
      const ab = getSingleInput(context.input, "AB") === true;
      const b = getSingleInput(context.input, "B") === true ? 1 : 0;
      const c = getSingleInput(context.input, "C") === true ? 2 : 0;
      const d = getSingleInput(context.input, "D") === true ? 4 : 0;
      qa = ab;
      countB = b + c + d;
    } else {
      // Count on falling edges
      if (isFallingEdge(prevClk1, clk1)) {
        qa = !qa;
      }
      if (isFallingEdge(prevClk2, clk2)) {
        // 5, 6 and 7, which only a preset reaches, go to 1, 2 and 3 by the
        // sheet's state diagram. They went to 0.
        countB = DIVIDE_BY_5[countB]!;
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

  testCases: {
    sequences: [
      {
        description: "CLR (active-low) clears counters",
        initialState: { qa: true, countB: 3, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { CLR: false, LOAD: true, CLK1: true, CLK2: true }, expectedOutputs: { QA: false, QB: false, QC: false, QD: false } },
        ],
      },
      {
        description: "Parallel load when LOAD=L",
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: false, CLK1: true, CLK2: true, AB: true, B: false, C: true, D: false }, expectedOutputs: { QA: true, QB: false, QC: true, QD: false } },
        ],
      },
      {
        description: "B loads QB and D loads QD",
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: false, CLK1: true, CLK2: true, AB: false, B: true, C: false, D: true }, expectedOutputs: { QA: false, QB: true, QC: false, QD: true } },
        ],
      },
      {
        description: "QA toggles on CLK1 falling edge",
        steps: [
          { tick: 0, inputs: { CLR: true, LOAD: true, CLK1: true, CLK2: true } },
          { tick: 1, inputs: { CLR: true, LOAD: true, CLK1: false, CLK2: true }, expectedOutputs: { QA: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS196 Demo",
    description: "Presettable decade counter. Connect QA to CLK2 for BCD count.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 200 },
        { id: "D1", type: "FREE_CLOCK", x: 50, y: 80 },
        { id: "D2", type: "74LS196", x: 180, y: 140 },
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
});
