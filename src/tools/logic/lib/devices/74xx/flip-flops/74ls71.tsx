"use client";

/**
 * 74LS71 - AND-Gated RS Master-Slave Flip-Flop
 * 14-pin DIP package
 *
 * Pinout:
 * 1: NC      14: VCC (not simulated)
 * 2: NC      13: J1
 * 3: J2      12: J3
 * 4: Q       11: K3
 * 5: QN      10: K2
 * 6: K1       9: CLK
 * 7: GND      8: CLR
 *
 * J = J1 AND J2 AND J3 (all must be high for J=1)
 * K = K1 AND K2 AND K3 (all must be high for K=1)
 * Master-slave operation (level-sensitive)
 * CLR = Clear (active-low)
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
    { name: "CLR", slot: 2 },
  ],
};

export const IC_74LS71_DEFINITION = defineDipDevice({
  displayName: "74LS71",
  description: "AND-Gated RS Master-Slave Flip-Flop (14-pin DIP)",
  category: "74xx-flip-flops",
  table: PIN_TABLE,
  sublabel: "AND-RS MS FF",

  getInitialState: () => ({
    q: false,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q = (context.state.get("q") as boolean) ?? false;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const clr = getSingleInput(context.input, "CLR");

    // Asynchronous clear (active-low)
    // Asserted at low, and at nothing else: an Invalid input is a conflict,
    // not a level, and was taken for an assertion here where most parts take
    // it for released.
    if (clr === false) {
      q = false;
    } else if (isFallingEdge(prevClk, clk)) {
      // Master-slave: captures on falling edge
      // J = J1 AND J2 AND J3
      const j = getSingleInput(context.input, "J1") === true &&
                getSingleInput(context.input, "J2") === true &&
                getSingleInput(context.input, "J3") === true;
      // K = K1 AND K2 AND K3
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
        QN: !q,
      },
      state: { q, prevClk: clk },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "CLR=L (active-low): Q resets to 0",
        initialState: { q: true, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: true }, expectedOutputs: { Q: false, QN: true } },
        ],
      },
      {
        description: "J=1,K=0: Q sets on falling clock edge",
        initialState: { q: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: true, J1: true, J2: true, J3: true, K1: false, K2: false, K3: false, CLK: false }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS71 Demo",
    description: "AND-gated RS master-slave flip-flop.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 300, y: 80 },
        { id: "D1", type: "GND", x: 60, y: 180 },
        { id: "D2", type: "FREE_CLOCK", x: 300, y: 180 },
        { id: "D3", type: "74LS71", x: 180, y: 150 },
        { id: "D4", type: "LED", x: 100, y: 130 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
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
