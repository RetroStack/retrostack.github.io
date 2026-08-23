"use client";

/**
 * 74LS175 - Quad D-Type Flip-Flops with Clear
 * 16-pin DIP package (real IC pinout)
 * 4 D flip-flops with common clock and clear, complementary outputs
 *
 * Pinout:
 * 1: CLR     16: VCC (not simulated)
 * 2: Q1      15: Q4
 * 3: Q1'     14: Q4'
 * 4: D1      13: D4
 * 5: D2      12: D3
 * 6: Q2'     11: Q3'
 * 7: Q2      10: Q3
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
    { name: "Q1B", slot: -1.5, kind: "output" },
    { name: "D1", slot: -0.5 },
    { name: "D2", slot: 0.5 },
    { name: "Q2B", slot: 1.5, kind: "output" },
    { name: "Q2", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "Q4", slot: -3.5, kind: "output" },
    { name: "Q4B", slot: -2.5, kind: "output" },
    { name: "D4", slot: -1.5 },
    { name: "D3", slot: -0.5 },
    { name: "Q3B", slot: 0.5, kind: "output" },
    { name: "Q3", slot: 1.5, kind: "output" },
    { name: "CLK", slot: 2.5 },
  ],
};

function Component74LS175({ x, y, mode, context }: DeviceComponentProps) {
  return (
    <DipPackage x={x} y={y} mode={mode} context={context} table={PIN_TABLE} label="74LS175" sublabel="Quad D FF" />
  );
}

export const IC_74LS175_DEFINITION: DeviceDefinition = {
  displayName: "74LS175",
  description: "Quad D-Type Flip-Flops with Clear (16-pin DIP)",
  isBasic: false,
  category: "74xx-latches",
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
      for (let i = 1; i <= 4; i++) {
        if (getSingleInput(context.input, `D${i}`) === true) {
          q |= (1 << (i - 1));
        }
      }
    }

    const q1 = (q & 0x01) !== 0;
    const q2 = (q & 0x02) !== 0;
    const q3 = (q & 0x04) !== 0;
    const q4 = (q & 0x08) !== 0;

    return [{
      ticks: 0,
      output: {
        Q1: q1,
        Q1B: !q1,
        Q2: q2,
        Q2B: !q2,
        Q3: q3,
        Q3B: !q3,
        Q4: q4,
        Q4B: !q4,
      },
      state: {
        q,
        prevClk: clk,
      },
    }];
  },

  Component: Component74LS175,

  testCases: {
    sequences: [
      {
        description: "Async clear (CLR=L) resets all flip-flops",
        initialState: { q: 0x0F, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: false }, expectedOutputs: { Q1: false, Q1B: true, Q2: false, Q2B: true, Q3: false, Q3B: true, Q4: false, Q4B: true } },
        ],
      },
      {
        description: "Captures D inputs on rising clock edge",
        initialState: { q: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: false, D1: true, D2: false, D3: true, D4: false } },
          { tick: 1, inputs: { CLR: true, CLK: true, D1: true, D2: false, D3: true, D4: false }, expectedOutputs: { Q1: true, Q1B: false, Q2: false, Q2B: true, Q3: true, Q3B: false, Q4: false, Q4B: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS175 Demo",
    description: "Quad D flip-flop with common clock and clear, complementary outputs.",
    width: 450,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 80, y: 100 },
        { id: "D1", type: "FREE_CLOCK", x: 310, y: 280, config: { period: 10 } },
        { id: "D2", type: "DIP_SWITCH", x: 50, y: 170, config: { switchCount: 4 } },
        { id: "D3", type: "74LS175", x: 180, y: 200 },
        { id: "D4", type: "LED", x: 80, y: 130 },
        { id: "D5", type: "LED", x: 80, y: 280 },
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
      ],
    },
  },
};
