"use client";

/**
 * 74LS323 - 8-Bit Universal Shift Register with Tri-State
 * 20-pin DIP package
 *
 * Pinout:
 * 1: S0      20: VCC (not simulated)
 * 2: OE      19: S1
 * 3: P0      18: DSR
 * 4: Q0      17: DSL
 * 5: P1      16: P7
 * 6: Q1      15: Q7
 * 7: P2      14: P6
 * 8: Q2      13: Q6
 * 9: P3      12: P5
 * 10: GND    11: Q5/P4
 *                 Q4/Q3 (combined)
 *
 * S0, S1 = Mode select (00=hold, 01=shift right, 10=shift left, 11=parallel load)
 * OE = Output Enable (active-low)
 * DSR = Serial data right input
 * DSL = Serial data left input
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isRisingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  // The part has 20 pins, each data pin an input and an output at once. Here
  // the two are separate pins, eleven signals to a side, which a 20-pin body
  // does not hold: CLK and Q4 hung below it. The body is the next size up, and
  // every pin keeps its slot, so a saved wire ends where it did.
  pinCount: 24,
  bodyWidth: 70,
  left: [
    { name: "S0", slot: -4.5 },
    { name: "OE", slot: -3.5 },
    { name: "P0", slot: -2.5 },
    { name: "Q0", slot: -1.5, kind: "output" },
    { name: "P1", slot: -0.5 },
    { name: "Q1", slot: 0.5, kind: "output" },
    { name: "P2", slot: 1.5 },
    { name: "Q2", slot: 2.5, kind: "output" },
    { name: "P3", slot: 3.5 },
    { name: "Q3", slot: 4.5, kind: "output" },
    { name: "CLK", slot: 5.5 },
  ],
  right: [
    { name: "S1", slot: -4.5 },
    { name: "DSR", slot: -3.5 },
    { name: "DSL", slot: -2.5 },
    { name: "P7", slot: -1.5 },
    { name: "Q7", slot: -0.5, kind: "output" },
    { name: "P6", slot: 0.5 },
    { name: "Q6", slot: 1.5, kind: "output" },
    { name: "P5", slot: 2.5 },
    { name: "Q5", slot: 3.5, kind: "output" },
    { name: "P4", slot: 4.5 },
    { name: "Q4", slot: 5.5, kind: "output" },
  ],
};

export const IC_74LS323_DEFINITION = defineDipDevice({
  displayName: "74LS323",
  description: "8-Bit Universal Shift Register with Tri-State (20-pin DIP)",
  category: "74xx-registers",
  table: PIN_TABLE,
  sublabel: "8-bit USR 3S",

  getInitialState: () => ({
    q: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let q = (context.state.get("q") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const oe = getSingleInput(context.input, "OE");
    const s0 = getSingleInput(context.input, "S0") === true;
    const s1 = getSingleInput(context.input, "S1") === true;

    if (isRisingEdge(prevClk, clk)) {
      const mode = (s1 ? 2 : 0) | (s0 ? 1 : 0);

      switch (mode) {
        case 0: // Hold
          break;
        // Q0 is the first stage and bit 0. The two shifts ran the other way
        // round: the serial bit entered at the far end and moved back.
        case 1: // Shift right (toward Q7): DSR enters at Q0
          {
            const dsr = getSingleInput(context.input, "DSR") === true ? 1 : 0;
            q = ((q << 1) | dsr) & 0xFF;
          }
          break;
        case 2: // Shift left (toward Q0): DSL enters at Q7
          {
            const dsl = getSingleInput(context.input, "DSL") === true ? 0x80 : 0;
            q = (q >> 1) | dsl;
          }
          break;
        case 3: // Parallel load
          q = 0;
          if (getSingleInput(context.input, "P0") === true) q |= 1;
          if (getSingleInput(context.input, "P1") === true) q |= 2;
          if (getSingleInput(context.input, "P2") === true) q |= 4;
          if (getSingleInput(context.input, "P3") === true) q |= 8;
          if (getSingleInput(context.input, "P4") === true) q |= 16;
          if (getSingleInput(context.input, "P5") === true) q |= 32;
          if (getSingleInput(context.input, "P6") === true) q |= 64;
          if (getSingleInput(context.input, "P7") === true) q |= 128;
          break;
      }
    }

    // Tri-state output control (active-low)
    const outputEnabled = oe !== true;

    const makeOutput = (bit: number): LogicValue =>
      outputEnabled ? (q & bit) !== 0 : null;

    return [{
      ticks: 0,
      output: {
        Q0: makeOutput(1),
        Q1: makeOutput(2),
        Q2: makeOutput(4),
        Q3: makeOutput(8),
        Q4: makeOutput(16),
        Q5: makeOutput(32),
        Q6: makeOutput(64),
        Q7: makeOutput(128),
      },
      state: { q, prevClk: clk },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "Parallel load (S1=H,S0=H) on rising CLK",
        steps: [
          { tick: 0, inputs: { OE: false, CLK: false, S0: true, S1: true, P0: true, P7: true } },
          { tick: 1, inputs: { OE: false, CLK: true, S0: true, S1: true, P0: true, P7: true }, expectedOutputs: { Q0: true, Q7: true } },
        ],
      },
      {
        description: "Shift right (S1=L,S0=H): DSR enters at Q0 and moves toward Q7",
        initialState: { q: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { OE: false, CLK: true, S0: true, S1: false, DSR: true }, expectedOutputs: { Q0: true, Q1: false, Q7: false } },
          { tick: 1, inputs: { OE: false, CLK: false, S0: true, S1: false, DSR: false } },
          { tick: 2, inputs: { OE: false, CLK: true, S0: true, S1: false, DSR: false }, expectedOutputs: { Q0: false, Q1: true, Q7: false } },
        ],
      },
      {
        description: "Shift left (S1=H,S0=L): DSL enters at Q7 and moves toward Q0",
        initialState: { q: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { OE: false, CLK: true, S0: false, S1: true, DSL: true }, expectedOutputs: { Q7: true, Q6: false, Q0: false } },
          { tick: 1, inputs: { OE: false, CLK: false, S0: false, S1: true, DSL: false } },
          { tick: 2, inputs: { OE: false, CLK: true, S0: false, S1: true, DSL: false }, expectedOutputs: { Q7: false, Q6: true, Q0: false } },
        ],
      },
      {
        description: "OE=H disables outputs (high-Z)",
        initialState: { q: 0xFF, prevClk: true },
        steps: [
          { tick: 0, inputs: { OE: true, CLK: true, S0: false, S1: false }, expectedOutputs: { Q0: null, Q7: null } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS323 Demo",
    description: "8-bit universal shift register with tri-state outputs.",
    width: 400,
    height: 380,
    schematic: {
      version: 1,
      nextDeviceId: 6,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 100 },
        { id: "D1", type: "GND", x: 60, y: 140 },
        { id: "D2", type: "FREE_CLOCK", x: 50, y: 300 },
        { id: "D3", type: "74LS323", x: 180, y: 180 },
        { id: "D4", type: "LED", x: 320, y: 160 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "DSR" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D3", pinName: "S0" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "OE" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D3", pinName: "S1" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D3", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "Q7" }, to: { deviceId: "D4", pinName: "IN" } },
      ],
    },
  },
});
