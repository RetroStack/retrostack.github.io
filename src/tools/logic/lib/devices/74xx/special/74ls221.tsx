"use client";

/**
 * 74LS221 - Dual Monostable Multivibrator with Schmitt Trigger
 * 16-pin DIP package
 *
 * Pinout:
 * 1: 1A      16: VCC (not simulated)
 * 2: 1B      15: 2RC
 * 3: 1CLR    14: 2C
 * 4: 1Q      13: 2CLR
 * 5: 1QN     12: 2Q
 * 6: 2C      11: 2QN
 * 7: 2RC     10: 1C
 * 8: GND      9: 1RC
 *
 * Similar to 74LS123 but non-retriggerable with Schmitt trigger inputs
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";
import { TICK_DRIVEN_CONFIG, TICK_DRIVEN_METADATA, TICK_INPUT } from "@/tools/logic/lib/devices/shared/tick-driven";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "1A", slot: -3.5 },
    { name: "1B", slot: -2.5 },
    { name: "1CLR", slot: -1.5 },
    { name: "1Q", slot: -0.5, kind: "output" },
    { name: "1QN", slot: 0.5, kind: "output" },
    { name: "2A", slot: 1.5 },
    { name: "2B", slot: 2.5 },
  ],
  right: [
    { name: "2CLR", slot: -1.5 },
    { name: "2Q", slot: -0.5, kind: "output" },
    { name: "2QN", slot: 0.5, kind: "output" },
  ],
};

export const IC_74LS221_DEFINITION = defineDipDevice({
  displayName: "74LS221",
  description: "Dual Monostable Multivibrator with Schmitt Trigger (16-pin DIP)",
  category: "74xx-special",
  table: PIN_TABLE,
  sublabel: "Dual Mono ST",

  getInitialState: () => ({
    pulse1: 0,
    pulse2: 0,
    prev1A: false,
    prev1B: false,
    prev2A: false,
    prev2B: false,
    locked1: false,
    locked2: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let pulse1 = (context.state.get("pulse1") as number) ?? 0;
    let pulse2 = (context.state.get("pulse2") as number) ?? 0;
    const prev1A = context.state.get("prev1A") as boolean | undefined;
    const prev1B = context.state.get("prev1B") as boolean | undefined;
    const prev2A = context.state.get("prev2A") as boolean | undefined;
    const prev2B = context.state.get("prev2B") as boolean | undefined;
    let locked1 = (context.state.get("locked1") as boolean) ?? false;
    let locked2 = (context.state.get("locked2") as boolean) ?? false;

    const a1 = getSingleInput(context.input, "1A") === true;
    const b1 = getSingleInput(context.input, "1B") === true;
    const clr1 = getSingleInput(context.input, "1CLR");
    const a2 = getSingleInput(context.input, "2A") === true;
    const b2 = getSingleInput(context.input, "2B") === true;
    const clr2 = getSingleInput(context.input, "2CLR");
    // The pulses are counted on the tick, and a count handed back only by the
    // compute that changed it (see tick-driven.ts). They were counted on
    // every compute: one half's pulse was cut short by the other half's
    // inputs, and neither ended while the inputs were held.
    const tick = context.input.has(TICK_INPUT);
    const state: Record<string, unknown> = { prev1A: a1, prev1B: b1, prev2A: a2, prev2B: b2 };

    // Monostable 1 (non-retriggerable)
    // Clear is asserted at low and at nothing else: an Invalid clear cut
    // the pulse short, where most parts take an Invalid control for released.
    if (clr1 === false) {
      pulse1 = state.pulse1 = 0;
      locked1 = state.locked1 = false;
    } else if (pulse1 > 0) {
      if (tick) {
        pulse1 = state.pulse1 = pulse1 - 1;
        if (pulse1 === 0) locked1 = state.locked1 = false;
      }
    } else if (!locked1) {
      const aFalling = prev1A && !a1;
      const bRising = !prev1B && b1;
      if ((aFalling && b1) || (bRising && !a1)) {
        pulse1 = state.pulse1 = 4;
        locked1 = state.locked1 = true;
      }
    }

    // Monostable 2 (non-retriggerable)
    if (clr2 === false) {
      pulse2 = state.pulse2 = 0;
      locked2 = state.locked2 = false;
    } else if (pulse2 > 0) {
      if (tick) {
        pulse2 = state.pulse2 = pulse2 - 1;
        if (pulse2 === 0) locked2 = state.locked2 = false;
      }
    } else if (!locked2) {
      const aFalling = prev2A && !a2;
      const bRising = !prev2B && b2;
      if ((aFalling && b2) || (bRising && !a2)) {
        pulse2 = state.pulse2 = 4;
        locked2 = state.locked2 = true;
      }
    }

    const q1 = pulse1 > 0;
    const q2 = pulse2 > 0;
    // An input change that decides nothing for a half during its pulse leaves that half's outputs out.
    const speaks1 = tick || "pulse1" in state || !q1;
    const speaks2 = tick || "pulse2" in state || !q2;

    return [{
      ticks: 0,
      output: {
        ...(speaks1 && { "1Q": q1, "1QN": !q1 }),
        ...(speaks2 && { "2Q": q2, "2QN": !q2 }),
      },
      state,
    }];
  },

  testCases: {
    sequences: [
      {
        description: "1CLR=L clears output 1",
        initialState: { pulse1: 3, pulse2: 0, prev1A: false, prev1B: true, prev2A: false, prev2B: false, locked1: true, locked2: false },
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1A": false, "1B": false }, expectedOutputs: { "1Q": false, "1QN": true } },
        ],
      },
      {
        description: "Trigger mono 1: A low, B rising",
        initialState: { pulse1: 0, pulse2: 0, prev1A: false, prev1B: false, prev2A: false, prev2B: false, locked1: false, locked2: false },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1A": false, "1B": true }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
      {
        description: "The pulse ends by itself: four ticks high with the inputs held, then low",
        initialState: { pulse1: 0, pulse2: 0, prev1A: true, prev1B: true, prev2A: true, prev2B: true, locked1: false, locked2: false },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1B": false, "1A": false, "2CLR": true, "2B": false, "2A": false } },
          { tick: 1, inputs: { "1B": true }, expectedOutputs: { "1Q": true, "1QN": false } },
          { tick: 4, expectedOutputs: { "1Q": true } },
          { tick: 5, expectedOutputs: { "1Q": false, "1QN": true } },
        ],
      },
      {
        description: "A trigger during the pulse does not start it again",
        initialState: { pulse1: 0, pulse2: 0, prev1A: true, prev1B: true, prev2A: true, prev2B: true, locked1: false, locked2: false },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1B": false, "1A": false } },
          { tick: 1, inputs: { "1B": true }, expectedOutputs: { "1Q": true } },
          { tick: 2, inputs: { "1B": false }, expectedOutputs: { "1Q": true } },
          { tick: 3, inputs: { "1B": true }, expectedOutputs: { "1Q": true } },
          { tick: 5, expectedOutputs: { "1Q": false } },
        ],
      },
      {
        description: "One half's pulse is as long whatever the other half's inputs do",
        initialState: { pulse1: 0, pulse2: 0, prev1A: true, prev1B: true, prev2A: true, prev2B: true, locked1: false, locked2: false },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1B": false, "1A": false, "2CLR": true, "2B": false, "2A": true } },
          { tick: 1, inputs: { "1B": true }, expectedOutputs: { "1Q": true } },
          { tick: 2, inputs: { "2B": true }, expectedOutputs: { "1Q": true, "2Q": false } },
          { tick: 3, inputs: { "2B": false }, expectedOutputs: { "1Q": true } },
          { tick: 4, inputs: { "2B": true }, expectedOutputs: { "1Q": true } },
          { tick: 5, expectedOutputs: { "1Q": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS221 Demo",
    description: "Dual monostable with Schmitt trigger inputs.",
    width: 400,
    height: 340,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 300, y: 120 },
        { id: "D1", type: "GND", x: 60, y: 100 },
        { id: "D2", type: "FREE_CLOCK", x: 50, y: 140 },
        { id: "D3", type: "74LS221", x: 180, y: 160 },
        { id: "D4", type: "LED", x: 100, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1A" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1B" } },
        { from: { deviceId: "D3", pinName: "1Q" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },

  extra: {
    getInitialConfig: () => ({ ...TICK_DRIVEN_CONFIG }),
    getConfigMetadata: () => TICK_DRIVEN_METADATA,
  },
});
