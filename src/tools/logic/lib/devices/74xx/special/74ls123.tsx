"use client";

/**
 * 74LS123 - Dual Retriggerable Monostable Multivibrator
 * 16-pin DIP package
 *
 * Pinout:
 * 1: 1A      16: VCC (not simulated)
 * 2: 1B      15: 2RC
 * 3: 1CLR    14: 2C
 * 4: 1QN     13: 2CLR
 * 5: 2Q      12: 2QN
 * 6: 2C      11: 1Q
 * 7: 2RC     10: 1C
 * 8: GND      9: 1RC
 *
 * Two independent retriggerable monostables
 * A = Trigger input (active-low)
 * B = Trigger input (active-high)
 * CLR = Clear (active-low)
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "1A", slot: -3.5 },
    { name: "1B", slot: -2.5 },
    { name: "1CLR", slot: -1.5 },
    { name: "1QN", slot: -0.5, kind: "output" },
    { name: "2Q", slot: 0.5, kind: "output" },
    { name: "2A", slot: 1.5 },
    { name: "2B", slot: 2.5 },
  ],
  right: [
    { name: "2CLR", slot: -1.5 },
    { name: "2QN", slot: -0.5, kind: "output" },
    { name: "1Q", slot: 0.5, kind: "output" },
  ],
};

function Component74LS123({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS123" sublabel="Dual Mono" />
  );
}

export const IC_74LS123_DEFINITION: DeviceDefinition = {
  displayName: "74LS123",
  description: "Dual Retriggerable Monostable Multivibrator (16-pin DIP)",
  isBasic: false,
  category: "74xx-special",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    pulse1: 0,
    pulse2: 0,
    prev1A: false,
    prev1B: false,
    prev2A: false,
    prev2B: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let pulse1 = (context.state.get("pulse1") as number) ?? 0;
    let pulse2 = (context.state.get("pulse2") as number) ?? 0;
    const prev1A = context.state.get("prev1A") as boolean | undefined;
    const prev1B = context.state.get("prev1B") as boolean | undefined;
    const prev2A = context.state.get("prev2A") as boolean | undefined;
    const prev2B = context.state.get("prev2B") as boolean | undefined;

    const a1 = getSingleInput(context.input, "1A") === true;
    const b1 = getSingleInput(context.input, "1B") === true;
    const clr1 = getSingleInput(context.input, "1CLR");
    const a2 = getSingleInput(context.input, "2A") === true;
    const b2 = getSingleInput(context.input, "2B") === true;
    const clr2 = getSingleInput(context.input, "2CLR");

    // Monostable 1
    if (clr1 !== true) {
      pulse1 = 0;
    } else {
      // Trigger: A falling edge while B high, or B rising edge while A low
      const aFalling = prev1A && !a1;
      const bRising = !prev1B && b1;
      if ((aFalling && b1) || (bRising && !a1)) {
        pulse1 = 4;
      } else if (pulse1 > 0) {
        pulse1--;
      }
    }

    // Monostable 2
    if (clr2 !== true) {
      pulse2 = 0;
    } else {
      const aFalling = prev2A && !a2;
      const bRising = !prev2B && b2;
      if ((aFalling && b2) || (bRising && !a2)) {
        pulse2 = 4;
      } else if (pulse2 > 0) {
        pulse2--;
      }
    }

    const q1 = pulse1 > 0;
    const q2 = pulse2 > 0;

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "1QN": !q1,
        "2Q": q2,
        "2QN": !q2,
      },
      state: { pulse1, pulse2, prev1A: a1, prev1B: b1, prev2A: a2, prev2B: b2 },
    }];
  },

  Component: Component74LS123,

  testCases: {
    sequences: [
      {
        description: "1CLR=L clears output 1",
        initialState: { pulse1: 3, pulse2: 0, prev1A: false, prev1B: true, prev2A: false, prev2B: false },
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1A": false, "1B": false }, expectedOutputs: { "1Q": false, "1QN": true } },
        ],
      },
      {
        description: "Trigger mono 1: A low, B rising",
        initialState: { pulse1: 0, pulse2: 0, prev1A: false, prev1B: false, prev2A: false, prev2B: false },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1A": false, "1B": true }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS123 Demo",
    description: "Dual retriggerable monostable multivibrator.",
    width: 400,
    height: 340,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 300, y: 120 },
        { id: "D1", type: "GND", x: 60, y: 100 },
        { id: "D2", type: "FREE_CLOCK", x: 50, y: 140 },
        { id: "D3", type: "74LS123", x: 180, y: 160 },
        { id: "D4", type: "LED", x: 320, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1A" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1B" } },
        { from: { deviceId: "D3", pinName: "1Q" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
