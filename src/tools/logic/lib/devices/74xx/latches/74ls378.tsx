"use client";

/**
 * 74LS378 - Hex D-Type Flip-Flops with Enable
 * 16-pin DIP package
 *
 * Pinout:
 * 1: G      16: VCC (not simulated)
 * 2: 1Q     15: 6Q
 * 3: 1D     14: 6D
 * 4: 2D     13: 5D
 * 5: 2Q     12: 5Q
 * 6: 3Q     11: CLK
 * 7: 3D     10: 4D
 * 8: GND     9: 4Q
 *
 * G = Enable (active-low)
 * CLK = Clock (positive-edge triggered)
 * When G=L, data is latched on rising edge of CLK
 * When G=H, clock is inhibited (outputs hold)
 * No QN outputs (unlike 74LS379)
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
    { name: "1D", slot: -1.5 },
    { name: "2D", slot: -0.5 },
    { name: "2Q", slot: 0.5, kind: "output" },
    { name: "3Q", slot: 1.5, kind: "output" },
    { name: "3D", slot: 2.5 },
  ],
  right: [
    { name: "6Q", slot: -3.5, kind: "output" },
    { name: "6D", slot: -2.5 },
    { name: "5D", slot: -1.5 },
    { name: "5Q", slot: -0.5, kind: "output" },
    { name: "CLK", slot: 0.5 },
    { name: "4D", slot: 1.5 },
    { name: "4Q", slot: 2.5, kind: "output" },
  ],
};

function Component74LS378({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS378" sublabel="Hex D FF" />
  );
}

export const IC_74LS378_DEFINITION: DeviceDefinition = {
  displayName: "74LS378",
  description: "Hex D-Type Flip-Flops with Enable (16-pin DIP)",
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
    q5: false,
    q6: false,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q1 = (context.state.get("q1") as boolean) ?? false;
    let q2 = (context.state.get("q2") as boolean) ?? false;
    let q3 = (context.state.get("q3") as boolean) ?? false;
    let q4 = (context.state.get("q4") as boolean) ?? false;
    let q5 = (context.state.get("q5") as boolean) ?? false;
    let q6 = (context.state.get("q6") as boolean) ?? false;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const g = getSingleInput(context.input, "G");
    const clk = getSingleInput(context.input, "CLK");

    // Latch on rising edge when enabled (G=L)
    if (g === false && isRisingEdge(prevClk, clk)) {
      q1 = getSingleInput(context.input, "1D") === true;
      q2 = getSingleInput(context.input, "2D") === true;
      q3 = getSingleInput(context.input, "3D") === true;
      q4 = getSingleInput(context.input, "4D") === true;
      q5 = getSingleInput(context.input, "5D") === true;
      q6 = getSingleInput(context.input, "6D") === true;
    }

    return [{
      ticks: 0,
      output: {
        "1Q": q1,
        "2Q": q2,
        "3Q": q3,
        "4Q": q4,
        "5Q": q5,
        "6Q": q6,
      },
      state: { q1, q2, q3, q4, q5, q6, prevClk: clk },
    }];
  },

  Component: Component74LS378,

  testCases: {
    sequences: [
      {
        description: "G=L: latches D on rising CLK edge",
        steps: [
          { tick: 0, inputs: { G: false, CLK: false, "1D": true, "2D": false } },
          { tick: 1, inputs: { G: false, CLK: true, "1D": true, "2D": false }, expectedOutputs: { "1Q": true, "2Q": false } },
        ],
      },
      {
        description: "G=H (disabled): ignores clock",
        initialState: { q1: false, q2: false, q3: false, q4: false, q5: false, q6: false, prevClk: false },
        steps: [
          { tick: 0, inputs: { G: true, CLK: true, "1D": true, "2D": true }, expectedOutputs: { "1Q": false, "2Q": false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS378 Demo",
    description: "Hex D flip-flops with enable. G=L enables clocking.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 7,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 80 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 140, config: { switchCount: 2 } },
        { id: "D2", type: "FREE_CLOCK", x: 320, y: 180 },
        { id: "D3", type: "74LS378", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 100, y: 130 },
        { id: "D5", type: "LED", x: 100, y: 200 },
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
