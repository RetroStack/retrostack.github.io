"use client";

/**
 * 74LS72 - AND-Gated JK Master-Slave Flip-Flop with Preset and Clear
 * 14-pin DIP package
 *
 * As drawn here, down the left and down the right:
 *   left:  J2, Q, QN, K1
 *   right: J1, J3, K3, K2, CLK, PRE, CLR
 *
 * J = J1 AND J2 AND J3
 * K = K1 AND K2 AND K3
 * Master-slave: the outputs change at the falling clock edge
 * PRE, CLR = Preset and Clear (active-low). With both held low, Q and QN
 * are both HIGH.
 *
 * Where it differs from the chip. The chip has its clear on pin 2, J1 to J3
 * on 3 to 5, QN on 6, Q on 8, K1 to K3 on 9 to 11, the clock on 12 and its
 * preset on 13. This device had no clear; it has one now, below PRE, where
 * nothing was. Its pins are not laid out as the chip's, and stay as they
 * are, so that circuits saved with it open.
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isFallingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "J2", slot: -2 },
    { name: "Q", slot: -1, kind: "output" },
    { name: "QN", slot: 0, kind: "output" },
    { name: "K1", slot: 1 },
  ],
  right: [
    { name: "J1", slot: -3 },
    { name: "J3", slot: -2 },
    { name: "K3", slot: -1 },
    { name: "K2", slot: 0 },
    { name: "CLK", slot: 1 },
    { name: "PRE", slot: 2 },
    { name: "CLR", slot: 3 },
  ],
};

export const IC_74LS72_DEFINITION = defineDipDevice({
  displayName: "74LS72",
  description: "AND-Gated JK Master-Slave Flip-Flop (14-pin DIP)",
  category: "74xx-flip-flops",
  table: PIN_TABLE,
  sublabel: "AND-JK MS FF",

  getInitialState: () => ({
    q: false,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q = (context.state.get("q") as boolean) ?? false;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const pre = getSingleInput(context.input, "PRE");
    const clr = getSingleInput(context.input, "CLR");

    // Asynchronous preset and clear (active-low)
    // Asserted at low, and at nothing else: an Invalid input is a conflict,
    // not a level, and was taken for an assertion here where most parts take
    // it for released. With both low, both outputs are HIGH (below).
    if (pre === false) {
      q = true;
    } else if (clr === false) {
      q = false;
    } else if (isFallingEdge(prevClk, clk)) {
      // Master-slave: captures on falling edge
      const j = getSingleInput(context.input, "J1") === true &&
                getSingleInput(context.input, "J2") === true &&
                getSingleInput(context.input, "J3") === true;
      const k = getSingleInput(context.input, "K1") === true &&
                getSingleInput(context.input, "K2") === true &&
                getSingleInput(context.input, "K3") === true;

      if (!j && !k) {
        // Hold
      } else if (j && !k) {
        q = true; // Set
      } else if (!j && k) {
        q = false; // Reset
      } else {
        q = !q; // Toggle
      }
    }

    return [{
      ticks: 0,
      output: {
        Q: q,
        // The function table's row "L L": both HIGH while both are held low.
        QN: (pre === false && clr === false) || !q,
      },
      state: { q, prevClk: clk },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "CLR=L (active-low): Q clears to 0",
        initialState: { q: true, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: false, PRE: true, CLK: true }, expectedOutputs: { Q: false, QN: true } },
        ],
      },
      {
        // The function table's row "L L": both outputs HIGH for as long as both are held low.
        description: "PRE=CLR=L: Q and QN both high",
        steps: [
          { tick: 0, inputs: { PRE: false, CLR: false, CLK: true }, expectedOutputs: { Q: true, QN: true } },
        ],
      },
      {
        description: "CLR=L holds Q low over a clock edge that would set it",
        initialState: { q: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: false, PRE: true, J1: true, J2: true, J3: true, K1: false, K2: false, K3: false, CLK: false }, expectedOutputs: { Q: false, QN: true } },
        ],
      },
      {
        description: "PRE=L (active-low): Q presets to 1",
        initialState: { q: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { PRE: false, CLK: true }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
      {
        description: "J=1,K=0: Q sets on falling clock edge",
        initialState: { q: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { PRE: true, J1: true, J2: true, J3: true, K1: false, K2: false, K3: false, CLK: false }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS72 Demo",
    description: "AND-gated JK master-slave flip-flop with preset and clear.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 300, y: 80 },
        { id: "D1", type: "GND", x: 60, y: 180 },
        { id: "D2", type: "FREE_CLOCK", x: 300, y: 180 },
        { id: "D3", type: "74LS72", x: 180, y: 150 },
        { id: "D4", type: "LED", x: 100, y: 130 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "PRE" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "J1" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "J2" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "J3" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "K1" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "Q" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
