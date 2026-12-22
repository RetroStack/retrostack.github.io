"use client";

/**
 * 74LS375 - Quad Bistable Latch
 * 16-pin DIP package
 *
 * Pinout:
 * 1: 1D     16: VCC (not simulated)
 * 2: 1QN    15: 4D
 * 3: 1Q     14: 4QN
 * 4: G12    13: 4Q
 * 5: 2Q     12: G34
 * 6: 2QN    11: 3Q
 * 7: 2D     10: 3QN
 * 8: GND     9: 3D
 *
 * G12 = Enable for latches 1 and 2
 * G34 = Enable for latches 3 and 4
 * When G is high, outputs follow inputs (transparent)
 * When G goes low, outputs are latched
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "1D", slot: -3.5 },
    { name: "1QN", slot: -2.5, kind: "output" },
    { name: "1Q", slot: -1.5, kind: "output" },
    { name: "G12", slot: -0.5 },
    { name: "2Q", slot: 0.5, kind: "output" },
    { name: "2QN", slot: 1.5, kind: "output" },
    { name: "2D", slot: 2.5 },
  ],
  right: [
    { name: "4D", slot: -3.5 },
    { name: "4QN", slot: -2.5, kind: "output" },
    { name: "4Q", slot: -1.5, kind: "output" },
    { name: "G34", slot: -0.5 },
    { name: "3Q", slot: 0.5, kind: "output" },
    { name: "3QN", slot: 1.5, kind: "output" },
    { name: "3D", slot: 2.5 },
  ],
};

export const IC_74LS375_DEFINITION = defineDipDevice({
  displayName: "74LS375",
  description: "Quad Bistable Latch (16-pin DIP)",
  category: "74xx-latches",
  table: PIN_TABLE,
  sublabel: "Quad Latch",

  getInitialState: () => ({
    q1: false,
    q2: false,
    q3: false,
    q4: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = (context.state.get("q1") as boolean) ?? false;
    let q2 = (context.state.get("q2") as boolean) ?? false;
    let q3 = (context.state.get("q3") as boolean) ?? false;
    let q4 = (context.state.get("q4") as boolean) ?? false;

    const g12 = getSingleInput(context.input, "G12");
    const g34 = getSingleInput(context.input, "G34");

    // When enable is high, latches are transparent
    if (g12 === true) {
      q1 = getSingleInput(context.input, "1D") === true;
      q2 = getSingleInput(context.input, "2D") === true;
    }
    if (g34 === true) {
      q3 = getSingleInput(context.input, "3D") === true;
      q4 = getSingleInput(context.input, "4D") === true;
    }

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "1QN": !q1,
        "2Q": q2,
        "2QN": !q2,
        "3Q": q3,
        "3QN": !q3,
        "4Q": q4,
        "4QN": !q4,
      },
      state: { q1, q2, q3, q4 },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "G12=H (transparent): 1Q follows 1D",
        steps: [
          { tick: 0, inputs: { G12: true, "1D": true }, expectedOutputs: { "1Q": true, "1QN": false } },
          { tick: 1, inputs: { G12: true, "1D": false }, expectedOutputs: { "1Q": false, "1QN": true } },
        ],
      },
      {
        description: "G12=L (latched): 1Q holds",
        initialState: { q1: true, q2: false, q3: false, q4: false },
        steps: [
          { tick: 0, inputs: { G12: false, "1D": false }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS375 Demo",
    description: "Quad bistable latch. G=H is transparent, G=L latches data.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        // The switch is passive, and an open TTL input reads HIGH: open, the
        // latch is transparent. The far side is ground, so closing the switch
        // takes G12 LOW and the latch holds. With VCC there G12 read HIGH
        // either way and the latch could not be seen to hold.
        { id: "D5", type: "GND", x: 20, y: 230 },
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 100, config: { switchCount: 2 } },
        { id: "D1", type: "SPST_SWITCH", x: 50, y: 160 },
        { id: "D2", type: "74LS375", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 100, y: 140 },
        { id: "D4", type: "LED", x: 100, y: 200 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D2", pinName: "1D" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D2", pinName: "2D" } },
        { from: { deviceId: "D5", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D2", pinName: "G12" } },
        { from: { deviceId: "D2", pinName: "1Q" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "2Q" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
