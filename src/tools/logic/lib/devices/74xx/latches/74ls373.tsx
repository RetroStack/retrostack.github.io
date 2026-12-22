"use client";

/**
 * 74LS373 - Octal Transparent Latch with Tri-State Outputs
 * 20-pin DIP package (real IC pinout)
 * 8-bit transparent latch with output enable
 *
 * Pinout:
 * 1: OE     20: VCC (not simulated)
 * 2: Q0     19: Q7
 * 3: D0     18: D7
 * 4: D1     17: D6
 * 5: Q1     16: Q6
 * 6: Q2     15: Q5
 * 7: D2     14: D5
 * 8: D3     13: D4
 * 9: Q3     12: Q4
 * 10: GND   11: LE (Latch Enable)
 *
 * LE high = transparent, LE low = latched
 * OE low = outputs enabled, OE high = high-Z
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const BODY_WIDTH = 60;

const PIN_TABLE: DipPinTable = {
  pinCount: 20,
  left: [
    { name: "OE", slot: -4.5 },
    { name: "Q0", slot: -3.5, kind: "output" },
    { name: "D0", slot: -2.5 },
    { name: "D1", slot: -1.5 },
    { name: "Q1", slot: -0.5, kind: "output" },
    { name: "Q2", slot: 0.5, kind: "output" },
    { name: "D2", slot: 1.5 },
    { name: "D3", slot: 2.5 },
    { name: "Q3", slot: 3.5, kind: "output" },
  ],
  right: [
    { name: "Q7", slot: -4.5, kind: "output" },
    { name: "D7", slot: -3.5 },
    { name: "D6", slot: -2.5 },
    { name: "Q6", slot: -1.5, kind: "output" },
    { name: "Q5", slot: -0.5, kind: "output" },
    { name: "D5", slot: 0.5 },
    { name: "D4", slot: 1.5 },
    { name: "Q4", slot: 2.5, kind: "output" },
    { name: "LE", slot: 3.5 },
  ],
};

export const IC_74LS373_DEFINITION = defineDipDevice({
  displayName: "74LS373",
  description: "Octal Transparent Latch with Tri-State (20-pin DIP)",
  category: "74xx-latches",
  table: PIN_TABLE,

  getInitialState: () => ({
    latch: 0,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let latch = (context.state.get("latch") as number) ?? 0;

    const le = getSingleInput(context.input, "LE");
    const oe = getSingleInput(context.input, "OE");

    // When LE is high, latch is transparent (pass-through)
    if (le === true) {
      latch = 0;
      for (let i = 0; i < 8; i++) {
        const d = getSingleInput(context.input, `D${i}`);
        if (d === true) {
          latch |= (1 << i);
        }
      }
    }

    // Output depends on OE
    const output: Record<string, LogicValue> = {};
    for (let i = 0; i < 8; i++) {
      if (oe !== false) {
        // High impedance unless OE is low: an Invalid OE enabled the
        // outputs, where an enable asserts at its one level only
        output[`Q${i}`] = null;
      } else {
        // Normal output
        output[`Q${i}`] = (latch & (1 << i)) !== 0;
      }
    }

    return [{
      ticks: 0,
      output,
      state: { latch },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "Transparent when LE is high",
        steps: [
          { tick: 0, inputs: { OE: false, LE: true, D0: true, D1: false, D2: true, D3: false }, expectedOutputs: { Q0: true, Q1: false, Q2: true, Q3: false } },
        ],
      },
      {
        description: "Latches data when LE goes low",
        steps: [
          { tick: 0, inputs: { OE: false, LE: true, D0: true, D1: true, D2: false, D3: false } },
          { tick: 1, inputs: { OE: false, LE: false, D0: false, D1: false, D2: true, D3: true }, expectedOutputs: { Q0: true, Q1: true, Q2: false, Q3: false } },
        ],
      },
      {
        description: "OE high = high-Z outputs",
        initialState: { latch: 0x0F },
        steps: [
          { tick: 0, inputs: { OE: true, LE: false, D0: false }, expectedOutputs: { Q0: null, Q1: null, Q2: null, Q3: null } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS373 Demo",
    description: "8-bit transparent latch. LE high = transparent, LE low = hold.",
    width: 450,
    height: 450,
    schematic: {
      version: 1,
      nextDeviceId: 9,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 60 },
        { id: "D1", type: "PUSH_BUTTON", x: 320, y: 300 },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 180, config: { switchCount: 4 } },
        { id: "D3", type: "74LS373", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 60, y: 130 },
        { id: "D5", type: "LED", x: 60, y: 175 },
        { id: "D6", type: "LED", x: 60, y: 220 },
        { id: "D7", type: "LED", x: 60, y: 285 },
        // An open switch drives nothing, and a TTL input left open reads HIGH. With
        // ground on the switch's other side, closing it takes the input LOW.
        { id: "D8", type: "GND", x: 290, y: 370 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "OE" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D3", pinName: "LE" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "D0" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "D1" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "D2" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "D3" } },
        { from: { deviceId: "D3", pinName: "Q0" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q2" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q3" }, to: { deviceId: "D7", pinName: "IN" } },
        { from: { deviceId: "D8", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
      ],
    },
  },

  renderBody: ({ mode, context }) => {
    // Show latch value
    const latch = context.state.get("latch") as number ?? 0;
    return (
      mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {latch.toString(16).toUpperCase().padStart(2, '0')}
        </text>
      )
    );
  },
});
