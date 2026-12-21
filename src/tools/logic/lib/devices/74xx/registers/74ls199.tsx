"use client";

/**
 * 74LS199 - 8-Bit Bidirectional Shift Register
 * 24-pin DIP package
 *
 * Similar to 74LS198 but with JK inputs for first/last stages
 *
 * Pinout:
 * 1: K      24: VCC (not simulated)
 * 2: J      23: S1
 * 3: P0     22: CLR
 * 4: Q0     21: P7
 * 5: P1     20: Q7
 * 6: Q1     19: P6
 * 7: P2     18: Q6
 * 8: Q2     17: P5
 * 9: P3     16: Q5
 * 10: Q3    15: P4
 * 11: CLK   14: Q4
 * 12: GND   13: S0
 *
 * S0, S1 = Mode select (00=hold, 01=shift right, 10=shift left, 11=parallel load)
 * J, K = Serial data inputs for shift right (JK type input for Q0)
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isRisingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 24,
  bodyWidth: 70,
  left: [
    { name: "K", slot: -5.5 },
    { name: "J", slot: -4.5 },
    { name: "P0", slot: -3.5 },
    { name: "Q0", slot: -2.5, kind: "output" },
    { name: "P1", slot: -1.5 },
    { name: "Q1", slot: -0.5, kind: "output" },
    { name: "P2", slot: 0.5 },
    { name: "Q2", slot: 1.5, kind: "output" },
    { name: "P3", slot: 2.5 },
    { name: "Q3", slot: 3.5, kind: "output" },
    { name: "CLK", slot: 4.5 },
  ],
  right: [
    { name: "S1", slot: -5.5 },
    { name: "CLR", slot: -4.5 },
    { name: "P7", slot: -3.5 },
    { name: "Q7", slot: -2.5, kind: "output" },
    { name: "P6", slot: -1.5 },
    { name: "Q6", slot: -0.5, kind: "output" },
    { name: "P5", slot: 0.5 },
    { name: "Q5", slot: 1.5, kind: "output" },
    { name: "P4", slot: 2.5 },
    { name: "Q4", slot: 3.5, kind: "output" },
    { name: "S0", slot: 4.5 },
  ],
};

export const IC_74LS199_DEFINITION = defineDipDevice({
  displayName: "74LS199",
  description: "8-Bit Bidirectional Shift Register with JK (24-pin DIP)",
  category: "74xx-registers",
  table: PIN_TABLE,
  sublabel: "8-bit SR JK",

  getInitialState: () => ({
    q: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q = (context.state.get("q") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const clr = getSingleInput(context.input, "CLR");
    const s0 = getSingleInput(context.input, "S0") === true;
    const s1 = getSingleInput(context.input, "S1") === true;

    // Asynchronous clear (active-low)
    if (clr !== true) {
      q = 0;
    } else if (isRisingEdge(prevClk, clk)) {
      const mode = (s1 ? 2 : 0) | (s0 ? 1 : 0);

      switch (mode) {
        case 0: // Hold
          break;
        case 1: // Shift right with JK input
          {
            const j = getSingleInput(context.input, "J") === true;
            const k = getSingleInput(context.input, "K") === true;
            const q0 = (q & 1) !== 0;
            let newQ0: boolean;
            if (!j && !k) {
              newQ0 = q0; // Hold
            } else if (j && !k) {
              newQ0 = true; // Set
            } else if (!j && k) {
              newQ0 = false; // Reset
            } else {
              newQ0 = !q0; // Toggle
            }
            // The J/K result is the first stage's next value, and the rest
            // move toward Q7. It was worked out from Q0 and written to Q7.
            q = ((q << 1) & 0xFE) | (newQ0 ? 1 : 0);
          }
          break;
        case 2: // Shift left
          {
            // For shift left, Q7 gets JK-style input
            const j = getSingleInput(context.input, "J") === true;
            const k = getSingleInput(context.input, "K") === true;
            const q7 = (q & 0x80) !== 0;
            let newQ7: boolean;
            if (!j && !k) {
              newQ7 = q7;
            } else if (j && !k) {
              newQ7 = true;
            } else if (!j && k) {
              newQ7 = false;
            } else {
              newQ7 = !q7;
            }
            // Likewise the other way: the result enters at Q7.
            q = (q >> 1) | (newQ7 ? 0x80 : 0);
          }
          break;
        case 3: // Parallel load
          q = 0;
          if (getSingleInput(context.input, "P0") === true) q |= 1;
          if (getSingleInput(context.input, "P1") === true) q |= 2;
          if (getSingleInput(context.input, "P2") === true) q |= 4;
          if (getSingleInput(context.input, "P3") === true) q |= 8;
          if (getSingleInput(context.input, "P4") === true) q |= 16;
          if (getSingleInput(context.input, "P5") === true) q |= 32;
          if (getSingleInput(context.input, "P6") === true) q |= 64;
          if (getSingleInput(context.input, "P7") === true) q |= 128;
          break;
      }
    }

    return [{
      ticks: 0,
      output: {
        Q0: (q & 1) !== 0,
        Q1: (q & 2) !== 0,
        Q2: (q & 4) !== 0,
        Q3: (q & 8) !== 0,
        Q4: (q & 16) !== 0,
        Q5: (q & 32) !== 0,
        Q6: (q & 64) !== 0,
        Q7: (q & 128) !== 0,
      },
      state: { q, prevClk: clk },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "CLR (active-low) clears register",
        initialState: { q: 0xFF, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: false, S0: false, S1: false, CLK: true }, expectedOutputs: { Q0: false, Q1: false, Q7: false } },
        ],
      },
      {
        description: "Parallel load (S1=H, S0=H)",
        steps: [
          { tick: 0, inputs: { CLR: true, S0: true, S1: true, CLK: false, P0: true, P1: false, P7: true } },
          { tick: 1, inputs: { CLR: true, S0: true, S1: true, CLK: true, P0: true, P1: false, P7: true }, expectedOutputs: { Q0: true, Q1: false, Q7: true } },
        ],
      },
      {
        description: "Shift right (S1=L, S0=H) with J=H, K=L (set): the J/K result enters at Q0 and moves toward Q7",
        initialState: { q: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, S0: true, S1: false, CLK: true, J: true, K: false }, expectedOutputs: { Q0: true, Q1: false, Q7: false } },
          { tick: 1, inputs: { CLR: true, S0: true, S1: false, CLK: false, J: false, K: true } },
          { tick: 2, inputs: { CLR: true, S0: true, S1: false, CLK: true, J: false, K: true }, expectedOutputs: { Q0: false, Q1: true, Q7: false } },
        ],
      },
      {
        description: "Shift left (S1=H, S0=L) with J=H, K=L (set): the J/K result enters at Q7 and moves toward Q0",
        initialState: { q: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, S0: false, S1: true, CLK: true, J: true, K: false }, expectedOutputs: { Q7: true, Q6: false, Q0: false } },
          { tick: 1, inputs: { CLR: true, S0: false, S1: true, CLK: false, J: false, K: true } },
          { tick: 2, inputs: { CLR: true, S0: false, S1: true, CLK: true, J: false, K: true }, expectedOutputs: { Q7: false, Q6: true, Q0: false } },
        ],
      },
      {
        description: "Hold mode (S1=L, S0=L)",
        initialState: { q: 0xAA, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, S0: false, S1: false, CLK: true }, expectedOutputs: { Q0: false, Q1: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS199 Demo",
    description: "8-bit bidirectional shift register with JK inputs.",
    width: 400,
    height: 420,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 60, y: 140 },
        { id: "D2", type: "FREE_CLOCK", x: 50, y: 290 },
        { id: "D3", type: "74LS199", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 320, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "S0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "K" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "S1" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "Q7" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
