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
 * Trigger: the gate (A1 low OR A2 low) AND B high going from false to true,
 * whichever input makes it: B rising with an A low, or an A falling from
 * both high with B high (the function table of the National and Signetics
 * data sheets).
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
    prevGate: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let triggered = (context.state.get("triggered") as boolean) ?? false;
    let pulseCount = (context.state.get("pulseCount") as number) ?? 0;
    const prevGate = context.state.get("prevGate") === true;

    const a1 = getSingleInput(context.input, "A1") === true;
    const a2 = getSingleInput(context.input, "A2") === true;
    const b = getSingleInput(context.input, "B") === true;

    // The trigger gate of the function table: one A low is enough, and B
    // high. A pulse starts where the gate opens. It was "both A low and B
    // rising, or any A falling with B high": one A high blocked a B edge the
    // table triggers on, and an A falling with the other already low, which
    // opens nothing, started a pulse.
    const gate = (!a1 || !a2) && b;

    // The pulse is counted on the tick, and its count handed back only by the
    // compute that changed it (see tick-driven.ts). It was counted on every
    // compute: the pulse lasted until the inputs had changed twice more, and
    // for good while they were held.
    const state: Record<string, unknown> = { prevGate: gate };
    const tick = context.input.has(TICK_INPUT);
    if (!triggered) {
      if (gate && !prevGate) {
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

  // A step's inputs are applied one at a time, each to a part whose other
  // pins still rest HIGH. B comes first where the gate is to stay shut, so
  // that no order of arrival opens it on the way.
  testCases: {
    sequences: [
      {
        description: "Trigger: A1 AND A2 low, B rising → Q pulse",
        initialState: { triggered: false, pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { A1: false, A2: false, B: true }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
      {
        description: "The pulse ends by itself: three ticks high with the inputs held, then low",
        initialState: { triggered: false, pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { A1: false, A2: false, B: true }, expectedOutputs: { Q: true, QN: false } },
          { tick: 1, expectedOutputs: { Q: true, QN: false } },
          { tick: 2, expectedOutputs: { Q: true, QN: false } },
          { tick: 3, expectedOutputs: { Q: false, QN: true } },
          { tick: 6, expectedOutputs: { Q: false, QN: true } },
        ],
      },
      {
        // The table's rows "L X ↑" and "X L ↑": the other A does not matter.
        description: "One A low is enough: A2 low with A1 high, B rising → Q pulse",
        initialState: { triggered: false, pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { B: false, A1: true, A2: false }, expectedOutputs: { Q: false, QN: true } },
          { tick: 1, inputs: { B: true }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
      {
        // The table's row "H H X": no pulse, whatever B does.
        description: "No trigger with both A high: B rising → no pulse",
        initialState: { triggered: false, pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { B: false, A1: true, A2: true }, expectedOutputs: { Q: false, QN: true } },
          { tick: 1, inputs: { B: true }, expectedOutputs: { Q: false, QN: true } },
        ],
      },
      {
        // The table's rows "H ↓ H" and "↓ H H".
        description: "An A falling from both high, with B high → Q pulse",
        initialState: { triggered: false, pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { A1: true, A2: true, B: true }, expectedOutputs: { Q: false, QN: true } },
          { tick: 1, inputs: { A2: false }, expectedOutputs: { Q: true, QN: false } },
        ],
      },
      {
        // With one A low the gate is open already: the other A falling opens nothing.
        description: "The second A falling with the first already low → no new pulse",
        initialState: { triggered: false, pulseCount: 0, prevGate: false },
        steps: [
          { tick: 0, inputs: { A1: false, A2: true, B: true }, expectedOutputs: { Q: true, QN: false } },
          { tick: 3, expectedOutputs: { Q: false, QN: true } },
          { tick: 4, inputs: { A2: false }, expectedOutputs: { Q: false, QN: true } },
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
