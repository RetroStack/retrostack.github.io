"use client";

/**
 * 74LS534 - Octal D-Type Flip-Flop with Inverted Tri-State Outputs
 * 20-pin DIP package
 *
 * Pinout:
 * 1: OE     20: VCC (not simulated)
 * 2: D1     19: Q8
 * 3: D2     18: Q7
 * 4: D3     17: Q6
 * 5: D4     16: Q5
 * 6: D5     15: D8
 * 7: D6     14: D7
 * 8: D7     13: Q4
 * 9: GND    12: Q3
 * 10: GND   11: CLK
 *
 * Wait - that's wrong. Let me fix the pinout:
 * 1: OE     20: VCC
 * 2: D0     19: Q7
 * 3: D1     18: Q6
 * 4: D2     17: Q5
 * 5: D3     16: Q4
 * 6: D4     15: Q3
 * 7: D5     14: Q2
 * 8: D6     13: Q1
 * 9: D7     12: Q0
 * 10: GND   11: CLK
 *
 * OE = Output Enable (active-low)
 * CLK = Clock (positive-edge triggered)
 * Inverted outputs (Q = NOT D on clock edge)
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
  pinCount: 20,
  left: [
    { name: "OE", slot: -4.5 },
    { name: "D0", slot: -3.5 },
    { name: "D1", slot: -2.5 },
    { name: "D2", slot: -1.5 },
    { name: "D3", slot: -0.5 },
    { name: "D4", slot: 0.5 },
    { name: "D5", slot: 1.5 },
    { name: "D6", slot: 2.5 },
    { name: "D7", slot: 3.5 },
  ],
  right: [
    { name: "Q7", slot: -4.5, kind: "output" },
    { name: "Q6", slot: -3.5, kind: "output" },
    { name: "Q5", slot: -2.5, kind: "output" },
    { name: "Q4", slot: -1.5, kind: "output" },
    { name: "Q3", slot: -0.5, kind: "output" },
    { name: "Q2", slot: 0.5, kind: "output" },
    { name: "Q1", slot: 1.5, kind: "output" },
    { name: "Q0", slot: 2.5, kind: "output" },
    { name: "CLK", slot: 3.5 },
  ],
};

function Component74LS534({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS534" sublabel="Oct DFF Inv" />
  );
}

export const IC_74LS534_DEFINITION: DeviceDefinition = {
  displayName: "74LS534",
  description: "Octal D Flip-Flop Inverted Tri-State (20-pin DIP)",
  isBasic: false,
  category: "74xx-buffers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q = (context.state.get("q") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const oe = getSingleInput(context.input, "OE");
    const clk = getSingleInput(context.input, "CLK");

    if (isRisingEdge(prevClk, clk)) {
      q = 0;
      for (let i = 0; i < 8; i++) {
        if (getSingleInput(context.input, `D${i}`) === true) {
          q |= (1 << i);
        }
      }
    }

    const enabled = oe === false;
    const output: Record<string, LogicValue> = {};
    for (let i = 0; i < 8; i++) {
      const bitSet = (q & (1 << i)) !== 0;
      // Inverted output
      output[`Q${i}`] = enabled ? !bitSet : null;
    }

    return [{
      ticks: 0,
      output,
      state: { q, prevClk: clk },
    }];
  },

  Component: Component74LS534,

  testCases: {
    sequences: [
      {
        description: "Latches inverted data on rising CLK edge",
        steps: [
          { tick: 0, inputs: { OE: false, CLK: false, D0: true } },
          { tick: 1, inputs: { OE: false, CLK: true, D0: true }, expectedOutputs: { Q0: false } },
        ],
      },
      {
        description: "Latches D0=L as Q0=H (inverted)",
        steps: [
          { tick: 0, inputs: { OE: false, CLK: false, D0: false } },
          { tick: 1, inputs: { OE: false, CLK: true, D0: false }, expectedOutputs: { Q0: true } },
        ],
      },
      {
        description: "OE=H: outputs high-Z",
        initialState: { q: 0xFF, prevClk: true },
        steps: [
          { tick: 0, inputs: { OE: true, CLK: true }, expectedOutputs: { Q0: null, Q7: null } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS534 Demo",
    description: "Octal D flip-flop with inverted tri-state outputs.",
    width: 400,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "GND", x: 60, y: 100 },
        { id: "D1", type: "DIP_SWITCH", x: 50, y: 200, config: { switchCount: 4 } },
        { id: "D2", type: "FREE_CLOCK", x: 320, y: 280 },
        { id: "D3", type: "74LS534", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 320, y: 180 },
        { id: "D5", type: "LED", x: 320, y: 210 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "OE" } },
        { from: { deviceId: "D1", pinName: "Q0" }, to: { deviceId: "D3", pinName: "D0" } },
        { from: { deviceId: "D1", pinName: "Q1" }, to: { deviceId: "D3", pinName: "D1" } },
        { from: { deviceId: "D1", pinName: "Q2" }, to: { deviceId: "D3", pinName: "D2" } },
        { from: { deviceId: "D1", pinName: "Q3" }, to: { deviceId: "D3", pinName: "D3" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "Q0" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D5", pinName: "IN" } },
      ],
    },
  },
};
