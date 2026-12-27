"use client";

/**
 * 74LS114 - Dual JK Edge-Triggered Flip-Flops with Preset, Clear, Common Clock
 * 14-pin DIP package
 *
 * The chip's pinout:
 * 1: CLR (both)   14: VCC
 * 2: 1K           13: CLK (both)
 * 3: 1J           12: 2K
 * 4: 1PRE         11: 2J
 * 5: 1Q           10: 2PRE
 * 6: 1QN           9: 2Q
 * 7: GND           8: 2QN
 *
 * The device here is not laid out as the chip is, and differs from it in one
 * pin: it has a clear for each flip-flop (1CLR, 2CLR) where the chip has one
 * for both. Circuits saved with it are wired to those two, so they stay.
 * Each flip-flop has its Q and its complement; the second had the complement
 * only, and its true output could not be wired.
 *
 * Note: Common clock for both flip-flops
 * Negative-edge triggered JK flip-flops with asynchronous preset and clear
 * PRE and CLR are active-low
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isFallingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "1PRE", slot: -3 },
    { name: "1J", slot: -2 },
    { name: "1K", slot: -1 },
    { name: "CLK", slot: 0 },
    { name: "2J", slot: 1 },
    { name: "2QN", slot: 2, kind: "output" },
    { name: "2Q", slot: 3, kind: "output" },
  ],
  right: [
    { name: "1CLR", slot: -3 },
    { name: "2CLR", slot: -2 },
    { name: "2K", slot: -1 },
    { name: "2PRE", slot: 0 },
    { name: "1QN", slot: 1, kind: "output" },
    { name: "1Q", slot: 2, kind: "output" },
  ],
};

export const IC_74LS114_DEFINITION = defineDipDevice({
  displayName: "74LS114",
  description: "Dual JK Flip-Flops with Preset/Clear/Common Clock (14-pin DIP)",
  category: "74xx-flip-flops",
  table: PIN_TABLE,
  sublabel: "Dual JK FF",

  getInitialState: () => ({
    q1: false,
    q2: false,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = (context.state.get("q1") as boolean) ?? false;
    let q2 = (context.state.get("q2") as boolean) ?? false;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const pre1 = getSingleInput(context.input, "1PRE");
    const clr1 = getSingleInput(context.input, "1CLR");
    const pre2 = getSingleInput(context.input, "2PRE");
    const clr2 = getSingleInput(context.input, "2CLR");

    // Flip-flop 1
    if (clr1 === false && pre1 === false) {
      // Invalid state - both low, outputs go high
      q1 = true;
    } else if (clr1 === false) {
      // Asynchronous clear (active-low)
      q1 = false;
    } else if (pre1 === false) {
      // Asynchronous preset (active-low)
      q1 = true;
    } else if (isFallingEdge(prevClk, clk)) {
      const j1 = getSingleInput(context.input, "1J");
      const k1 = getSingleInput(context.input, "1K");
      if (j1 === true && k1 === true) {
        q1 = !q1; // Toggle
      } else if (j1 === true) {
        q1 = true; // Set
      } else if (k1 === true) {
        q1 = false; // Reset
      }
    }

    // Flip-flop 2
    if (clr2 === false && pre2 === false) {
      q2 = true;
    } else if (clr2 === false) {
      q2 = false;
    } else if (pre2 === false) {
      q2 = true;
    } else if (isFallingEdge(prevClk, clk)) {
      const j2 = getSingleInput(context.input, "2J");
      const k2 = getSingleInput(context.input, "2K");
      if (j2 === true && k2 === true) {
        q2 = !q2;
      } else if (j2 === true) {
        q2 = true;
      } else if (k2 === true) {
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
        "1QN": bothLow1 || !q1,
        "2Q": q2,
        "2QN": bothLow2 || !q2,
      },
      state: { q1, q2, prevClk: clk },
    }];
  },

  testCases: {
    sequences: [
      {
        // The function table's row "L L": both outputs HIGH for as long as both are held low.
        description: "PRE=CLR=L: Q and QN both high",
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1PRE": false, "2CLR": false, "2PRE": false }, expectedOutputs: { "1Q": true, "1QN": true, "2Q": true, "2QN": true } },
        ],
      },
      // The second flip-flop had its complement for an output and no Q: its true output could not be wired.
      {
        description: "2CLR=L (active-low): clears 2Q",
        initialState: { q1: false, q2: true, prevClk: true },
        steps: [
          { tick: 0, inputs: { "2CLR": false, "2PRE": true, CLK: true }, expectedOutputs: { "2Q": false, "2QN": true } },
        ],
      },
      {
        description: "2PRE=L (active-low): presets 2Q",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "2CLR": true, "2PRE": false, CLK: true }, expectedOutputs: { "2Q": true, "2QN": false } },
        ],
      },
      {
        description: "2J=1,2K=0: sets 2Q on the falling edge, and 2J=0,2K=1 resets it on the next",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "2CLR": true, "2PRE": true, "2J": true, "2K": false, CLK: false }, expectedOutputs: { "2Q": true, "2QN": false } },
          { tick: 1, inputs: { "2CLR": true, "2PRE": true, "2J": false, "2K": true, CLK: true }, expectedOutputs: { "2Q": true, "2QN": false } },
          { tick: 2, inputs: { "2CLR": true, "2PRE": true, "2J": false, "2K": true, CLK: false }, expectedOutputs: { "2Q": false, "2QN": true } },
        ],
      },
      {
        description: "The common clock: one falling edge toggles both flip-flops, each by its own J and K",
        initialState: { q1: false, q2: true, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": true, "2CLR": true, "2PRE": true, "1J": true, "1K": true, "2J": true, "2K": true, CLK: false }, expectedOutputs: { "1Q": true, "1QN": false, "2Q": false, "2QN": true } },
        ],
      },
      {
        description: "1CLR=L (active-low): clears 1Q",
        initialState: { q1: true, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1PRE": true, CLK: true }, expectedOutputs: { "1Q": false, "1QN": true } },
        ],
      },
      {
        description: "1PRE=L (active-low): presets 1Q",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": false, CLK: true }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
      {
        description: "J=1,K=1: toggle on falling edge (common clock)",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": true, "1J": true, "1K": true, CLK: false }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
      {
        description: "J=1,K=0: set on falling edge",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": true, "1J": true, "1K": false, CLK: false }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS114 Demo",
    description: "Dual JK flip-flops with preset, clear, and common clock.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "FREE_CLOCK", x: 50, y: 140 },
        { id: "D2", type: "74LS114", x: 180, y: 140 },
        { id: "D3", type: "LED", x: 300, y: 180 },
        { id: "D4", type: "LED", x: 300, y: 140 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1PRE" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1K" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "1Q" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QN" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
