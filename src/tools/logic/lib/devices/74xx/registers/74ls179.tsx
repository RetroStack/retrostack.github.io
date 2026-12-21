"use client";

/**
 * 74LS179 - 4-Bit Parallel-Access Shift Register
 * 14-pin DIP package
 *
 * Similar to 74LS178 but with complementary outputs
 *
 * Pinout:
 * 1: D1     14: VCC (not simulated)
 * 2: D2     13: D0
 * 3: D3     12: PE
 * 4: Q3     11: DS
 * 5: Q3N    10: Q0
 * 6: CLK     9: Q0N
 * 7: GND     8: SE
 *
 * PE = Parallel Enable (active-high)
 * SE = Shift Enable (active-high)
 * DS = Serial Data input
 * Q0N, Q3N = Complementary outputs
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
    { name: "Q3N", slot: 1, kind: "output" },
    { name: "CLK", slot: 2 },
  ],
  right: [
    { name: "D0", slot: -3 },
    { name: "PE", slot: -2 },
    { name: "DS", slot: -1 },
    { name: "Q0", slot: 0, kind: "output" },
    { name: "Q0N", slot: 1, kind: "output" },
    { name: "SE", slot: 2 },
  ],
};

export const IC_74LS179_DEFINITION = defineDipDevice({
  displayName: "74LS179",
  description: "4-Bit Parallel-Access Shift Register with Q/QN (14-pin DIP)",
  category: "74xx-registers",
  table: PIN_TABLE,
  sublabel: "4-bit SR Q/QN",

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
    }

    const q0 = (q & 1) !== 0;
    const q3 = (q & 8) !== 0;

    return [{
      ticks: 0,
      output: {
        Q0: q0,
        Q0N: !q0,
        Q3: q3,
        Q3N: !q3,
      },
      state: { q, prevClk: clk },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "PE=H parallel loads data on rising edge",
        steps: [
          { tick: 0, inputs: { PE: true, SE: false, CLK: false, D0: true, D1: false, D2: false, D3: true } },
          { tick: 1, inputs: { PE: true, SE: false, CLK: true, D0: true, D1: false, D2: false, D3: true }, expectedOutputs: { Q0: true, Q0N: false, Q3: true, Q3N: false } },
        ],
      },
      {
        description: "SE=H shifts on rising edge: the last stage leaves at Q3",
        initialState: { q: 0x08, prevClk: false },
        steps: [
          { tick: 0, inputs: { PE: false, SE: true, CLK: true, DS: false }, expectedOutputs: { Q0: false, Q0N: true, Q3: false, Q3N: true } },
        ],
      },
      {
        description: "SE=H shifts on rising edge: DS enters at Q0, and the third stage reaches Q3",
        initialState: { q: 0x04, prevClk: false },
        steps: [
          { tick: 0, inputs: { PE: false, SE: true, CLK: true, DS: true }, expectedOutputs: { Q0: true, Q0N: false, Q3: true, Q3N: false } },
          { tick: 1, inputs: { PE: false, SE: true, CLK: false, DS: false } },
          { tick: 2, inputs: { PE: false, SE: true, CLK: true, DS: false }, expectedOutputs: { Q0: false, Q0N: true, Q3: false, Q3N: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS179 Demo",
    description: "4-bit shift register with complementary outputs.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 320, y: 100 },
        { id: "D1", type: "GND", x: 320, y: 220 },
        { id: "D2", type: "FREE_CLOCK", x: 50, y: 220 },
        { id: "D3", type: "74LS179", x: 180, y: 150 },
        { id: "D4", type: "LED", x: 100, y: 150 },
        { id: "D5", type: "LED", x: 100, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "DS" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "SE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "PE" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "Q3" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q3N" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
});
