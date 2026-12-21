"use client";

/**
 * 74LS121 - Monostable Multivibrator
 * 14-pin DIP package
 *
 * Pinout:
 * 1: Q       14: VCC (not simulated)
 * 2: NC      13: NC
 * 3: A1      12: NC
 * 4: A2      11: REXT/CEXT
 * 5: B       10: CEXT
 * 6: QN       9: RINT
 * 7: GND      8: NC
 *
 * Trigger: A1 AND A2 must be low, then B goes high
 *         OR: B is high, then A1 or A2 goes low
 * Output pulse width determined by external RC (simplified in simulation)
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";
import { TICK_DRIVEN_CONFIG, TICK_DRIVEN_METADATA, TICK_INPUT } from "@/tools/logic/lib/devices/shared/tick-driven";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "Q", slot: -3, kind: "output" },
    { name: "A1", slot: -1 },
    { name: "A2", slot: 0 },
    { name: "B", slot: 1 },
    { name: "QN", slot: 2, kind: "output" },
  ],
  right: [
    { name: "RINT", slot: 1 },
  ],
};

export const IC_74LS121_DEFINITION = defineDipDevice({
  displayName: "74LS121",
  description: "Monostable Multivibrator (14-pin DIP)",
  category: "74xx-special",
  table: PIN_TABLE,
  sublabel: "Monostable",

  getInitialState: () => ({
    triggered: false,
    pulseCount: 0,
    prevA1: false,
    prevA2: false,
    prevB: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let triggered = (context.state.get("triggered") as boolean) ?? false;
    let pulseCount = (context.state.get("pulseCount") as number) ?? 0;
    const prevA1 = context.state.get("prevA1") as boolean | undefined;
    const prevA2 = context.state.get("prevA2") as boolean | undefined;
    const prevB = context.state.get("prevB") as boolean | undefined;

    const a1 = getSingleInput(context.input, "A1") === true;
    const a2 = getSingleInput(context.input, "A2") === true;
    const b = getSingleInput(context.input, "B") === true;

    // Trigger conditions:
    // 1. A1 and A2 both low, B rising edge
    // 2. B high, A1 or A2 falling edge
    const bothALow = !a1 && !a2;
    const bRising = !prevB && b;
    const a1Falling = prevA1 && !a1;
    const a2Falling = prevA2 && !a2;

    // The pulse is counted on the tick, and its count handed back only by the
    // compute that changed it (see tick-driven.ts). It was counted on every
    // compute: the pulse lasted until the inputs had changed twice more, and
    // for good while they were held.
    const state: Record<string, unknown> = { prevA1: a1, prevA2: a2, prevB: b };
    const tick = context.input.has(TICK_INPUT);
    if (!triggered) {
      if ((bothALow && bRising) || (b && (a1Falling || a2Falling))) {
        triggered = true;
        pulseCount = 3; // Simplified pulse duration (3 ticks)
        Object.assign(state, { triggered, pulseCount });
      }
    } else if (tick) {
      pulseCount = Math.max(0, pulseCount - 1);
      triggered = pulseCount > 0;
      Object.assign(state, { triggered, pulseCount });
    }

    const q = triggered;
    // An input change that decides nothing during the pulse leaves the outputs out.
    const speaks = tick || "triggered" in state || !triggered;

    return [{
      ticks: 0,
      output: speaks ? { Q: q, QN: !q } : {},
      state,
    }];
  },

  testCases: {
    sequences: [
      {
        description: "Trigger: A1 AND A2 low, B rising → Q pulse",
        initialState: { triggered: false, pulseCount: 0, prevA1: false, prevA2: false, prevB: false },
        steps: [
          { tick: 0, inputs: { A1: false, A2: false, B: true }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
      {
        description: "The pulse ends by itself: three ticks high with the inputs held, then low",
        initialState: { triggered: false, pulseCount: 0, prevA1: false, prevA2: false, prevB: false },
        steps: [
          { tick: 0, inputs: { A1: false, A2: false, B: true }, expectedOutputs: { Q: true, QN: false } },
          { tick: 1, expectedOutputs: { Q: true, QN: false } },
          { tick: 2, expectedOutputs: { Q: true, QN: false } },
          { tick: 3, expectedOutputs: { Q: false, QN: true } },
          { tick: 6, expectedOutputs: { Q: false, QN: true } },
        ],
      },
      {
        description: "No trigger when A1 or A2 high",
        initialState: { triggered: false, pulseCount: 0, prevA1: false, prevA2: false, prevB: false },
        steps: [
          { tick: 0, inputs: { A1: true, A2: false, B: true }, expectedOutputs: { Q: false, QN: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS121 Demo",
    description: "Monostable multivibrator (one-shot).",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 300, y: 180 },
        { id: "D1", type: "GND", x: 60, y: 130 },
        { id: "D2", type: "FREE_CLOCK", x: 50, y: 180 },
        { id: "D3", type: "74LS121", x: 180, y: 150 },
        { id: "D4", type: "LED", x: 100, y: 100 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "RINT" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "A1" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "A2" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "B" } },
        { from: { deviceId: "D3", pinName: "Q" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },

  extra: {
    getInitialConfig: () => ({ ...TICK_DRIVEN_CONFIG }),
    getConfigMetadata: () => TICK_DRIVEN_METADATA,
  },
});
