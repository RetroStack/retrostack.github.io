"use client";

/**
 * 74LS74 - Dual D-Type Positive-Edge-Triggered Flip-Flop with Preset and Clear
 * 14-pin DIP package (real IC pinout)
 * Contains 2 independent D flip-flops
 *
 * Pinout:
 * 1: 1CLR   14: VCC (not simulated)
 * 2: 1D     13: 2CLR
 * 3: 1CLK   12: 2D
 * 4: 1PRE   11: 2CLK
 * 5: 1Q     10: 2PRE
 * 6: 1QB     9: 2Q
 * 7: GND     8: 2QB
 *
 * CLR and PRE are active-low
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { isRisingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "1CLR", slot: -3 },
    { name: "1D", slot: -2 },
    { name: "1CLK", slot: -1 },
    { name: "1PRE", slot: 0 },
    { name: "1Q", slot: 1, kind: "output" },
    { name: "1QB", slot: 2, kind: "output" },
  ],
  right: [
    { name: "2CLR", slot: -3 },
    { name: "2D", slot: -2 },
    { name: "2CLK", slot: -1 },
    { name: "2PRE", slot: 0 },
    { name: "2Q", slot: 1, kind: "output" },
    { name: "2QB", slot: 2, kind: "output" },
  ],
};

function Component74LS74({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS74" sublabel="Dual D FF" />
  );
}

export const IC_74LS74_DEFINITION: DeviceDefinition = {
  displayName: "74LS74",
  description: "Dual D Flip-Flop with Preset and Clear (14-pin DIP)",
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
    let q1 = context.state.get("q1") as boolean;
    let q2 = context.state.get("q2") as boolean;
    const prevClk1 = context.state.get("prevClk1") as LogicValue;
    const prevClk2 = context.state.get("prevClk2") as LogicValue;

    // FF1 inputs
    const clr1 = getSingleInput(context.input, "1CLR");
    const pre1 = getSingleInput(context.input, "1PRE");
    const clk1 = getSingleInput(context.input, "1CLK");
    const d1 = getSingleInput(context.input, "1D");

    // FF2 inputs
    const clr2 = getSingleInput(context.input, "2CLR");
    const pre2 = getSingleInput(context.input, "2PRE");
    const clk2 = getSingleInput(context.input, "2CLK");
    const d2 = getSingleInput(context.input, "2D");

    // FF1 logic (CLR and PRE are active-low)
    if (clr1 === false && pre1 === false) {
      // Both active: both Q and QB high (invalid but defined behavior)
      q1 = true;
    } else if (clr1 === false) {
      q1 = false;
    } else if (pre1 === false) {
      q1 = true;
    } else if (isRisingEdge(prevClk1, clk1)) {
      q1 = d1 === true;
    }

    // FF2 logic
    if (clr2 === false && pre2 === false) {
      q2 = true;
    } else if (clr2 === false) {
      q2 = false;
    } else if (pre2 === false) {
      q2 = true;
    } else if (isRisingEdge(prevClk2, clk2)) {
      q2 = d2 === true;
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

  Component: Component74LS74,

  testCases: {
    sequences: [
      {
        description: "D flip-flop captures D on rising edge",
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": true, "1D": true, "1CLK": false } },
          { tick: 1, inputs: { "1CLR": true, "1PRE": true, "1D": true, "1CLK": true }, expectedOutputs: { "1Q": true, "1QB": false } },
          { tick: 2, inputs: { "1CLR": true, "1PRE": true, "1D": false, "1CLK": false } },
          { tick: 3, inputs: { "1CLR": true, "1PRE": true, "1D": false, "1CLK": true }, expectedOutputs: { "1Q": false, "1QB": true } },
        ],
      },
      {
        description: "CLR (active-low) clears output",
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1PRE": true, "1D": true, "1CLK": false }, expectedOutputs: { "1Q": false, "1QB": true } },
        ],
      },
      {
        description: "PRE (active-low) sets output",
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1PRE": false, "1D": false, "1CLK": false }, expectedOutputs: { "1Q": true, "1QB": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS74 Demo",
    description: "Dual D flip-flop. Positive edge-triggered with active-low preset and clear.",
    width: 400,
    height: 320,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 50 },
        { id: "D1", type: "VCC", x: 110, y: 50 },
        { id: "D2", type: "PUSH_BUTTON", x: 60, y: 140 },
        { id: "D3", type: "FREE_CLOCK", x: 60, y: 180, config: { period: 10 } },
        { id: "D4", type: "74LS74", x: 180, y: 160 },
        { id: "D5", type: "LED", x: 80, y: 200 },
        { id: "D6", type: "LED", x: 80, y: 240 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1PRE" } },
        { from: { deviceId: "D2", pinName: "B" }, to: { deviceId: "D4", pinName: "1D" } },
        { from: { deviceId: "D3", pinName: "OUT" }, to: { deviceId: "D4", pinName: "1CLK" } },
        { from: { deviceId: "D4", pinName: "1Q" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "1QB" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
