"use client";

/**
 * 74LS279 - Quad S-R Latch
 * 16-pin DIP package (real IC pinout)
 * 4 S-R latches with active-low inputs
 * Latches 1 and 2 have dual S inputs
 *
 * Pinout:
 * 1: 1R      16: VCC (not simulated)
 * 2: 1S1     15: 4S
 * 3: 1S2     14: 4R
 * 4: 1Q      13: 4Q
 * 5: 2R      12: 3S
 * 6: 2S1     11: 3R
 * 7: 2S2     10: 3Q
 * 8: GND      9: 2Q
 *
 * S and R are active-low. On a latch with two S inputs, S is low when one
 * or both of them are.
 * S=0,R=1: Q=1 (Set)
 * S=1,R=0: Q=0 (Reset)
 * S=1,R=1: No change (Hold)
 * S=0,R=0: Invalid (both Q outputs high)
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "1R", slot: -3.5 },
    { name: "1S1", slot: -2.5 },
    { name: "1S2", slot: -1.5 },
    { name: "1Q", slot: -0.5, kind: "output" },
    { name: "2R", slot: 0.5 },
    { name: "2S1", slot: 1.5 },
    { name: "2S2", slot: 2.5 },
  ],
  right: [
    { name: "4S", slot: -3.5 },
    { name: "4R", slot: -2.5 },
    { name: "4Q", slot: -1.5, kind: "output" },
    { name: "3S", slot: -0.5 },
    { name: "3R", slot: 0.5 },
    { name: "3Q", slot: 1.5, kind: "output" },
    { name: "2Q", slot: 2.5, kind: "output" },
  ],
};

export const IC_74LS279_DEFINITION = defineDipDevice({
  displayName: "74LS279",
  description: "Quad S-R Latch (16-pin DIP)",
  category: "74xx-latches",
  table: PIN_TABLE,
  sublabel: "Quad SR",

  getInitialState: () => ({
    q1: false,
    q2: false,
    q3: false,
    q4: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = context.state.get("q1") as boolean;
    let q2 = context.state.get("q2") as boolean;
    let q3 = context.state.get("q3") as boolean;
    let q4 = context.state.get("q4") as boolean;

    // Latch 1 (dual S inputs: S is low when one or both are, as the data
    // sheets' note says and as a NAND latch does. Both had to be low here, so
    // one S low with the other high held where it sets.)
    const r1 = getSingleInput(context.input, "1R");
    const s1_1 = getSingleInput(context.input, "1S1");
    const s1_2 = getSingleInput(context.input, "1S2");
    const s1 = s1_1 === false || s1_2 === false;

    if (s1 && r1 === false) {
      q1 = true; // Invalid - both high
    } else if (s1) {
      q1 = true;
    } else if (r1 === false) {
      q1 = false;
    }

    // Latch 2 (dual S inputs)
    const r2 = getSingleInput(context.input, "2R");
    const s2_1 = getSingleInput(context.input, "2S1");
    const s2_2 = getSingleInput(context.input, "2S2");
    const s2 = s2_1 === false || s2_2 === false;

    if (s2 && r2 === false) {
      q2 = true;
    } else if (s2) {
      q2 = true;
    } else if (r2 === false) {
      q2 = false;
    }

    // Latch 3 (single S input)
    const r3 = getSingleInput(context.input, "3R");
    const s3 = getSingleInput(context.input, "3S");

    if (s3 === false && r3 === false) {
      q3 = true;
    } else if (s3 === false) {
      q3 = true;
    } else if (r3 === false) {
      q3 = false;
    }

    // Latch 4 (single S input)
    const r4 = getSingleInput(context.input, "4R");
    const s4 = getSingleInput(context.input, "4S");

    if (s4 === false && r4 === false) {
      q4 = true;
    } else if (s4 === false) {
      q4 = true;
    } else if (r4 === false) {
      q4 = false;
    }

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "2Q": q2,
        "3Q": q3,
        "4Q": q4,
      },
      state: { q1, q2, q3, q4 },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "Latch 1: Set (S1=L, S2=L, R=H)",
        steps: [
          { tick: 0, inputs: { "1S1": false, "1S2": false, "1R": true }, expectedOutputs: { "1Q": true } },
        ],
      },
      {
        description: "Latch 1: Reset (S1=H, S2=H, R=L)",
        initialState: { q1: true, q2: false, q3: false, q4: false },
        steps: [
          { tick: 0, inputs: { "1S1": true, "1S2": true, "1R": false }, expectedOutputs: { "1Q": false } },
        ],
      },
      {
        // The data sheets' note for the double-S latches: S is LOW when one or both of its inputs are.
        description: "Latch 1: one S low is enough to set (S1=L, S2=H, R=H)",
        steps: [
          { tick: 0, inputs: { "1S1": false, "1S2": true, "1R": true }, expectedOutputs: { "1Q": true } },
        ],
      },
      {
        description: "Latch 2: the other S alone sets as well (S1=H, S2=L, R=H)",
        steps: [
          { tick: 0, inputs: { "2S1": true, "2S2": false, "2R": true }, expectedOutputs: { "2Q": true } },
        ],
      },
      {
        // The table's row "L L": Q is HIGH for as long as an S is LOW, R or no R.
        description: "Latch 1: one S low holds Q high against R low (S1=L, S2=H, R=L)",
        steps: [
          { tick: 0, inputs: { "1S1": false, "1S2": true, "1R": false }, expectedOutputs: { "1Q": true } },
        ],
      },
      {
        description: "Latch 3: Set (S=L, R=H)",
        steps: [
          { tick: 0, inputs: { "3S": false, "3R": true }, expectedOutputs: { "3Q": true } },
        ],
      },
      {
        description: "Latch 3: Hold (S=H, R=H)",
        initialState: { q1: false, q2: false, q3: true, q4: false },
        steps: [
          { tick: 0, inputs: { "3S": true, "3R": true }, expectedOutputs: { "3Q": true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS279 Demo",
    description: "Quad S-R latch with active-low inputs.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "PUSH_BUTTON", x: 50, y: 100 },
        { id: "D1", type: "PUSH_BUTTON", x: 50, y: 140 },
        { id: "D2", type: "VCC", x: 60, y: 60 },
        { id: "D3", type: "74LS279", x: 180, y: 160 },
        { id: "D4", type: "LED", x: 80, y: 150 },
        // An open switch drives nothing, and a TTL input left open reads HIGH. With
        // ground on the switch's other side, closing it takes the input LOW.
        { id: "D6", type: "GND", x: 10, y: 210 },
      ],
      connections: [
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1S2" } },
        { from: { deviceId: "D0", pinName: "B" }, to: { deviceId: "D3", pinName: "1R" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D3", pinName: "1S1" } },
        { from: { deviceId: "D3", pinName: "1Q" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D6", pinName: "OUT" }, to: { deviceId: "D0", pinName: "A" } },
        { from: { deviceId: "D6", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
      ],
    },
  },
});
