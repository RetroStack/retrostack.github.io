"use client";

/**
 * 74LS174 - Hex D Flip-Flops with Common Clear
 * 16-pin DIP package (real IC pinout)
 * 6 D flip-flops with common clock and clear
 *
 * Pinout:
 * 1: CLR     16: VCC (not simulated)
 * 2: Q1      15: Q6
 * 3: D1      14: D6
 * 4: D2      13: D5
 * 5: Q2      12: Q5
 * 6: D3      11: D4
 * 7: Q3      10: Q4
 * 8: GND      9: CLK
 *
 * CLR is active-low asynchronous clear
 * CLK is positive-edge triggered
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
    { name: "Q1", slot: -2.5, kind: "output" },
    { name: "D1", slot: -1.5 },
    { name: "D2", slot: -0.5 },
    { name: "Q2", slot: 0.5, kind: "output" },
    { name: "D3", slot: 1.5 },
    { name: "Q3", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "Q6", slot: -3.5, kind: "output" },
    { name: "D6", slot: -2.5 },
    { name: "D5", slot: -1.5 },
    { name: "Q5", slot: -0.5, kind: "output" },
    { name: "D4", slot: 0.5 },
    { name: "Q4", slot: 1.5, kind: "output" },
    { name: "CLK", slot: 2.5 },
  ],
};

function Component74LS174({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS174" sublabel="Hex D FF" />
  );
}

export const IC_74LS174_DEFINITION: DeviceDefinition = {
  displayName: "74LS174",
  description: "Hex D Flip-Flops with Common Clear (16-pin DIP)",
  isBasic: false,
  category: "74xx-registers",
  ttl: true,
  fanout: 10,

  getLayout: () => dipLayout(PIN_TABLE),

  getInitialState: () => ({
    q: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q = (context.state.get("q") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const clr = getSingleInput(context.input, "CLR");
    const clk = getSingleInput(context.input, "CLK");

    // Asynchronous clear (active-low)
    if (clr === false) {
      q = 0;
    } else if (isRisingEdge(prevClk, clk)) {
      q = 0;
      for (let i = 1; i <= 6; i++) {
        if (getSingleInput(context.input, `D${i}`) === true) {
          q |= (1 << (i - 1));
        }
      }
    }

    return [{
      ticks: 0,
      output: {
        Q1: (q & 0x01) === 0x01,
        Q2: (q & 0x02) === 0x02,
        Q3: (q & 0x04) === 0x04,
        Q4: (q & 0x08) === 0x08,
        Q5: (q & 0x10) === 0x10,
        Q6: (q & 0x20) === 0x20,
      },
      state: {
        q,
        prevClk: clk,
      },
    }];
  },

  Component: Component74LS174,

  testCases: {
    sequences: [
      {
        description: "Captures D inputs on rising clock edge",
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: false, D1: true, D2: false, D3: true, D4: false, D5: true, D6: false } },
          { tick: 1, inputs: { CLR: true, CLK: true, D1: true, D2: false, D3: true, D4: false, D5: true, D6: false }, expectedOutputs: { Q1: true, Q2: false, Q3: true, Q4: false, Q5: true, Q6: false } },
        ],
      },
      {
        description: "CLR (active-low) clears all outputs",
        initialState: { q: 0x3F, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: true }, expectedOutputs: { Q1: false, Q2: false, Q3: false, Q4: false, Q5: false, Q6: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS174 Demo",
    description: "Hex D flip-flop with common clock and clear.",
    width: 450,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 90 },
        { id: "D1", type: "FREE_CLOCK", x: 310, y: 280, config: { period: 10 } },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 180, config: { switchCount: 4 } },
        { id: "D3", type: "74LS174", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 80, y: 135 },
        { id: "D5", type: "LED", x: 80, y: 220 },
        { id: "D6", type: "LED", x: 80, y: 280 },
        { id: "D7", type: "LED", x: 320, y: 100 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLR" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D3", pinName: "D1" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D3", pinName: "D2" } },
        { from: { deviceId: "D2", pinName: "Q2" }, to: { deviceId: "D3", pinName: "D3" } },
        { from: { deviceId: "D2", pinName: "Q3" }, to: { deviceId: "D3", pinName: "D4" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D4", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q2" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q3" }, to: { deviceId: "D6", pinName: "IN" } },
        { from: { deviceId: "D3", pinName: "Q4" }, to: { deviceId: "D7", pinName: "IN" } },
      ],
    },
  },
};
