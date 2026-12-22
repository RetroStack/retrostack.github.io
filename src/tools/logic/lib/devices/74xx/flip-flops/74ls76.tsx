"use client";

/**
 * 74LS76 - Dual JK Flip-Flops with Preset and Clear
 * 16-pin DIP package (real IC pinout)
 * Contains 2 JK flip-flops with negative-edge triggering
 *
 * Pinout:
 * 1: 1CLK   16: VCC (not simulated)
 * 2: 1PRE   15: 2CLK
 * 3: 1CLR   14: 2PRE
 * 4: 1J     13: 2CLR
 * 5: VCC    12: 2J
 * 6: 1KB    11: 2KB
 * 7: 1QB    10: 2QB
 * 8: GND     9: 2Q
 *
 * PRE and CLR are active-low asynchronous
 * Negative-edge triggered
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { isFallingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "1CLK", slot: -3.5 },
    { name: "1PRE", slot: -2.5 },
    { name: "1CLR", slot: -1.5 },
    { name: "1J", slot: -0.5 },
    { name: "1K", slot: 0.5 },
    { name: "1Q", slot: 1.5, kind: "output" },
    { name: "1QB", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "2CLK", slot: -3.5 },
    { name: "2PRE", slot: -2.5 },
    { name: "2CLR", slot: -1.5 },
    { name: "2J", slot: -0.5 },
    { name: "2K", slot: 0.5 },
    { name: "2QB", slot: 1.5, kind: "output" },
    { name: "2Q", slot: 2.5, kind: "output" },
  ],
};

export const IC_74LS76_DEFINITION = defineDipDevice({
  displayName: "74LS76",
  description: "Dual JK Flip-Flops with Preset and Clear (16-pin DIP)",
  category: "74xx-flip-flops",
  table: PIN_TABLE,
  sublabel: "Dual JK FF",

  getInitialState: () => ({
    q1: false,
    q2: false,
    prevClk1: true,
    prevClk2: true,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = context.state.get("q1") as boolean;
    let q2 = context.state.get("q2") as boolean;
    const prevClk1 = context.state.get("prevClk1") as LogicValue;
    const prevClk2 = context.state.get("prevClk2") as LogicValue;

    // FF1 inputs
    const pre1 = getSingleInput(context.input, "1PRE");
    const clr1 = getSingleInput(context.input, "1CLR");
    const clk1 = getSingleInput(context.input, "1CLK");
    const j1 = getSingleInput(context.input, "1J");
    const k1 = getSingleInput(context.input, "1K");

    // FF2 inputs
    const pre2 = getSingleInput(context.input, "2PRE");
    const clr2 = getSingleInput(context.input, "2CLR");
    const clk2 = getSingleInput(context.input, "2CLK");
    const j2 = getSingleInput(context.input, "2J");
    const k2 = getSingleInput(context.input, "2K");

    // FF1 logic (PRE and CLR are active-low, negative-edge triggered)
    if (pre1 === false && clr1 === false) {
      // Both active: indeterminate, set to 1
      q1 = true;
    } else if (pre1 === false) {
      q1 = true; // Preset
    } else if (clr1 === false) {
      q1 = false; // Clear
    } else if (isFallingEdge(prevClk1, clk1)) {
      // JK truth table
      if (j1 === false && k1 === false) {
        // Hold
      } else if (j1 === false && k1 === true) {
        q1 = false; // Reset
      } else if (j1 === true && k1 === false) {
        q1 = true; // Set
      } else if (j1 === true && k1 === true) {
        q1 = !q1; // Toggle
      }
    }

    // FF2 logic
    if (pre2 === false && clr2 === false) {
      q2 = true;
    } else if (pre2 === false) {
      q2 = true;
    } else if (clr2 === false) {
      q2 = false;
    } else if (isFallingEdge(prevClk2, clk2)) {
      if (j2 === false && k2 === false) {
        // Hold
      } else if (j2 === false && k2 === true) {
        q2 = false;
      } else if (j2 === true && k2 === false) {
        q2 = true;
      } else if (j2 === true && k2 === true) {
        q2 = !q2;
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
        description: "JK behavior: Set (J=1, K=0) on falling edge",
        initialState: { q1: false, q2: false, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": true, "1CLK": true, "1J": true, "1K": false } },
          { tick: 1, inputs: { "1CLR": true, "1PRE": true, "1CLK": false, "1J": true, "1K": false }, expectedOutputs: { "1Q": true, "1QB": false } },
        ],
      },
      {
        description: "JK behavior: Reset (J=0, K=1) on falling edge",
        initialState: { q1: true, q2: false, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": true, "1CLK": true, "1J": false, "1K": true } },
          { tick: 1, inputs: { "1CLR": true, "1PRE": true, "1CLK": false, "1J": false, "1K": true }, expectedOutputs: { "1Q": false, "1QB": true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS76 Demo",
    description: "Dual JK flip-flop with preset and clear. Negative-edge triggered.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 90 },
        { id: "D1", type: "VCC", x: 100, y: 90 },
        { id: "D2", type: "VCC", x: 120, y: 90 },
        { id: "D3", type: "FREE_CLOCK", x: 60, y: 120, config: { period: 10 } },
        { id: "D4", type: "74LS76", x: 180, y: 200 },
        { id: "D5", type: "LED", x: 80, y: 240 },
        { id: "D6", type: "LED", x: 80, y: 280 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1PRE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1CLR" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1J" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1K" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1CLK" } },
        { from: { deviceId: "D4", pinName: "1Q" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "1QB" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
});
