"use client";

/**
 * 74LS299 - 8-Bit Universal Shift/Storage Register
 * 20-pin DIP package (real IC pinout)
 * Bidirectional shift with parallel I/O and tri-state
 *
 * Pinout:
 * 1: S0      20: VCC (not simulated)
 * 2: OE1     19: S1
 * 3: OE2     18: DS7
 * 4: I/O6    17: I/O7
 * 5: I/O4    16: Q7
 * 6: I/O2    15: Q0
 * 7: I/O0    14: DS0
 * 8: Q1      13: I/O1
 * 9: Q3      12: I/O3
 * 10: GND    11: CLK (active low clear at 11, CLK at 9 - simplified)
 *
 * Simplified pinout for simulation - using more logical arrangement:
 * Mode Select: S1 S0
 *   0  0 = Hold
 *   0  1 = Shift right (toward Q7)
 *   1  0 = Shift left (toward Q0)
 *   1  1 = Parallel load
 *
 * OE1 and OE2 must both be low for parallel outputs
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { isRisingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const BODY_WIDTH = 70;

const PIN_TABLE: DipPinTable = {
  pinCount: 20,
  bodyWidth: 70,
  left: [
    { name: "S0", slot: -4.5 },
    { name: "OE1", slot: -3.5 },
    { name: "OE2", slot: -2.5 },
    { name: "CLR", slot: -1.5 },
    { name: "CLK", slot: -0.5 },
    { name: "DS0", slot: 0.5 },
    { name: "DS7", slot: 1.5 },
    { name: "Q0", slot: 2.5, kind: "output" },
    { name: "Q7", slot: 3.5, kind: "output" },
  ],
  right: [
    { name: "S1", slot: -4.5 },
    { name: "D0", slot: -3.5 },
    { name: "D1", slot: -2.5 },
    { name: "D2", slot: -1.5 },
    { name: "D3", slot: -0.5 },
    { name: "D4", slot: 0.5 },
    { name: "D5", slot: 1.5 },
    { name: "D6", slot: 2.5 },
    { name: "D7", slot: 3.5 },
  ],
};

export const IC_74LS299_DEFINITION = defineDipDevice({
  displayName: "74LS299",
  description: "8-Bit Universal Shift/Storage Register (20-pin DIP)",
  category: "74xx-registers",
  table: PIN_TABLE,

  getInitialState: () => ({
    register: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let reg = (context.state.get("register") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const clr = getSingleInput(context.input, "CLR");
    const clk = getSingleInput(context.input, "CLK");
    const s0 = getSingleInput(context.input, "S0");
    const s1 = getSingleInput(context.input, "S1");
    const ds0 = getSingleInput(context.input, "DS0");
    const ds7 = getSingleInput(context.input, "DS7");
    const oe1 = getSingleInput(context.input, "OE1");
    const oe2 = getSingleInput(context.input, "OE2");

    // Active-low asynchronous clear
    if (clr === false) {
      reg = 0;
    } else if (isRisingEdge(prevClk, clk)) {
      const mode = ((s1 === true ? 1 : 0) << 1) | (s0 === true ? 1 : 0);

      switch (mode) {
        case 0: // Hold
          break;
        // Q0 is the first stage and bit 0. The two shifts ran the other way
        // round: the serial bit entered at the far end and moved back.
        case 1: // Shift right (toward Q7): DS0 enters at Q0
          reg = ((reg << 1) | (ds0 === true ? 0x01 : 0)) & 0xFF;
          break;
        case 2: // Shift left (toward Q0): DS7 enters at Q7
          reg = (reg >> 1) | (ds7 === true ? 0x80 : 0);
          break;
        case 3: // Parallel load
          reg = 0;
          for (let i = 0; i < 8; i++) {
            if (getSingleInput(context.input, `D${i}`) === true) {
              reg |= (1 << i);
            }
          }
          break;
      }
    }

    // Q0 and Q7 always output (for cascading)
    const q0 = (reg & 0x01) !== 0;
    const q7 = (reg & 0x80) !== 0;

    return [{
      ticks: 0,
      output: {
        Q0: q0,
        Q7: q7,
      },
      state: {
        register: reg,
        prevClk: clk,
      },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "Shift right (S1=0,S0=1): DS0 enters at Q0",
        initialState: { register: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: false, S0: true, S1: false, DS0: true } },
          { tick: 1, inputs: { CLR: true, CLK: true, S0: true, S1: false, DS0: true }, expectedOutputs: { Q0: true, Q7: false } },
        ],
      },
      {
        description: "Shift right moves toward Q7: a bit in the seventh stage reaches Q7",
        initialState: { register: 0x40, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: true, S0: true, S1: false, DS0: false }, expectedOutputs: { Q0: false, Q7: true } },
        ],
      },
      {
        description: "Shift left (S1=1,S0=0): DS7 enters at Q7, and the second stage reaches Q0",
        initialState: { register: 0x02, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: true, S0: false, S1: true, DS7: true }, expectedOutputs: { Q0: true, Q7: true } },
          { tick: 1, inputs: { CLR: true, CLK: false, S0: false, S1: true, DS7: false } },
          { tick: 2, inputs: { CLR: true, CLK: true, S0: false, S1: true, DS7: false }, expectedOutputs: { Q0: false, Q7: false } },
        ],
      },
      {
        description: "Parallel load (S1=1,S0=1)",
        steps: [
          { tick: 0, inputs: { CLR: true, CLK: false, S0: true, S1: true, D0: true, D7: true } },
          { tick: 1, inputs: { CLR: true, CLK: true, S0: true, S1: true, D0: true, D7: true }, expectedOutputs: { Q0: true, Q7: true } },
        ],
      },
      {
        description: "CLR (active-low) clears register",
        initialState: { register: 0xFF, prevClk: true },
        steps: [
          { tick: 0, inputs: { CLR: false, CLK: true, S0: false, S1: false }, expectedOutputs: { Q0: false, Q7: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS299 Demo",
    description: "8-bit universal shift register. S1,S0 control mode.",
    width: 500,
    height: 450,
    schematic: {
      version: 1,
      nextDeviceId: 10,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 130 },
        { id: "D1", type: "FREE_CLOCK", x: 60, y: 180, config: { period: 10 } },
        { id: "D2", type: "DIP_SWITCH", x: 370, y: 80, config: { switchCount: 2 } },
        { id: "D3", type: "DIP_SWITCH", x: 370, y: 230, config: { switchCount: 4 } },
        { id: "D4", type: "74LS299", x: 200, y: 200 },
        { id: "D5", type: "LED", x: 100, y: 290 },
        { id: "D6", type: "LED", x: 100, y: 330 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "CLR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "DS0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D4", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "Q0" }, to: { deviceId: "D4", pinName: "S0" } },
        { from: { deviceId: "D2", pinName: "Q1" }, to: { deviceId: "D4", pinName: "S1" } },
        { from: { deviceId: "D3", pinName: "Q0" }, to: { deviceId: "D4", pinName: "D0" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D4", pinName: "D1" } },
        { from: { deviceId: "D3", pinName: "Q2" }, to: { deviceId: "D4", pinName: "D2" } },
        { from: { deviceId: "D3", pinName: "Q3" }, to: { deviceId: "D4", pinName: "D3" } },
        { from: { deviceId: "D4", pinName: "Q0" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D4", pinName: "Q7" }, to: { deviceId: "D6", pinName: "IN" } },
      ],
    },
  },

  renderBody: ({ mode, context }) => {
    // Show register value
    const reg = context.state.get("register") as number ?? 0;
    return (
      mode === "run" && (
        <text x={BODY_WIDTH / 2} y={8} fill="#22c55e" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
          {reg.toString(16).toUpperCase().padStart(2, '0')}
        </text>
      )
    );
  },
});
