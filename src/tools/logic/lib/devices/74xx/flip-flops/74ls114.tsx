"use client";

/**
 * 74LS114 - Dual JK Edge-Triggered Flip-Flops with Preset, Clear, Common Clock
 * 14-pin DIP package
 *
 * Pinout:
 * 1: 1PRE   14: VCC (not simulated)
 * 2: 1J     13: 1CLR
 * 3: 1K     12: 2CLR
 * 4: CLK    11: 2K
 * 5: 2J     10: 2PRE
 * 6: 2QN     9: 1QN
 * 7: GND     8: 1Q
 *
 * Note: Common clock for both flip-flops
 * Negative-edge triggered JK flip-flops with asynchronous preset and clear
 * PRE and CLR are active-low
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
    { name: "1PRE", slot: -3 },
    { name: "1J", slot: -2 },
    { name: "1K", slot: -1 },
    { name: "CLK", slot: 0 },
    { name: "2J", slot: 1 },
    { name: "2QN", slot: 2, kind: "output" },
  ],
  right: [
    { name: "1CLR", slot: -3 },
    { name: "2CLR", slot: -2 },
    { name: "2K", slot: -1 },
    { name: "2PRE", slot: 0 },
    { name: "1QN", slot: 1, kind: "output" },
    { name: "1Q", slot: 2, kind: "output" },
  ],
};

function Component74LS114({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS114" sublabel="Dual JK FF" />
  );
}

export const IC_74LS114_DEFINITION: DeviceDefinition = {
  displayName: "74LS114",
  description: "Dual JK Flip-Flops with Preset/Clear/Common Clock (14-pin DIP)",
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
    const pre1 = getSingleInput(context.input, "1PRE");
    const clr1 = getSingleInput(context.input, "1CLR");
    const pre2 = getSingleInput(context.input, "2PRE");
    const clr2 = getSingleInput(context.input, "2CLR");

    // Flip-flop 1
    if (clr1 === false && pre1 === false) {
      // Invalid state - both low, outputs go high
      q1 = true;
    } else if (clr1 === false) {
      // Asynchronous clear (active-low)
      q1 = false;
    } else if (pre1 === false) {
      // Asynchronous preset (active-low)
      q1 = true;
    } else if (isFallingEdge(prevClk, clk)) {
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
    if (clr2 === false && pre2 === false) {
      q2 = true;
    } else if (clr2 === false) {
      q2 = false;
    } else if (pre2 === false) {
      q2 = true;
    } else if (isFallingEdge(prevClk, clk)) {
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
        "2QN": !q2,
      },
      state: { q1, q2, prevClk: clk },
    }];
  },

  Component: Component74LS114,

  testCases: {
    sequences: [
      {
        description: "1CLR=L (active-low): clears 1Q",
        initialState: { q1: true, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1PRE": true, CLK: true }, expectedOutputs: { "1Q": false, "1QN": true } },
        ],
      },
      {
        description: "1PRE=L (active-low): presets 1Q",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": false, CLK: true }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
      {
        description: "J=1,K=1: toggle on falling edge (common clock)",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": true, "1J": true, "1K": true, CLK: false }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
      {
        description: "J=1,K=0: set on falling edge",
        initialState: { q1: false, q2: false, prevClk: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": true, "1J": true, "1K": false, CLK: false }, expectedOutputs: { "1Q": true, "1QN": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS114 Demo",
    description: "Dual JK flip-flops with preset, clear, and common clock.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 80 },
        { id: "D1", type: "FREE_CLOCK", x: 50, y: 140 },
        { id: "D2", type: "74LS114", x: 180, y: 140 },
        { id: "D3", type: "LED", x: 300, y: 180 },
        { id: "D4", type: "LED", x: 300, y: 140 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1PRE" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1K" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "1Q" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1QN" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
