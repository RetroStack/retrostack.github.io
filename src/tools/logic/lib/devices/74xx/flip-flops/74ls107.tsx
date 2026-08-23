"use client";

/**
 * 74LS107 - Dual JK Flip-Flops with Clear
 * 14-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1J     14: VCC (not simulated)
 * 2: 1QN    13: 1CLR
 * 3: 1Q     12: 1CLK
 * 4: 1K     11: 2K
 * 5: 2Q     10: 2CLK
 * 6: 2QN     9: 2CLR
 * 7: GND     8: 2J
 *
 * Negative-edge triggered JK flip-flops with asynchronous clear
 * CLR is active-low
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isFallingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "1J", slot: -3 },
    { name: "1QN", slot: -2, kind: "output" },
    { name: "1Q", slot: -1, kind: "output" },
    { name: "1K", slot: 0 },
    { name: "2Q", slot: 1, kind: "output" },
    { name: "2QN", slot: 2, kind: "output" },
  ],
  right: [
    { name: "1CLR", slot: -3 },
    { name: "1CLK", slot: -2 },
    { name: "2K", slot: -1 },
    { name: "2CLK", slot: 0 },
    { name: "2CLR", slot: 1 },
    { name: "2J", slot: 2 },
  ],
};

function Component74LS107({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS107" sublabel="Dual JK FF" />
  );
}

export const IC_74LS107_DEFINITION: DeviceDefinition = {
  displayName: "74LS107",
  description: "Dual JK Flip-Flops with Clear (14-pin DIP)",
  isBasic: false,
  category: "74xx-flip-flops",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q1: false,
    q2: false,
    prevClk1: false,
    prevClk2: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = (context.state.get("q1") as boolean) ?? false;
    let q2 = (context.state.get("q2") as boolean) ?? false;
    const prevClk1 = context.state.get("prevClk1") as boolean | undefined;
    const prevClk2 = context.state.get("prevClk2") as boolean | undefined;

    const clk1 = getSingleInput(context.input, "1CLK");
    const clk2 = getSingleInput(context.input, "2CLK");
    const clr1 = getSingleInput(context.input, "1CLR");
    const clr2 = getSingleInput(context.input, "2CLR");

    // Flip-flop 1
    if (clr1 === false) {
      // Asynchronous clear (active-low)
      q1 = false;
    } else if (isFallingEdge(prevClk1, clk1)) {
      const j1 = getSingleInput(context.input, "1J");
      const k1 = getSingleInput(context.input, "1K");
      if (j1 === true && k1 === true) {
        q1 = !q1; // Toggle
      } else if (j1 === true) {
        q1 = true; // Set
      } else if (k1 === true) {
        q1 = false; // Reset
      }
      // J=K=0: Hold (no change)
    }

    // Flip-flop 2
    if (clr2 === false) {
      // Asynchronous clear (active-low)
      q2 = false;
    } else if (isFallingEdge(prevClk2, clk2)) {
      const j2 = getSingleInput(context.input, "2J");
      const k2 = getSingleInput(context.input, "2K");
      if (j2 === true && k2 === true) {
        q2 = !q2; // Toggle
      } else if (j2 === true) {
        q2 = true; // Set
      } else if (k2 === true) {
        q2 = false; // Reset
      }
      // J=K=0: Hold (no change)
    }

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "1QN": !q1,
        "2Q": q2,
        "2QN": !q2,
      },
      state: { q1, q2, prevClk1: clk1, prevClk2: clk2 },
    }];
  },

  Component: Component74LS107,

  testCases: {
    sequences: [
      {
        description: "1CLR=L (active-low): clears 1Q",
        initialState: { q1: true, q2: false, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1CLK": true }, expectedOutputs: { "1Q": false, "1QN": true } },
        ],
      },
      {
        description: "J=1,K=1: toggle on falling edge",
        initialState: { q1: false, q2: false, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1J": true, "1K": true, "1CLK": false }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS107 Demo",
    description: "Dual JK flip-flops, negative-edge triggered with clear.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "FREE_CLOCK", x: 320, y: 100 },
        { id: "D2", type: "74LS107", x: 180, y: 140 },
        { id: "D3", type: "LED", x: 80, y: 120 },
        { id: "D4", type: "LED", x: 80, y: 160 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1K" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CLK" } },
        { from: { deviceId: "D2", pinName: "1Q" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QN" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
