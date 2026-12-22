"use client";

/**
 * 74LS91 - 8-Bit Shift Register
 * 14-pin DIP package
 *
 * Pinout (SGS-Thomson T74LS91; power is on pins 5 and 10, not 14 and 7):
 * 1: NC     14: QHB (QH complement)
 * 2: NC     13: QH
 * 3: NC     12: A
 * 4: NC     11: B
 * 5: VCC (not simulated)   10: GND
 * 6: NC      9: CLK
 * 7: NC      8: NC
 *
 * Simple 8-bit serial-in serial-out shift register
 * Data input is A AND B: both high shift a 1 in
 * Shifts on positive edge of clock; QH and its complement are the outputs
 */

import type { DeviceContext, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { getSingleInput, isRisingEdge } from "@/tools/logic/lib/utils";

const PIN_TABLE: DipPinTable = {
  pinCount: 14,
  left: [
    { name: "CLK", slot: -2 },
    { name: "A", slot: 0 },
    { name: "B", slot: 2 },
  ],
  right: [
    { name: "QH", slot: 0, kind: "output" },
    { name: "QHB", slot: 2, kind: "output" },
  ],
};

export const IC_74LS91_DEFINITION = defineDipDevice({
  displayName: "74LS91",
  description: "8-Bit Shift Register (14-pin DIP)",
  category: "74xx-registers",
  table: PIN_TABLE,
  sublabel: "8-bit SR",

  getInitialState: () => ({
    shift: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let shift = (context.state.get("shift") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as boolean | undefined;

    const clk = getSingleInput(context.input, "CLK");
    const a = getSingleInput(context.input, "A");
    const b = getSingleInput(context.input, "B");

    if (isRisingEdge(prevClk, clk)) {
      // The serial input is A AND B (the data sheet's truth table: both high
      // give QH high eight clocks on). It was their NAND, so the register
      // filled with the complement of what was put in.
      const input = a === true && b === true;
      // Shift left, new bit enters at LSB
      shift = ((shift << 1) | (input ? 1 : 0)) & 0xFF;
    }

    // QH is bit 7 (MSB)
    const qh = (shift & 0x80) !== 0;

    return [{
      ticks: 0,
      output: { QH: qh, QHB: !qh },
      state: { shift, prevClk: clk },
    }];
  },

  // The data sheet's truth table: A and B both high at one clock give QH high
  // and its complement low eight clocks later; A low or B low gives QH low.
  testCases: {
    sequences: [
      {
        description: "A and B both high shift a 1 in, which reaches QH at the eighth clock and not before",
        initialState: { shift: 0, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLK: false, A: true, B: true }, expectedOutputs: { QH: false, QHB: true } },
          { tick: 1, inputs: { CLK: true } },
          { tick: 2, inputs: { CLK: false } },
          { tick: 3, inputs: { CLK: true } },
          { tick: 4, inputs: { CLK: false } },
          { tick: 5, inputs: { CLK: true } },
          { tick: 6, inputs: { CLK: false } },
          { tick: 7, inputs: { CLK: true } },
          { tick: 8, inputs: { CLK: false } },
          { tick: 9, inputs: { CLK: true } },
          { tick: 10, inputs: { CLK: false } },
          { tick: 11, inputs: { CLK: true } },
          { tick: 12, inputs: { CLK: false } },
          { tick: 13, inputs: { CLK: true }, expectedOutputs: { QH: false, QHB: true } },
          { tick: 14, inputs: { CLK: false } },
          { tick: 15, inputs: { CLK: true }, expectedOutputs: { QH: true, QHB: false } },
        ],
      },
      {
        description: "A low shifts a 0 in, B high or not: a register of ones reads QH low at the eighth clock",
        initialState: { shift: 0xff, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLK: false, A: false, B: true }, expectedOutputs: { QH: true, QHB: false } },
          { tick: 1, inputs: { CLK: true } },
          { tick: 2, inputs: { CLK: false } },
          { tick: 3, inputs: { CLK: true } },
          { tick: 4, inputs: { CLK: false } },
          { tick: 5, inputs: { CLK: true } },
          { tick: 6, inputs: { CLK: false } },
          { tick: 7, inputs: { CLK: true } },
          { tick: 8, inputs: { CLK: false } },
          { tick: 9, inputs: { CLK: true } },
          { tick: 10, inputs: { CLK: false } },
          { tick: 11, inputs: { CLK: true } },
          { tick: 12, inputs: { CLK: false } },
          { tick: 13, inputs: { CLK: true }, expectedOutputs: { QH: true, QHB: false } },
          { tick: 14, inputs: { CLK: false } },
          { tick: 15, inputs: { CLK: true }, expectedOutputs: { QH: false, QHB: true } },
        ],
      },
      {
        description: "B low shifts a 0 in as well",
        initialState: { shift: 0xff, prevClk: false },
        steps: [
          { tick: 0, inputs: { CLK: false, A: true, B: false }, expectedOutputs: { QH: true, QHB: false } },
          { tick: 1, inputs: { CLK: true } },
          { tick: 2, inputs: { CLK: false } },
          { tick: 3, inputs: { CLK: true } },
          { tick: 4, inputs: { CLK: false } },
          { tick: 5, inputs: { CLK: true } },
          { tick: 6, inputs: { CLK: false } },
          { tick: 7, inputs: { CLK: true } },
          { tick: 8, inputs: { CLK: false } },
          { tick: 9, inputs: { CLK: true } },
          { tick: 10, inputs: { CLK: false } },
          { tick: 11, inputs: { CLK: true } },
          { tick: 12, inputs: { CLK: false } },
          { tick: 13, inputs: { CLK: true } },
          { tick: 14, inputs: { CLK: false } },
          { tick: 15, inputs: { CLK: true }, expectedOutputs: { QH: false, QHB: true } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS91 Demo",
    description: "8-bit shift register with AND gated input. A and B are high, so ones shift in and QH goes high at the eighth clock.",
    width: 400,
    height: 300,
    schematic: {
      version: 1,
      nextDeviceId: 5,
      devices: [
        { id: "D0", type: "VCC", x: 60, y: 180 },
        { id: "D1", type: "FREE_CLOCK", x: 50, y: 100 },
        { id: "D2", type: "74LS91", x: 180, y: 150 },
        { id: "D3", type: "LED", x: 320, y: 150 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "A" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D2", pinName: "B" } },
        { from: { deviceId: "D1", pinName: "OUT" }, to: { deviceId: "D2", pinName: "CLK" } },
        { from: { deviceId: "D2", pinName: "QH" }, to: { deviceId: "D3", pinName: "IN" } },
      ],
    },
  },
});
