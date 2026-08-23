"use client";

/**
 * 74LS379 - Quad D-Type Flip-Flops with Enable
 * 16-pin DIP package (real IC pinout)
 *
 * Pinout:
 * 1: G      16: VCC (not simulated)
 * 2: 1Q     15: 4Q
 * 3: 1QN    14: 4QN
 * 4: 1D     13: 4D
 * 5: 2D     12: 3D
 * 6: 2QN    11: 3QN
 * 7: 2Q     10: 3Q
 * 8: GND     9: CLK
 *
 * G = Enable (active-low)
 * CLK = Clock (positive-edge triggered)
 * When G=L, data is latched on rising edge of CLK
 * When G=H, clock is inhibited (outputs hold)
 */

import type {
  DeviceContext,
  LogicValue,
  ComputeResults,
} from "@/tools/logic/lib/types";
import type { DeviceDefinition, DeviceComponentProps } from "@/tools/logic/lib/devices/index";
import { DipPackage } from "@/tools/logic/lib/devices/shared/DipPackage";
import { dipLayout, type DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isRisingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "G", slot: -3.5 },
    { name: "1Q", slot: -2.5, kind: "output" },
    { name: "1QN", slot: -1.5, kind: "output" },
    { name: "1D", slot: -0.5 },
    { name: "2D", slot: 0.5 },
    { name: "2QN", slot: 1.5, kind: "output" },
    { name: "2Q", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "4Q", slot: -3.5, kind: "output" },
    { name: "4QN", slot: -2.5, kind: "output" },
    { name: "4D", slot: -1.5 },
    { name: "3D", slot: -0.5 },
    { name: "3QN", slot: 0.5, kind: "output" },
    { name: "3Q", slot: 1.5, kind: "output" },
    { name: "CLK", slot: 2.5 },
  ],
};

function Component74LS379({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS379" sublabel="Quad D FF" />
  );
}

export const IC_74LS379_DEFINITION: DeviceDefinition = {
  displayName: "74LS379",
  description: "Quad D-Type Flip-Flops with Enable (16-pin DIP)",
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
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = (context.state.get("q1") as boolean) ?? false;
    let q2 = (context.state.get("q2") as boolean) ?? false;
    let q3 = (context.state.get("q3") as boolean) ?? false;
    let q4 = (context.state.get("q4") as boolean) ?? false;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const g = getSingleInput(context.input, "G");
    const clk = getSingleInput(context.input, "CLK");

    // Latch on rising edge when enabled (G=L)
    if (g === false && isRisingEdge(prevClk, clk)) {
      q1 = getSingleInput(context.input, "1D") === true;
      q2 = getSingleInput(context.input, "2D") === true;
      q3 = getSingleInput(context.input, "3D") === true;
      q4 = getSingleInput(context.input, "4D") === true;
    }

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "1QN": !q1,
        "2Q": q2,
        "2QN": !q2,
        "3Q": q3,
        "3QN": !q3,
        "4Q": q4,
        "4QN": !q4,
      },
      state: { q1, q2, q3, q4, prevClk: clk },
    }];
  },

  Component: Component74LS379,

  testCases: {
    sequences: [
      {
        description: "G=L: latches D on rising CLK edge",
        steps: [
          { tick: 0, inputs: { G: false, CLK: false, "1D": true, "2D": false } },
          { tick: 1, inputs: { G: false, CLK: true, "1D": true, "2D": false }, expectedOutputs: { "1Q": true, "1QN": false, "2Q": false, "2QN": true } },
        ],
      },
      {
        description: "G=H (disabled): ignores clock",
        initialState: { q1: false, q2: false, q3: false, q4: false, prevClk: false },
        steps: [
          { tick: 0, inputs: { G: true, CLK: true, "1D": true, "2D": true }, expectedOutputs: { "1Q": false, "1QN": true, "2Q": false, "2QN": true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS379 Demo",
    description: "Quad D flip-flops with enable. G=L enables clocking.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 8,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 80 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 2 } },
        { id: "D2", type: "FREE_CLOCK", x: 320, y: 260 },
        { id: "D3", type: "74LS379", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 80, y: 140 },
        { id: "D5", type: "LED", x: 80, y: 260 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "G" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D3", pinName: "1D" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D3", pinName: "2D" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "1Q" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "2Q" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
