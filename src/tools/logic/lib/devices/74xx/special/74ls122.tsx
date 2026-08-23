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

function Component74LS122({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS122" sublabel="Retrig Mono" />
  );
}

export const IC_74LS122_DEFINITION: DeviceDefinition = {
  displayName: "74LS122",
  description: "Retriggerable Monostable Multivibrator (14-pin DIP)",
  isBasic: false,
  category: "74xx-special",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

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

    // Clear overrides everything
    if (clr !== true) {
      pulseCount = 0;
    } else {
      // Trigger: A1 AND A2 low, B1 OR B2 rising
      const bothALow = !a1 && !a2;
      const bCurrent = b1 || b2;
      const bRising = !prevB && bCurrent;

      if (bothALow && bRising) {
        // Retrigger - reset pulse count
        pulseCount = 4; // Simplified pulse duration
      } else if (pulseCount > 0) {
        pulseCount--;
      }
    }

    const q = pulseCount > 0;
    const bCurrent = (getSingleInput(context.input, "B1") === true) ||
                     (getSingleInput(context.input, "B2") === true);

    return [{
      ticks: 0,
      output: {
        Q: q,
        QN: !q,
      },
      state: { pulseCount, prevB: bCurrent },
    }];
  },

  Component: Component74LS122,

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
};
