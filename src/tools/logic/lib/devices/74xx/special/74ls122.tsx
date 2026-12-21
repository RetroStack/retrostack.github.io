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
    prevB: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let pulseCount = (context.state.get("pulseCount") as number) ?? 0;
    const prevB = context.state.get("prevB") as boolean | undefined;

    const a1 = getSingleInput(context.input, "A1") === true;
    const a2 = getSingleInput(context.input, "A2") === true;
    const b1 = getSingleInput(context.input, "B1") === true;
    const b2 = getSingleInput(context.input, "B2") === true;
    const clr = getSingleInput(context.input, "CLR");

    const bCurrent = b1 || b2;
    // The pulse is counted on the tick, and its count handed back only by the
    // compute that changed it (see tick-driven.ts). It was counted on every
    // compute, so it did not end while the inputs were held.
    const state: Record<string, unknown> = { prevB: bCurrent };

    // Clear overrides everything
    if (clr !== true) {
      pulseCount = state.pulseCount = 0;
    } else {
      // Trigger: A1 AND A2 low, B1 OR B2 rising
      const bothALow = !a1 && !a2;
      const bRising = !prevB && bCurrent;

      if (bothALow && bRising) {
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

  testCases: {
    sequences: [
      {
        description: "CLR=L clears output",
        initialState: { pulseCount: 3, prevB: true },
        steps: [
          { tick: 0, inputs: { CLR: false, A1: false, A2: false, B1: false, B2: false }, expectedOutputs: { Q: false, QN: true } },
        ],
      },
      {
        description: "Trigger: A1 AND A2 low, B rising → Q pulse",
        initialState: { pulseCount: 0, prevB: false },
        steps: [
          { tick: 0, inputs: { CLR: true, A1: false, A2: false, B1: true, B2: false }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
      {
        description: "The pulse ends by itself: four ticks high with the inputs held, then low",
        initialState: { pulseCount: 0, prevB: true },
        steps: [
          { tick: 0, inputs: { CLR: true, A1: false, A2: false, B1: false, B2: false } },
          { tick: 1, inputs: { B1: true }, expectedOutputs: { Q: true, QN: false } },
          { tick: 4, expectedOutputs: { Q: true, QN: false } },
          { tick: 5, expectedOutputs: { Q: false, QN: true } },
        ],
      },
      {
        description: "A trigger during the pulse starts it again from there",
        initialState: { pulseCount: 0, prevB: true },
        steps: [
          { tick: 0, inputs: { CLR: true, A1: false, A2: false, B1: false, B2: false } },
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
