"use client";

/**
 * 74LS112 - Dual J-K Negative-Edge-Triggered Flip-Flop with Preset and Clear
 * 16-pin DIP package (real IC pinout)
 * Contains 2 independent JK flip-flops
 *
 * Pinout:
 * 1: 1CLK   16: VCC (not simulated)
 * 2: 1K     15: 2CLK
 * 3: 1J     14: 2K
 * 4: 1PRE   13: 2J
 * 5: 1Q     12: 2PRE
 * 6: 1QB    11: 2Q
 * 7: 2CLR   10: 2QB
 * 8: GND     9: 1CLR
 *
 * CLR and PRE are active-low
 * Negative-edge (falling edge) triggered
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { isFallingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "1CLK", slot: -3.5 },
    { name: "1K", slot: -2.5 },
    { name: "1J", slot: -1.5 },
    { name: "1PRE", slot: -0.5 },
    { name: "1Q", slot: 0.5, kind: "output" },
    { name: "1QB", slot: 1.5, kind: "output" },
    { name: "2CLR", slot: 2.5 },
  ],
  right: [
    { name: "2CLK", slot: -3.5 },
    { name: "2K", slot: -2.5 },
    { name: "2J", slot: -1.5 },
    { name: "2PRE", slot: -0.5 },
    { name: "2Q", slot: 0.5, kind: "output" },
    { name: "2QB", slot: 1.5, kind: "output" },
    { name: "1CLR", slot: 2.5 },
  ],
};

export const IC_74LS112_DEFINITION = defineDipDevice({
  displayName: "74LS112",
  description: "Dual JK Negative-Edge Flip-Flop (16-pin DIP)",
  category: "74xx-flip-flops",
  table: PIN_TABLE,
  sublabel: "Dual JK FF",

  getInitialState: () => ({
    q1: false,
    q2: false,
    prevClk1: false,
    prevClk2: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = context.state.get("q1") as boolean;
    let q2 = context.state.get("q2") as boolean;
    const prevClk1 = context.state.get("prevClk1") as LogicValue;
    const prevClk2 = context.state.get("prevClk2") as LogicValue;

    // FF1 inputs
    const clr1 = getSingleInput(context.input, "1CLR");
    const pre1 = getSingleInput(context.input, "1PRE");
    const clk1 = getSingleInput(context.input, "1CLK");
    const j1 = getSingleInput(context.input, "1J");
    const k1 = getSingleInput(context.input, "1K");

    // FF2 inputs
    const clr2 = getSingleInput(context.input, "2CLR");
    const pre2 = getSingleInput(context.input, "2PRE");
    const clk2 = getSingleInput(context.input, "2CLK");
    const j2 = getSingleInput(context.input, "2J");
    const k2 = getSingleInput(context.input, "2K");

    // FF1 logic (CLR and PRE are active-low, negative-edge triggered)
    if (clr1 === false && pre1 === false) {
      q1 = true; // Both active: undefined, set high
    } else if (clr1 === false) {
      q1 = false;
    } else if (pre1 === false) {
      q1 = true;
    } else if (isFallingEdge(prevClk1, clk1)) {
      const j = j1 === true;
      const k = k1 === true;
      if (j && k) {
        q1 = !q1; // Toggle
      } else if (j) {
        q1 = true; // Set
      } else if (k) {
        q1 = false; // Reset
      }
      // else hold
    }

    // FF2 logic
    if (clr2 === false && pre2 === false) {
      q2 = true;
    } else if (clr2 === false) {
      q2 = false;
    } else if (pre2 === false) {
      q2 = true;
    } else if (isFallingEdge(prevClk2, clk2)) {
      const j = j2 === true;
      const k = k2 === true;
      if (j && k) {
        q2 = !q2;
      } else if (j) {
        q2 = true;
      } else if (k) {
        q2 = false;
      }
    }

    // With preset and clear both low, both outputs are HIGH (the function
    // table's row "L L"); the complement was driven as !Q, which is LOW.
    const bothLow1 = pre1 === false && clr1 === false;
    const bothLow2 = pre2 === false && clr2 === false;

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "1QB": bothLow1 || !q1,
        "2Q": q2,
        "2QB": bothLow2 || !q2,
      },
      state: {
        q1,
        q2,
        prevClk1: clk1,
        prevClk2: clk2,
      },
    }];
  },

  testCases: {
    sequences: [
      {
        // The function table's row "L L": both outputs HIGH for as long as both are held low.
        description: "PRE=CLR=L: Q and QB both high",
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1PRE": false, "2CLR": false, "2PRE": false }, expectedOutputs: { "1Q": true, "1QB": true, "2Q": true, "2QB": true } },
        ],
      },
      {
        description: "Async clear (active-low CLR)",
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1PRE": true, "1CLK": true, "1J": true, "1K": true }, expectedOutputs: { "1Q": false, "1QB": true } },
        ],
      },
      {
        description: "Async preset (active-low PRE)",
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": false, "1CLK": true, "1J": false, "1K": false }, expectedOutputs: { "1Q": true, "1QB": false } },
        ],
      },
      {
        description: "Toggle on falling edge when J=K=1",
        initialState: { q1: false, q2: false, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": true, "1CLK": true, "1J": true, "1K": true } },
          { tick: 1, inputs: { "1CLR": true, "1PRE": true, "1CLK": false, "1J": true, "1K": true }, expectedOutputs: { "1Q": true, "1QB": false } },
          { tick: 2, inputs: { "1CLR": true, "1PRE": true, "1CLK": true, "1J": true, "1K": true } },
          { tick: 3, inputs: { "1CLR": true, "1PRE": true, "1CLK": false, "1J": true, "1K": true }, expectedOutputs: { "1Q": false, "1QB": true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS112 Demo",
    description: "Dual JK flip-flop. Negative-edge (falling edge) triggered.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 80 },
        { id: "D1", type: "FREE_CLOCK", x: 60, y: 100, config: { period: 10 } },
        { id: "D2", type: "74LS112", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 80, y: 180 },
        { id: "D4", type: "LED", x: 80, y: 220 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1PRE" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1K" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CLK" } },
        { from: { deviceId: "D2", pinName: "1Q" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QB" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
