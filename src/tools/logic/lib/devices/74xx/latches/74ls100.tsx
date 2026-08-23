"use client";

/**
 * 74LS100 - Dual 4-Bit Bistable Latches
 * 24-pin DIP package
 *
 * Pinout:
 * 1: 1G     24: VCC (not simulated)
 * 2: 1D1    23: 2D4
 * 3: 1Q1    22: 2Q4
 * 4: 1D2    21: 2D3
 * 5: 1Q2    20: 2Q3
 * 6: 1D3    19: 2D2
 * 7: 1Q3    18: 2Q2
 * 8: 1D4    17: 2D1
 * 9: 1Q4    16: 2Q1
 * 10: NC    15: NC
 * 11: NC    14: 2G
 * 12: GND   13: NC
 *
 * Two 4-bit latches with separate gate inputs
 * G=H: Latch is transparent (Q follows D)
 * G=L: Latch holds data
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
  pinCount: 24,
  left: [
    { name: "1G", slot: -5.5 },
    { name: "1D1", slot: -4.5 },
    { name: "1Q1", slot: -3.5, kind: "output" },
    { name: "1D2", slot: -2.5 },
    { name: "1Q2", slot: -1.5, kind: "output" },
    { name: "1D3", slot: -0.5 },
    { name: "1Q3", slot: 0.5, kind: "output" },
    { name: "1D4", slot: 1.5 },
    { name: "1Q4", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "2D4", slot: -5.5 },
    { name: "2Q4", slot: -4.5, kind: "output" },
    { name: "2D3", slot: -3.5 },
    { name: "2Q3", slot: -2.5, kind: "output" },
    { name: "2D2", slot: -1.5 },
    { name: "2Q2", slot: -0.5, kind: "output" },
    { name: "2D1", slot: 0.5 },
    { name: "2Q1", slot: 1.5, kind: "output" },
    { name: "2G", slot: 3.5 },
  ],
};

function Component74LS100({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS100" sublabel="Dual 4-Latch" />
  );
}

export const IC_74LS100_DEFINITION: DeviceDefinition = {
  displayName: "74LS100",
  description: "Dual 4-Bit Bistable Latches (24-pin DIP)",
  isBasic: false,
  category: "74xx-latches",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q1_1: false, q1_2: false, q1_3: false, q1_4: false,
    q2_1: false, q2_2: false, q2_3: false, q2_4: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1_1 = context.state.get("q1_1") as boolean;
    let q1_2 = context.state.get("q1_2") as boolean;
    let q1_3 = context.state.get("q1_3") as boolean;
    let q1_4 = context.state.get("q1_4") as boolean;
    let q2_1 = context.state.get("q2_1") as boolean;
    let q2_2 = context.state.get("q2_2") as boolean;
    let q2_3 = context.state.get("q2_3") as boolean;
    let q2_4 = context.state.get("q2_4") as boolean;

    const g1 = getSingleInput(context.input, "1G");
    const g2 = getSingleInput(context.input, "2G");

    // Latch 1: when G1=H, transparent
    if (g1 === true) {
      q1_1 = getSingleInput(context.input, "1D1") === true;
      q1_2 = getSingleInput(context.input, "1D2") === true;
      q1_3 = getSingleInput(context.input, "1D3") === true;
      q1_4 = getSingleInput(context.input, "1D4") === true;
    }

    // Latch 2: when G2=H, transparent
    if (g2 === true) {
      q2_1 = getSingleInput(context.input, "2D1") === true;
      q2_2 = getSingleInput(context.input, "2D2") === true;
      q2_3 = getSingleInput(context.input, "2D3") === true;
      q2_4 = getSingleInput(context.input, "2D4") === true;
    }

    return [{
      ticks: 0,
      output: {
        "1Q1": q1_1,
        "1Q2": q1_2,
        "1Q3": q1_3,
        "1Q4": q1_4,
        "2Q1": q2_1,
        "2Q2": q2_2,
        "2Q3": q2_3,
        "2Q4": q2_4,
      },
      state: {
        q1_1, q1_2, q1_3, q1_4,
        q2_1, q2_2, q2_3, q2_4,
      },
    }];
  },

  Component: Component74LS100,

  testCases: {
    sequences: [
      {
        description: "1G=H (transparent): 1Q1 follows 1D1",
        steps: [
          { tick: 0, inputs: { "1G": true, "1D1": true, "1D2": false }, expectedOutputs: { "1Q1": true, "1Q2": false } },
          { tick: 1, inputs: { "1G": true, "1D1": false, "1D2": true }, expectedOutputs: { "1Q1": false, "1Q2": true } },
        ],
      },
      {
        description: "1G=L (latched): 1Q1 holds value",
        initialState: { q1_1: true, q1_2: false, q1_3: false, q1_4: false, q2_1: false, q2_2: false, q2_3: false, q2_4: false },
        steps: [
          { tick: 0, inputs: { "1G": false, "1D1": false, "1D2": true }, expectedOutputs: { "1Q1": true, "1Q2": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS100 Demo",
    description: "Dual 4-bit latch. G=H makes latch transparent.",
    width: 450,
    height: 450,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 180, config: { switchCount: 4 } },
        { id: "D1", type: "PUSH_BUTTON", x: 60, y: 100 },
        { id: "D2", type: "74LS100", x: 180, y: 200 },
        { id: "D3", type: "LED", x: 90, y: 150 },
        { id: "D4", type: "LED", x: 90, y: 200 },
        { id: "D5", type: "LED", x: 90, y: 250 },
        { id: "D6", type: "LED", x: 90, y: 300 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D2", pinName: "1D1" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D2", pinName: "1D2" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D2", pinName: "1D3" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D2", pinName: "1D4" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D2", pinName: "1G" } },
        { from: { deviceId: "D2", pinName: "1Q1" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Q2" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Q3" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "1Q4" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
