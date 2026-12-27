"use client";

/**
 * 74LS78 - Dual JK Flip-Flops with Preset, Common Clock and Common Clear
 * 14-pin DIP package
 *
 * As drawn here, down the left and down the right:
 *   left:  1K, 1Q, 1QN, 1J, 1PRE
 *   right: CLR, CLK, 2K, 2Q, 2QN, 2J, 2PRE
 *
 * Common clock and clear for both flip-flops, a preset for each
 * 1PRE, 2PRE and CLR are active-low. With a preset and the clear both held
 * low, that flip-flop's Q and QN are both HIGH.
 * Negative-edge triggered
 *
 * Where it differs from the chip. The chip (the LS78) has the clock on pin
 * 1, the presets on 2 and 6 and the clear on 5. This device had no presets;
 * it has them now, each below its flip-flop's J, where nothing was. Its
 * pins are not laid out as the chip's, and stay as they are, so that
 * circuits saved with it open.
 */

import type { DeviceContext, ComputeResults, LogicValue } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isFallingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "1K", slot: -3 },
    { name: "1Q", slot: -2, kind: "output" },
    { name: "1QN", slot: -1, kind: "output" },
    { name: "1J", slot: 0 },
    { name: "1PRE", slot: 1 },
  ],
  right: [
    { name: "CLR", slot: -3 },
    { name: "CLK", slot: -2 },
    { name: "2K", slot: -1 },
    { name: "2Q", slot: 0, kind: "output" },
    { name: "2QN", slot: 1, kind: "output" },
    { name: "2J", slot: 2 },
    { name: "2PRE", slot: 3 },
  ],
};

export const IC_74LS78_DEFINITION = defineDipDevice({
  displayName: "74LS78",
  description: "Dual JK Flip-Flops with Preset, Common Clock/Clear (14-pin DIP)",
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
    const clr = getSingleInput(context.input, "CLR");

    const pre1 = getSingleInput(context.input, "1PRE");
    const pre2 = getSingleInput(context.input, "2PRE");
    const edge = isFallingEdge(prevClk, clk);

    // One flip-flop: its own preset, then the clear the two share, then the
    // clock. Preset and clear are active-low. With both low, both of that
    // flip-flop's outputs are HIGH (below).
    const next = (q: boolean, pre: LogicValue, j: LogicValue, k: LogicValue): boolean => {
      if (pre === false) return true;
      if (clr === false) return false;
      if (!edge) return q;
      if (j === true && k === true) return !q; // Toggle
      if (j === true) return true; // Set
      if (k === true) return false; // Reset
      return q;
    };
    q1 = next(q1, pre1, getSingleInput(context.input, "1J"), getSingleInput(context.input, "1K"));
    q2 = next(q2, pre2, getSingleInput(context.input, "2J"), getSingleInput(context.input, "2K"));

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        // The function table's row "L L": both HIGH while both are held low.
        "1QN": (pre1 === false && clr === false) || !q1,
        "2Q": q2,
        "2QN": (pre2 === false && clr === false) || !q2,
      },
      state: { q1, q2, prevClk: clk },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "1PRE=L (active-low): presets FF1 and leaves FF2",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1PRE": false, "2PRE": true, CLR: true, CLK: true }, expectedOutputs: { "1Q": true, "1QN": false, "2Q": false, "2QN": true } },
        ],
      },
      {
        description: "2PRE=L (active-low): presets FF2 and leaves FF1",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1PRE": true, "2PRE": false, CLR: true, CLK: true }, expectedOutputs: { "1Q": false, "1QN": true, "2Q": true, "2QN": false } },
        ],
      },
      {
        // The function table's row "L L", for the flip-flop whose preset is low; the other is cleared.
        description: "1PRE=CLR=L: 1Q and 1QN both high, FF2 cleared",
        initialState: { q1: false, q2: true, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1PRE": false, "2PRE": true, CLR: false, CLK: true }, expectedOutputs: { "1Q": true, "1QN": true, "2Q": false, "2QN": true } },
        ],
      },
      {
        description: "1PRE=L holds 1Q high over a clock edge that would reset it; FF2 takes the edge",
        initialState: { q1: true, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1PRE": false, "2PRE": true, CLR: true, "1J": false, "1K": true, "2J": true, "2K": false, CLK: false }, expectedOutputs: { "1Q": true, "1QN": false, "2Q": true, "2QN": false } },
        ],
      },
      {
        description: "CLR=L (active-low): clears both FFs",
        initialState: { q1: true, q2: true, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: true }, expectedOutputs: { "1Q": false, "1QN": true, "2Q": false, "2QN": true } },
        ],
      },
      {
        description: "J=1,K=1: toggle on falling edge",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: true, "1J": true, "1K": true, CLK: false }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS78 Demo",
    description: "Dual JK flip-flops with presets, common clock and common clear.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 320, y: 80 },
        { id: "D1", type: "FREE_CLOCK", x: 320, y: 120 },
        { id: "D2", type: "74LS78", x: 180, y: 140 },
        { id: "D3", type: "LED", x: 80, y: 100 },
        { id: "D4", type: "LED", x: 80, y: 130 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1K" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "1Q" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QN" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
