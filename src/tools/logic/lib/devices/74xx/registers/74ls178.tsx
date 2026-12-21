"use client";

/**
 * 74LS178 - 4-Bit Parallel-Access Shift Register
 * 14-pin DIP package
 *
 * Pinout:
 * 1: D1     14: VCC (not simulated)
 * 2: D2     13: D0
 * 3: D3     12: PE
 * 4: Q3     11: DS
 * 5: Q2     10: Q0
 * 6: Q1      9: CLK
 * 7: GND     8: SE
 *
 * PE = Parallel Enable (active-high)
 * SE = Shift Enable (active-high)
 * DS = Serial Data input
 * Shifts right on positive clock edge when SE=1 and PE=0
 * Parallel loads when PE=1
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isRisingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "D1", slot: -3 },
    { name: "D2", slot: -2 },
    { name: "D3", slot: -1 },
    { name: "Q3", slot: 0, kind: "output" },
    { name: "Q2", slot: 1, kind: "output" },
    { name: "Q1", slot: 2, kind: "output" },
  ],
  right: [
    { name: "D0", slot: -3 },
    { name: "PE", slot: -2 },
    { name: "DS", slot: -1 },
    { name: "Q0", slot: 0, kind: "output" },
    { name: "CLK", slot: 1 },
    { name: "SE", slot: 2 },
  ],
};

export const IC_74LS178_DEFINITION = defineDipDevice({
  displayName: "74LS178",
  description: "4-Bit Parallel-Access Shift Register (14-pin DIP)",
  category: "74xx-registers",
  table: PIN_TABLE,
  sublabel: "4-bit SR",

  getInitialState: () => ({
    q: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q = (context.state.get("q") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const pe = getSingleInput(context.input, "PE");
    const se = getSingleInput(context.input, "SE");

    if (isRisingEdge(prevClk, clk)) {
      if (pe === true) {
        // Parallel load
        q = 0;
        if (getSingleInput(context.input, "D0") === true) q |= 1;
        if (getSingleInput(context.input, "D1") === true) q |= 2;
        if (getSingleInput(context.input, "D2") === true) q |= 4;
        if (getSingleInput(context.input, "D3") === true) q |= 8;
      } else if (se === true) {
        // Shift: DS enters at Q0, the first stage, and each stage moves
        // toward Q3. It entered at Q3 and moved back.
        const ds = getSingleInput(context.input, "DS") === true ? 1 : 0;
        q = ((q << 1) | ds) & 0xF;
      }
      // If both PE and SE are low, hold
    }

    return [{
      ticks: 0,
      output: {
        Q0: (q & 1) !== 0,
        Q1: (q & 2) !== 0,
        Q2: (q & 4) !== 0,
        Q3: (q & 8) !== 0,
      },
      state: { q, prevClk: clk },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "PE=H parallel loads data on rising edge",
        steps: [
          { tick: 0, inputs: { PE: true, SE: false, CLK: false, D0: true, D1: false, D2: true, D3: false } },
          { tick: 1, inputs: { PE: true, SE: false, CLK: true, D0: true, D1: false, D2: true, D3: false }, expectedOutputs: { Q0: true, Q1: false, Q2: true, Q3: false } },
        ],
      },
      {
        description: "SE=H shifts on rising edge: DS enters at Q0, and each stage moves toward Q3",
        initialState: { q: 0x05, prevClk: false },
        steps: [
          { tick: 0, inputs: { PE: false, SE: true, CLK: true, DS: true }, expectedOutputs: { Q0: true, Q1: true, Q2: false, Q3: true } },
          { tick: 1, inputs: { PE: false, SE: true, CLK: false, DS: false } },
          { tick: 2, inputs: { PE: false, SE: true, CLK: true, DS: false }, expectedOutputs: { Q0: false, Q1: true, Q2: true, Q3: false } },
        ],
      },
      {
        description: "PE=L,SE=L holds data",
        initialState: { q: 0x05, prevClk: false },
        steps: [
          { tick: 0, inputs: { PE: false, SE: false, CLK: true }, expectedOutputs: { Q0: true, Q1: false, Q2: true, Q3: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS178 Demo",
    description: "4-bit parallel-access shift register.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 320, y: 100 },
        { id: "D1", type: "GND", x: 320, y: 220 },
        { id: "D2", type: "FREE_CLOCK", x: 320, y: 180 },
        { id: "D3", type: "74LS178", x: 180, y: 150 },
        { id: "D4", type: "LED", x: 100, y: 150 },
        { id: "D5", type: "LED", x: 100, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "DS" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "SE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "PE" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "Q3" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q2" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
});
