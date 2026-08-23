"use client";

/**
 * 74LS73 - Dual JK Flip-Flops with Clear
 * 14-pin DIP package (real IC pinout)
 * Contains 2 JK flip-flops with negative-edge triggering
 *
 * Pinout:
 * 1: 1CLK   14: VCC (not simulated)
 * 2: 1CLR   13: 2CLK
 * 3: 1K     12: 2CLR
 * 4: VCC    11: 2K
 * 5: 1Q     10: 2J
 * 6: 1QB     9: 2QB
 * 7: GND     8: 2Q
 *
 * CLR is active-low asynchronous clear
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
import { isFallingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "1CLK", slot: -3 },
    { name: "1CLR", slot: -2 },
    { name: "1K", slot: -1 },
    { name: "1J", slot: 0 },
    { name: "1Q", slot: 1, kind: "output" },
    { name: "1QB", slot: 2, kind: "output" },
  ],
  right: [
    { name: "2CLK", slot: -3 },
    { name: "2CLR", slot: -2 },
    { name: "2K", slot: -1 },
    { name: "2J", slot: 0 },
    { name: "2QB", slot: 1, kind: "output" },
    { name: "2Q", slot: 2, kind: "output" },
  ],
};

function Component74LS73({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS73" sublabel="Dual JK FF" />
  );
}

export const IC_74LS73_DEFINITION: DeviceDefinition = {
  displayName: "74LS73",
  description: "Dual JK Flip-Flops with Clear (14-pin DIP)",
  isBasic: false,
  category: "74xx-flip-flops",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q1: false,
    q2: false,
    prevClk1: true,
    prevClk2: true,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = context.state.get("q1") as boolean;
    let q2 = context.state.get("q2") as boolean;
    const prevClk1 = context.state.get("prevClk1") as LogicValue;
    const prevClk2 = context.state.get("prevClk2") as LogicValue;

    // FF1 inputs
    const clr1 = getSingleInput(context.input, "1CLR");
    const clk1 = getSingleInput(context.input, "1CLK");
    const j1 = getSingleInput(context.input, "1J");
    const k1 = getSingleInput(context.input, "1K");

    // FF2 inputs
    const clr2 = getSingleInput(context.input, "2CLR");
    const clk2 = getSingleInput(context.input, "2CLK");
    const j2 = getSingleInput(context.input, "2J");
    const k2 = getSingleInput(context.input, "2K");

    // FF1 logic (CLR is active-low, negative-edge triggered)
    if (clr1 === false) {
      q1 = false;
    } else if (isFallingEdge(prevClk1, clk1)) {
      // JK truth table
      if (j1 === false && k1 === false) {
        // Hold
      } else if (j1 === false && k1 === true) {
        q1 = false; // Reset
      } else if (j1 === true && k1 === false) {
        q1 = true; // Set
      } else if (j1 === true && k1 === true) {
        q1 = !q1; // Toggle
      }
    }

    // FF2 logic
    if (clr2 === false) {
      q2 = false;
    } else if (isFallingEdge(prevClk2, clk2)) {
      if (j2 === false && k2 === false) {
        // Hold
      } else if (j2 === false && k2 === true) {
        q2 = false;
      } else if (j2 === true && k2 === false) {
        q2 = true;
      } else if (j2 === true && k2 === true) {
        q2 = !q2;
      }
    }

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "1QB": !q1,
        "2Q": q2,
        "2QB": !q2,
      },
      state: {
        q1,
        q2,
        prevClk1: clk1,
        prevClk2: clk2,
      },
    }];
  },

  Component: Component74LS73,

  testCases: {
    sequences: [
      {
        description: "CLR=L (active-low): 1Q resets to 0",
        initialState: { q1: true, q2: false, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1CLK": true }, expectedOutputs: { "1Q": false, "1QB": true } },
        ],
      },
      {
        description: "J=1,K=1: Toggle on falling edge",
        initialState: { q1: false, q2: false, prevClk1: true, prevClk2: true },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1J": true, "1K": true, "1CLK": false }, expectedOutputs: { "1Q": true, "1QB": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS73 Demo",
    description: "Dual JK flip-flop. Negative-edge triggered with active-low clear.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 70 },
        { id: "D1", type: "VCC", x: 100, y: 70 },
        { id: "D2", type: "VCC", x: 120, y: 70 },
        { id: "D3", type: "FREE_CLOCK", x: 60, y: 110, config: { period: 10 } },
        { id: "D4", type: "74LS73", x: 180, y: 160 },
        { id: "D5", type: "LED", x: 80, y: 200 },
        { id: "D6", type: "LED", x: 80, y: 240 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1J" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1K" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1CLK" } },
        { from: { deviceId: "D4", pinName: "1Q" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "1QB" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
