"use client";

/**
 * 74LS113 - Dual JK Edge-Triggered Flip-Flops with Preset
 * 14-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: 1CLK   14: VCC (not simulated)
 * 2: 1K     13: 1PRE
 * 3: 1J     12: 1Q
 * 4: 1PRE   11: 1QN
 * 5: 2Q     10: 2CLK
 * 6: 2QN     9: 2K
 * 7: GND     8: 2J
 *
 * Note: Simplified pinout for simulation
 * Negative-edge triggered JK flip-flops with asynchronous preset
 * PRE is active-low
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
    { name: "1CLK", slot: -3 },
    { name: "1K", slot: -2 },
    { name: "1J", slot: -1 },
    { name: "1PRE", slot: 0 },
    { name: "2Q", slot: 1, kind: "output" },
    { name: "2QN", slot: 2, kind: "output" },
  ],
  right: [
    { name: "1Q", slot: -3, kind: "output" },
    { name: "1QN", slot: -2, kind: "output" },
    { name: "2CLK", slot: -1 },
    { name: "2K", slot: 0 },
    { name: "2J", slot: 1 },
    { name: "2PRE", slot: 2 },
  ],
};

function Component74LS113({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS113" sublabel="Dual JK PRE" />
  );
}

export const IC_74LS113_DEFINITION: DeviceDefinition = {
  displayName: "74LS113",
  description: "Dual JK Flip-Flops with Preset (14-pin DIP)",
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
    const pre1 = getSingleInput(context.input, "1PRE");
    const pre2 = getSingleInput(context.input, "2PRE");

    // Flip-flop 1
    if (pre1 === false) {
      // Asynchronous preset (active-low)
      q1 = true;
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
    }

    // Flip-flop 2
    if (pre2 === false) {
      // Asynchronous preset (active-low)
      q2 = true;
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

  Component: Component74LS113,

  testCases: {
    sequences: [
      {
        description: "1PRE=L (active-low): presets 1Q",
        initialState: { q1: false, q2: false, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { "1PRE": false, "1CLK": true }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
      {
        description: "J=1,K=1: toggle on falling edge",
        initialState: { q1: false, q2: false, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { "1PRE": true, "1J": true, "1K": true, "1CLK": false }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
      {
        description: "J=1,K=0: set on falling edge",
        initialState: { q1: false, q2: false, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { "1PRE": true, "1J": true, "1K": false, "1CLK": false }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
      {
        description: "J=0,K=1: reset on falling edge",
        initialState: { q1: true, q2: false, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { "1PRE": true, "1J": false, "1K": true, "1CLK": false }, expectedOutputs: { "1Q": false, "1QN": true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS113 Demo",
    description: "Dual JK flip-flops with preset, negative-edge triggered.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "FREE_CLOCK", x: 50, y: 60 },
        { id: "D2", type: "74LS113", x: 180, y: 140 },
        { id: "D3", type: "LED", x: 300, y: 80 },
        { id: "D4", type: "LED", x: 300, y: 120 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1PRE" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1K" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CLK" } },
        { from: { deviceId: "D2", pinName: "1Q" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QN" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
