"use client";

/**
 * 74LS75 - Quad Bistable Latch (Dual 2-bit)
 * 16-pin DIP package (real IC pinout)
 * 4 transparent latches with 2 shared enable controls
 *
 * Pinout:
 * 1: 1Q      16: VCC (not simulated)
 * 2: 1QB     15: 4Q
 * 3: 1D      14: 4QB
 * 4: 2D      13: 4D
 * 5: 2QB     12: 3D
 * 6: 2Q      11: 3QB
 * 7: E12     10: 3Q
 * 8: GND      9: E34
 *
 * E12 enables latches 1 and 2
 * E34 enables latches 3 and 4
 * When E is HIGH, latch is transparent
 * When E goes LOW, data is latched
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
    { name: "1Q", slot: -3.5, kind: "output" },
    { name: "1QB", slot: -2.5, kind: "output" },
    { name: "1D", slot: -1.5 },
    { name: "2D", slot: -0.5 },
    { name: "2QB", slot: 0.5, kind: "output" },
    { name: "2Q", slot: 1.5, kind: "output" },
    { name: "E12", slot: 2.5 },
  ],
  right: [
    { name: "4Q", slot: -3.5, kind: "output" },
    { name: "4QB", slot: -2.5, kind: "output" },
    { name: "4D", slot: -1.5 },
    { name: "3D", slot: -0.5 },
    { name: "3QB", slot: 0.5, kind: "output" },
    { name: "3Q", slot: 1.5, kind: "output" },
    { name: "E34", slot: 2.5 },
  ],
};

function Component74LS75({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS75" sublabel="Quad Latch" />
  );
}

export const IC_74LS75_DEFINITION: DeviceDefinition = {
  displayName: "74LS75",
  description: "Quad Bistable Latch (16-pin DIP)",
  isBasic: false,
  category: "74xx-latches",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q1: false,
    q2: false,
    q3: false,
    q4: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = context.state.get("q1") as boolean;
    let q2 = context.state.get("q2") as boolean;
    let q3 = context.state.get("q3") as boolean;
    let q4 = context.state.get("q4") as boolean;

    const e12 = getSingleInput(context.input, "E12");
    const e34 = getSingleInput(context.input, "E34");

    const d1 = getSingleInput(context.input, "1D");
    const d2 = getSingleInput(context.input, "2D");
    const d3 = getSingleInput(context.input, "3D");
    const d4 = getSingleInput(context.input, "4D");

    // When E is high, latch is transparent (follows D)
    if (e12 === true) {
      q1 = d1 === true;
      q2 = d2 === true;
    }

    if (e34 === true) {
      q3 = d3 === true;
      q4 = d4 === true;
    }

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "1QB": !q1,
        "2Q": q2,
        "2QB": !q2,
        "3Q": q3,
        "3QB": !q3,
        "4Q": q4,
        "4QB": !q4,
      },
      state: { q1, q2, q3, q4 },
    }];
  },

  Component: Component74LS75,

  testCases: {
    sequences: [
      {
        description: "E12=H (transparent): Q follows D",
        steps: [
          { tick: 0, inputs: { E12: true, "1D": true, "2D": false }, expectedOutputs: { "1Q": true, "1QB": false, "2Q": false, "2QB": true } },
          { tick: 1, inputs: { E12: true, "1D": false, "2D": true }, expectedOutputs: { "1Q": false, "1QB": true, "2Q": true, "2QB": false } },
        ],
      },
      {
        description: "E12=L (latched): Q holds value",
        initialState: { q1: true, q2: false, q3: false, q4: false },
        steps: [
          { tick: 0, inputs: { E12: false, "1D": false, "2D": true }, expectedOutputs: { "1Q": true, "1QB": false, "2Q": false, "2QB": true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS75 Demo",
    description: "Quad bistable latch. E high = transparent, E low = latched.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "DIP_SWITCH", x: 50, y: 120, config: { switchCount: 2 } },
        { id: "D1", type: "PUSH_BUTTON", x: 60, y: 220 },
        { id: "D2", type: "74LS75", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 80, y: 100 },
        { id: "D4", type: "LED", x: 80, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "Q0" }, to: { deviceId: "D2", pinName: "1D" } },
        { from: { deviceId: "D0", pinName: "Q1" }, to: { deviceId: "D2", pinName: "2D" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D2", pinName: "E12" } },
        { from: { deviceId: "D2", pinName: "1Q" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "2Q" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
};
