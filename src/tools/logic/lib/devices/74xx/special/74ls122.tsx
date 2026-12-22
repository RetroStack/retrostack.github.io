"use client";

/**
 * 74LS122 - Retriggerable Monostable Multivibrator
 * 14-pin DIP package
 *
 * Pinout:
 * 1: A1      14: VCC (not simulated)
 * 2: A2      13: NC
 * 3: B1      12: NC
 * 4: B2      11: CEXT
 * 5: CLR     10: NC
 * 6: QN       9: REXT/CEXT
 * 7: GND      8: Q
 *
 * Retriggerable: can extend pulse by re-triggering
 * CLR = Clear (active-low, resets output)
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";
import { TICK_DRIVEN_CONFIG, TICK_DRIVEN_METADATA, TICK_INPUT } from "@/tools/logic/lib/devices/shared/tick-driven";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "A1", slot: -3 },
    { name: "A2", slot: -2 },
    { name: "B1", slot: -1 },
    { name: "B2", slot: 0 },
    { name: "CLR", slot: 1 },
    { name: "QN", slot: 2, kind: "output" },
  ],
  right: [
    { name: "Q", slot: 2, kind: "output" },
  ],
};

export const IC_74LS122_DEFINITION = defineDipDevice({
  displayName: "74LS122",
  description: "Retriggerable Monostable Multivibrator (14-pin DIP)",
  category: "74xx-special",
  table: PIN_TABLE,
  sublabel: "Retrig Mono",

  getInitialState: () => ({
    pulseCount: 0,
    prevGate: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let pulseCount = (context.state.get("pulseCount") as number) ?? 0;
    const prevGate = context.state.get("prevGate") === true;

    const a1 = getSingleInput(context.input, "A1") === true;
    const a2 = getSingleInput(context.input, "A2") === true;
    const b1 = getSingleInput(context.input, "B1") === true;
    const b2 = getSingleInput(context.input, "B2") === true;
    const clr = getSingleInput(context.input, "CLR");

    // The trigger gate of the function table: clear high, one A low, and
    // both B high. A pulse starts, or starts again, where the gate opens,
    // whichever input opens it. It was "both A low and either B rising": one
    // A high blocked the trigger, one B high was taken for both, and neither
    // an A falling nor clear rising started a pulse.
    const gate = clr === true && (!a1 || !a2) && b1 && b2;
    // The pulse is counted on the tick, and its count handed back only by the
    // compute that changed it (see tick-driven.ts). It was counted on every
    // compute, so it did not end while the inputs were held.
    const state: Record<string, unknown> = { prevGate: gate };

    // Clear overrides everything. It is asserted at low and at nothing
    // else: an Invalid clear cut the pulse short, where most parts take an
    // Invalid control for released.
    if (clr === false) {
      pulseCount = state.pulseCount = 0;
    } else {
      if (gate && !prevGate) {
        // Retrigger - reset pulse count
        pulseCount = state.pulseCount = 4; // Simplified pulse duration
      } else if (context.input.has(TICK_INPUT) && pulseCount > 0) {
        pulseCount = state.pulseCount = pulseCount - 1;
      }
    }

    const q = pulseCount > 0;
    // An input change that decides nothing during the pulse leaves the outputs out.
    const speaks = context.input.has(TICK_INPUT) || "pulseCount" in state || !q;

    return [{
      ticks: 0,
      output: speaks ? { Q: q, QN: !q } : {},
      state,
    }];
  },

  // A step's inputs are applied one at a time, each to a part whose other
  // pins still rest HIGH. The B inputs come first where the gate is to stay
  // shut, so that no order of arrival opens it on the way.
  testCases: {
    sequences: [
      {
        description: "CLR=L clears output",
        initialState: { pulseCount: 3, prevGate: true },
        steps: [
          { tick: 0, inputs: { CLR: false, A1: false, A2: false, B1: true, B2: true }, expectedOutputs: { Q: false, QN: true } },
        ],
      },
      {
        description: "Trigger: A1 AND A2 low, B2 high, B1 rising → Q pulse",
        initialState: { pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { B1: false, B2: true, CLR: true, A1: false, A2: false }, expectedOutputs: { Q: false, QN: true } },
          { tick: 1, inputs: { B1: true }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
      {
        // The table's rows "H L X ↑ H" and "H X L ↑ H": the other A does not matter.
        description: "One A low is enough: A2 low with A1 high, B1 rising → Q pulse",
        initialState: { pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { B1: false, B2: true, CLR: true, A1: true, A2: false }, expectedOutputs: { Q: false, QN: true } },
          { tick: 1, inputs: { B1: true }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
      {
        // The table's rows "X X X L X" and "X X X X L": either B low holds the output low.
        description: "Both B must be high: B1 rising with B2 low → no pulse",
        initialState: { pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { B1: false, B2: false, CLR: true, A1: false, A2: false }, expectedOutputs: { Q: false, QN: true } },
          { tick: 1, inputs: { B1: true }, expectedOutputs: { Q: false, QN: true } },
        ],
      },
      {
        // The table's rows "H H ↓ H H" and "H ↓ H H H".
        description: "An A falling from both high, with both B high → Q pulse",
        initialState: { pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { CLR: true, A1: true, A2: true, B1: true, B2: true }, expectedOutputs: { Q: false, QN: true } },
          { tick: 1, inputs: { A1: false }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
      {
        // The table's rows "↑ L X H H" and "↑ X L H H".
        description: "CLR rising with an A low and both B high → Q pulse",
        initialState: { pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { CLR: false, A1: false, A2: true, B1: true, B2: true }, expectedOutputs: { Q: false, QN: true } },
          { tick: 1, inputs: { CLR: true }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
      {
        description: "The pulse ends by itself: four ticks high with the inputs held, then low",
        initialState: { pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { B1: false, B2: true, CLR: true, A1: false, A2: false } },
          { tick: 1, inputs: { B1: true }, expectedOutputs: { Q: true, QN: false } },
          { tick: 4, expectedOutputs: { Q: true, QN: false } },
          { tick: 5, expectedOutputs: { Q: false, QN: true } },
        ],
      },
      {
        description: "A trigger during the pulse starts it again from there",
        initialState: { pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { B1: false, B2: true, CLR: true, A1: false, A2: false } },
          { tick: 1, inputs: { B1: true }, expectedOutputs: { Q: true } },
          { tick: 2, inputs: { B1: false }, expectedOutputs: { Q: true } },
          { tick: 3, inputs: { B1: true }, expectedOutputs: { Q: true } },
          { tick: 6, expectedOutputs: { Q: true } },
          { tick: 7, expectedOutputs: { Q: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS122 Demo",
    description: "Retriggerable monostable multivibrator.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 180 },
        { id: "D1", type: "GND", x: 60, y: 100 },
        { id: "D2", type: "FREE_CLOCK", x: 50, y: 140 },
        { id: "D3", type: "74LS122", x: 180, y: 150 },
        { id: "D4", type: "LED", x: 320, y: 200 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "A1" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "A2" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "B1" } },
        { from: { deviceId: "D3", pinName: "Q" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },

  extra: {
    getInitialConfig: () => ({ ...TICK_DRIVEN_CONFIG }),
    getConfigMetadata: () => TICK_DRIVEN_METADATA,
  },
});
