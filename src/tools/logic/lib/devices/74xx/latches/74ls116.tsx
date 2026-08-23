"use client";

/**
 * 74LS116 - Dual 4-Bit Latches with Clear
 * 24-pin DIP package
 *
 * Pinout:
 * 1: 1CLR   24: VCC (not simulated)
 * 2: 1G     23: 2CLR
 * 3: 1D1    22: 2G
 * 4: 1Q1    21: 2D4
 * 5: 1D2    20: 2Q4
 * 6: 1Q2    19: 2D3
 * 7: 1D3    18: 2Q3
 * 8: 1Q3    17: 2D2
 * 9: 1D4    16: 2Q2
 * 10: 1Q4   15: 2D1
 * 11: NC    14: 2Q1
 * 12: GND   13: NC
 *
 * Two 4-bit latches with separate gate and clear inputs
 * CLR (active-low): Asynchronous clear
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
    { name: "1CLR", slot: -5.5 },
    { name: "1G", slot: -4.5 },
    { name: "1D1", slot: -3.5 },
    { name: "1Q1", slot: -2.5, kind: "output" },
    { name: "1D2", slot: -1.5 },
    { name: "1Q2", slot: -0.5, kind: "output" },
    { name: "1D3", slot: 0.5 },
    { name: "1Q3", slot: 1.5, kind: "output" },
    { name: "1D4", slot: 2.5 },
    { name: "1Q4", slot: 3.5, kind: "output" },
  ],
  right: [
    { name: "2CLR", slot: -5.5 },
    { name: "2G", slot: -4.5 },
    { name: "2D4", slot: -3.5 },
    { name: "2Q4", slot: -2.5, kind: "output" },
    { name: "2D3", slot: -1.5 },
    { name: "2Q3", slot: -0.5, kind: "output" },
    { name: "2D2", slot: 0.5 },
    { name: "2Q2", slot: 1.5, kind: "output" },
    { name: "2D1", slot: 2.5 },
    { name: "2Q1", slot: 3.5, kind: "output" },
  ],
};

function Component74LS116({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS116" sublabel="Dual Latch+CLR" />
  );
}

export const IC_74LS116_DEFINITION: DeviceDefinition = {
  displayName: "74LS116",
  description: "Dual 4-Bit Latches with Clear (24-pin DIP)",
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

    const clr1 = getSingleInput(context.input, "1CLR");
    const clr2 = getSingleInput(context.input, "2CLR");
    const g1 = getSingleInput(context.input, "1G");
    const g2 = getSingleInput(context.input, "2G");

    // Latch 1: CLR is active-low (asynchronous)
    if (clr1 === false) {
      q1_1 = false;
      q1_2 = false;
      q1_3 = false;
      q1_4 = false;
    } else if (g1 === true) {
      // When G1=H, transparent
      q1_1 = getSingleInput(context.input, "1D1") === true;
      q1_2 = getSingleInput(context.input, "1D2") === true;
      q1_3 = getSingleInput(context.input, "1D3") === true;
      q1_4 = getSingleInput(context.input, "1D4") === true;
    }

    // Latch 2: CLR is active-low (asynchronous)
    if (clr2 === false) {
      q2_1 = false;
      q2_2 = false;
      q2_3 = false;
      q2_4 = false;
    } else if (g2 === true) {
      // When G2=H, transparent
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

  Component: Component74LS116,

  testCases: {
    sequences: [
      {
        description: "1CLR=L (active-low): clears all latch 1 outputs",
        initialState: { q1_1: true, q1_2: true, q1_3: false, q1_4: false, q2_1: false, q2_2: false, q2_3: false, q2_4: false },
        steps: [
          { tick: 0, inputs: { "1CLR": false, "1G": true }, expectedOutputs: { "1Q1": false, "1Q2": false, "1Q3": false, "1Q4": false } },
        ],
      },
      {
        description: "1G=H (transparent): 1Q follows 1D",
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1G": true, "1D1": true, "1D2": false }, expectedOutputs: { "1Q1": true, "1Q2": false } },
          { tick: 1, inputs: { "1CLR": true, "1G": true, "1D1": false, "1D2": true }, expectedOutputs: { "1Q1": false, "1Q2": true } },
        ],
      },
      {
        description: "1G=L (latched): 1Q holds value",
        initialState: { q1_1: true, q1_2: false, q1_3: false, q1_4: false, q2_1: false, q2_2: false, q2_3: false, q2_4: false },
        steps: [
          { tick: 0, inputs: { "1CLR": true, "1G": false, "1D1": false, "1D2": true }, expectedOutputs: { "1Q1": true, "1Q2": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS116 Demo",
    description: "Dual 4-bit latch with clear. CLR=L clears, G=H makes transparent.",
    width: 450,
    height: 500,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 200, config: { switchCount: 4 } },
        { id: "D1", type: "VCC", x: 60, y: 100 },
        { id: "D2", type: "PUSH_BUTTON", x: 60, y: 140 },
        { id: "D3", type: "74LS116", x: 180, y: 220 },
        { id: "D4", type: "LED", x: 90, y: 180 },
        { id: "D5", type: "LED", x: 90, y: 230 },
        { id: "D6", type: "LED", x: 90, y: 280 },
        { id: "D7", type: "LED", x: 90, y: 330 },
      ],
      connections: [
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "1CLR" } },
        { from: { deviceId: "D2", pinName: "B" }, to: { deviceId: "D3", pinName: "1G" } },
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D3", pinName: "1D1" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D3", pinName: "1D2" } },
        { from: { deviceId: "D0", pinName: "Q2" }, to: { deviceId: "D3", pinName: "1D3" } },
        { from: { deviceId: "D0", pinName: "Q3" }, to: { deviceId: "D3", pinName: "1D4" } },
        { from: { deviceId: "D3", pinName: "1Q1" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "1Q2" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "1Q3" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "1Q4" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
