"use client";

/**
 * 74LS78 - Dual JK Flip-Flops with Common Clock and Clear
 * 14-pin DIP package
 *
 * Pinout:
 * 1: 1K    14: VCC (not simulated)
 * 2: 1Q    13: CLR
 * 3: 1QN   12: CLK
 * 4: 1J    11: 2K
 * 5: NC    10: 2Q
 * 6: NC     9: 2QN
 * 7: GND    8: 2J
 *
 * Common clock and clear for both flip-flops
 * CLR is active-low
 * Negative-edge triggered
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
    { name: "1K", slot: -3 },
    { name: "1Q", slot: -2, kind: "output" },
    { name: "1QN", slot: -1, kind: "output" },
    { name: "1J", slot: 0 },
  ],
  right: [
    { name: "CLR", slot: -3 },
    { name: "CLK", slot: -2 },
    { name: "2K", slot: -1 },
    { name: "2Q", slot: 0, kind: "output" },
    { name: "2QN", slot: 1, kind: "output" },
    { name: "2J", slot: 2 },
  ],
};

function Component74LS78({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS78" sublabel="Dual JK FF" />
  );
}

export const IC_74LS78_DEFINITION: DeviceDefinition = {
  displayName: "74LS78",
  description: "Dual JK Flip-Flops with Common Clock/Clear (14-pin DIP)",
  isBasic: false,
  category: "74xx-flip-flops",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q1: false,
    q2: false,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = (context.state.get("q1") as boolean) ?? false;
    let q2 = (context.state.get("q2") as boolean) ?? false;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const clr = getSingleInput(context.input, "CLR");

    // Clear is active-low - applies to both flip-flops
    if (clr === false) {
      q1 = false;
      q2 = false;
    } else if (isFallingEdge(prevClk, clk)) {
      // Flip-flop 1
      const j1 = getSingleInput(context.input, "1J");
      const k1 = getSingleInput(context.input, "1K");
      if (j1 === true && k1 === true) {
        q1 = !q1; // Toggle
      } else if (j1 === true) {
        q1 = true; // Set
      } else if (k1 === true) {
        q1 = false; // Reset
      }

      // Flip-flop 2
      const j2 = getSingleInput(context.input, "2J");
      const k2 = getSingleInput(context.input, "2K");
      if (j2 === true && k2 === true) {
        q2 = !q2;
      } else if (j2 === true) {
        q2 = true;
      } else if (k2 === true) {
        q2 = false;
      }
    }

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "1QN": !q1,
        "2Q": q2,
        "2QN": !q2,
      },
      state: { q1, q2, prevClk: clk },
    }];
  },

  Component: Component74LS78,

  testCases: {
    sequences: [
      {
        description: "CLR=L (active-low): clears both FFs",
        initialState: { q1: true, q2: true, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: true }, expectedOutputs: { "1Q": false, "1QN": true, "2Q": false, "2QN": true } },
        ],
      },
      {
        description: "J=1,K=1: toggle on falling edge",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: true, "1J": true, "1K": true, CLK: false }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS78 Demo",
    description: "Dual JK flip-flops with common clock and clear.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 320, y: 80 },
        { id: "D1", type: "FREE_CLOCK", x: 320, y: 120 },
        { id: "D2", type: "74LS78", x: 180, y: 140 },
        { id: "D3", type: "LED", x: 80, y: 100 },
        { id: "D4", type: "LED", x: 80, y: 130 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1K" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "1Q" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QN" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
