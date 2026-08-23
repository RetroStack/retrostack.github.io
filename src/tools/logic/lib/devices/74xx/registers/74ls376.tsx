"use client";

/**
 * 74LS376 - Quad J-K Flip-Flop with Common Clock and Clear
 * 16-pin DIP package
 *
 * Pinout:
 * 1: CLR    16: VCC (not simulated)
 * 2: 1J     15: 4Q
 * 3: 1Q     14: 4K
 * 4: 1K     13: 4J
 * 5: 2J     12: CLK
 * 6: 2Q     11: 3Q
 * 7: 2K     10: 3K
 * 8: GND     9: 3J
 *
 * Common CLR (active-low) and CLK (positive-edge triggered)
 * Four independent JK flip-flops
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
  pinCount: 16,
  left: [
    { name: "CLR", slot: -3.5 },
    { name: "1J", slot: -2.5 },
    { name: "1Q", slot: -1.5, kind: "output" },
    { name: "1K", slot: -0.5 },
    { name: "2J", slot: 0.5 },
    { name: "2Q", slot: 1.5, kind: "output" },
    { name: "2K", slot: 2.5 },
  ],
  right: [
    { name: "4Q", slot: -3.5, kind: "output" },
    { name: "4K", slot: -2.5 },
    { name: "4J", slot: -1.5 },
    { name: "CLK", slot: -0.5 },
    { name: "3Q", slot: 0.5, kind: "output" },
    { name: "3K", slot: 1.5 },
    { name: "3J", slot: 2.5 },
  ],
};

function Component74LS376({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS376" sublabel="Quad JK FF" />
  );
}

export const IC_74LS376_DEFINITION: DeviceDefinition = {
  displayName: "74LS376",
  description: "Quad J-K Flip-Flop with Common Clock/Clear (16-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q1: false,
    q2: false,
    q3: false,
    q4: false,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = context.state.get("q1") as boolean;
    let q2 = context.state.get("q2") as boolean;
    let q3 = context.state.get("q3") as boolean;
    let q4 = context.state.get("q4") as boolean;
    const prevClk = context.state.get("prevClk") as LogicValue;

    // Common inputs
    const clr = getSingleInput(context.input, "CLR");
    const clk = getSingleInput(context.input, "CLK");

    // Individual J/K inputs
    const j1 = getSingleInput(context.input, "1J");
    const k1 = getSingleInput(context.input, "1K");
    const j2 = getSingleInput(context.input, "2J");
    const k2 = getSingleInput(context.input, "2K");
    const j3 = getSingleInput(context.input, "3J");
    const k3 = getSingleInput(context.input, "3K");
    const j4 = getSingleInput(context.input, "4J");
    const k4 = getSingleInput(context.input, "4K");

    // CLR is active-low (asynchronous)
    if (clr === false) {
      q1 = false;
      q2 = false;
      q3 = false;
      q4 = false;
    } else if (isRisingEdge(prevClk, clk)) {
      // JK flip-flop logic for each
      const processJK = (q: boolean, j: LogicValue, k: LogicValue): boolean => {
        const jVal = j === true;
        const kVal = k === true;
        if (jVal && kVal) {
          return !q; // Toggle
        } else if (jVal) {
          return true; // Set
        } else if (kVal) {
          return false; // Reset
        }
        return q; // Hold
      };

      q1 = processJK(q1, j1, k1);
      q2 = processJK(q2, j2, k2);
      q3 = processJK(q3, j3, k3);
      q4 = processJK(q4, j4, k4);
    }

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "2Q": q2,
        "3Q": q3,
        "4Q": q4,
      },
      state: {
        q1,
        q2,
        q3,
        q4,
        prevClk: clk,
      },
    }];
  },

  Component: Component74LS376,

  testCases: {
    sequences: [
      {
        description: "CLR=L clears all outputs",
        initialState: { q1: true, q2: true, q3: true, q4: true, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: false }, expectedOutputs: { "1Q": false, "2Q": false, "3Q": false, "4Q": false } },
        ],
      },
      {
        description: "JK=11 toggles on rising clock edge",
        initialState: { q1: false, q2: false, q3: false, q4: false, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: true, "1J": true, "1K": true }, expectedOutputs: { "1Q": true } },
        ],
      },
      {
        description: "JK=10 sets output",
        initialState: { q1: false, q2: false, q3: false, q4: false, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: true, "1J": true, "1K": false }, expectedOutputs: { "1Q": true } },
        ],
      },
      {
        description: "JK=01 resets output",
        initialState: { q1: true, q2: false, q3: false, q4: false, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: true, "1J": false, "1K": true }, expectedOutputs: { "1Q": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS376 Demo",
    description: "Quad JK flip-flop with common clock and clear. Toggle mode demo.",
    width: 400,
    height: 350,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 60 },
        { id: "D1", type: "FREE_CLOCK", x: 280, y: 130, config: { period: 10 } },
        { id: "D2", type: "74LS376", x: 180, y: 180 },
        { id: "D3", type: "LED", x: 80, y: 150 },
        { id: "D4", type: "LED", x: 80, y: 200 },
        { id: "D5", type: "LED", x: 320, y: 120 },
        { id: "D6", type: "LED", x: 320, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "1K" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "2J" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "2K" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "1Q" }, to: { deviceId: "D3", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "2Q" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "3Q" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D2", pinName: "4Q" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },
};
