"use client";

/**
 * 74LS165 - 8-Bit Parallel-In Serial-Out Shift Register
 * 16-pin DIP package (real IC pinout)
 * Parallel load, serial output
 *
 * Pinout:
 * 1: SH/LD   16: VCC (not simulated)
 * 2: CLK     15: CLK INH
 * 3: E       14: D
 * 4: F       13: C
 * 5: G       12: B
 * 6: H       11: A
 * 7: QH'     10: SER
 * 8: GND      9: QH
 *
 * SH/LD = Shift/Load (low=load, high=shift)
 * CLK, CLK INH = the two clock inputs, which meet in one gate: either held
 *   HIGH inhibits the other, and with one held LOW a LOW-to-HIGH on the
 *   other shifts
 * SER = Serial input, which enters at QA
 * A-H = Parallel inputs, loaded into QA-QH; data shifts from QA toward QH,
 *   so H is the first out and A the last
 */

import type { DeviceContext, LogicValue, ComputeResults } from "@/tools/logic/lib/types";
import { defineDipDevice } from "@/tools/logic/lib/devices/shared/define-dip-device";
import type { DipPinTable } from "@/tools/logic/lib/devices/shared/dip-package";
import { isRisingEdge, getSingleInput } from "@/tools/logic/lib/utils";

const BODY_WIDTH = 60;

const PIN_TABLE: DipPinTable = {
  pinCount: 16,
  left: [
    { name: "SH/LD", slot: -3.5 },
    { name: "CLK", slot: -2.5 },
    { name: "E", slot: -1.5 },
    { name: "F", slot: -0.5 },
    { name: "G", slot: 0.5 },
    { name: "H", slot: 1.5 },
    { name: "QHB", slot: 2.5, kind: "output" },
  ],
  right: [
    { name: "CLKINH", slot: -3.5 },
    { name: "D", slot: -2.5 },
    { name: "C", slot: -1.5 },
    { name: "B", slot: -0.5 },
    { name: "A", slot: 0.5 },
    { name: "SER", slot: 1.5 },
    { name: "QH", slot: 2.5, kind: "output" },
  ],
};

export const IC_74LS165_DEFINITION = defineDipDevice({
  displayName: "74LS165",
  description: "8-Bit Parallel-In Serial-Out Shift Register (16-pin DIP)",
  category: "74xx-registers",
  table: PIN_TABLE,

  getInitialState: () => ({
    register: 0,
    prevClk: false,
  }),

  compute: (context: DeviceContext): ComputeResults => {
    let reg = (context.state.get("register") as number) ?? 0;
    const prevClk = context.state.get("prevClk") as LogicValue;

    const shLd = getSingleInput(context.input, "SH/LD");
    const clk = getSingleInput(context.input, "CLK");
    const clkInh = getSingleInput(context.input, "CLKINH");
    const ser = getSingleInput(context.input, "SER");
    // The two clock inputs through their one gate: HIGH while either is HIGH
    const gatedClk = clk === true || clkInh === true;

    // Load mode (SH/LD low) - asynchronous parallel load
    if (shLd === false) {
      reg = 0;
      if (getSingleInput(context.input, "A") === true) reg |= 0x80;
      if (getSingleInput(context.input, "B") === true) reg |= 0x40;
      if (getSingleInput(context.input, "C") === true) reg |= 0x20;
      if (getSingleInput(context.input, "D") === true) reg |= 0x10;
      if (getSingleInput(context.input, "E") === true) reg |= 0x08;
      if (getSingleInput(context.input, "F") === true) reg |= 0x04;
      if (getSingleInput(context.input, "G") === true) reg |= 0x02;
      if (getSingleInput(context.input, "H") === true) reg |= 0x01;
    }
    // Shift mode (SH/LD high) - shift when the clock gate's output rises.
    // That is CLK rising with CLK INH low and, the two being interchangeable,
    // CLK INH rising with CLK low; this shifted on CLK alone.
    else if (isRisingEdge(prevClk, gatedClk)) {
      const serialIn = ser === true ? 0x80 : 0;
      reg = ((reg >> 1) | serialIn) & 0xFF;
    }

    const qh = (reg & 0x01) === 0x01;

    return [{
      ticks: 0,
      output: {
        QH: qh,
        QHB: !qh,
      },
      state: {
        register: reg,
        prevClk: gatedClk,
      },
    }];
  },

  testCases: {
    sequences: [
      {
        description: "Parallel load when SH/LD is low",
        steps: [
          { tick: 0, inputs: { "SH/LD": false, CLK: false, CLKINH: false, SER: false, A: true, B: false, C: true, D: false, E: true, F: false, G: true, H: false }, expectedOutputs: { QH: false } },
        ],
      },
      {
        // The 1 starts in QF, two stages from the output. (This case started
        // it in QA and still expected it at QH after two clocks; from QA it
        // takes seven.) The clock gate's output is HIGH until the clock
        // inputs are driven, as they float HIGH.
        description: "Shifts toward QH on clock when SH/LD is high",
        initialState: { register: 0x04, prevClk: true },
        steps: [
          { tick: 0, inputs: { "SH/LD": true, CLK: false, CLKINH: false, SER: false } },
          { tick: 1, inputs: { "SH/LD": true, CLK: true, CLKINH: false, SER: false }, expectedOutputs: { QH: false } },
          { tick: 2, inputs: { "SH/LD": true, CLK: false, CLKINH: false, SER: false } },
          { tick: 3, inputs: { "SH/LD": true, CLK: true, CLKINH: false, SER: false }, expectedOutputs: { QH: true } },
        ],
      },
      {
        // The datasheet's own example: H is out first, then G, F and E.
        description: "Loaded data comes out H first",
        initialState: { register: 0, prevClk: true },
        steps: [
          { tick: 0, inputs: { "SH/LD": false, CLK: false, CLKINH: false, SER: false, A: true, B: false, C: true, D: false, E: true, F: false, G: true, H: true }, expectedOutputs: { QH: true } },
          { tick: 1, inputs: { "SH/LD": true }, expectedOutputs: { QH: true } },
          { tick: 2, inputs: { CLK: true }, expectedOutputs: { QH: true } },
          { tick: 3, inputs: { CLK: false } },
          { tick: 4, inputs: { CLK: true }, expectedOutputs: { QH: false } },
          { tick: 5, inputs: { CLK: false } },
          { tick: 6, inputs: { CLK: true }, expectedOutputs: { QH: true } },
        ],
      },
      {
        description: "CLK INH clocks too, while CLK is held low",
        initialState: { register: 0x02, prevClk: true },
        steps: [
          { tick: 0, inputs: { "SH/LD": true, CLK: false, CLKINH: false, SER: false }, expectedOutputs: { QH: false } },
          { tick: 1, inputs: { CLKINH: true }, expectedOutputs: { QH: true } },
        ],
      },
      {
        description: "A clock input held high inhibits the other",
        initialState: { register: 0x02, prevClk: true },
        steps: [
          { tick: 0, inputs: { "SH/LD": true, CLKINH: true, CLK: false, SER: false }, expectedOutputs: { QH: false } },
          { tick: 1, inputs: { CLK: true }, expectedOutputs: { QH: false } },
          { tick: 2, inputs: { CLK: false } },
          { tick: 3, inputs: { CLK: true }, expectedOutputs: { QH: false } },
        ],
      },
    ],
  },

  showcaseSchematic: {
    title: "74LS165 Demo",
    description: "8-bit PISO shift register. Load parallel data, shift out serial.",
    width: 450,
    height: 400,
    schematic: {
      version: 1,
      nextDeviceId: 9,
      devices: [
        { id: "D0", type: "GND", x: 80, y: 80 },
        { id: "D1", type: "PUSH_BUTTON", x: 60, y: 110 },
        { id: "D2", type: "FREE_CLOCK", x: 60, y: 150, config: { period: 10 } },
        { id: "D3", type: "DIP_SWITCH", x: 300, y: 150, config: { switchCount: 8 } },
        { id: "D4", type: "74LS165", x: 180, y: 200 },
        { id: "D5", type: "LED", x: 340, y: 280 },
        // An open switch drives nothing, and a TTL input left open reads HIGH. With
        // ground on the switch's other side, closing it takes the input LOW.
        { id: "D8", type: "GND", x: 30, y: 180 },
      ],
      connections: [
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "CLKINH" } },
        { from: { deviceId: "D0", pinName: "OUT" }, to: { deviceId: "D4", pinName: "SER" } },
        { from: { deviceId: "D1", pinName: "B" }, to: { deviceId: "D4", pinName: "SH/LD" } },
        { from: { deviceId: "D2", pinName: "OUT" }, to: { deviceId: "D4", pinName: "CLK" } },
        { from: { deviceId: "D3", pinName: "Q0" }, to: { deviceId: "D4", pinName: "A" } },
        { from: { deviceId: "D3", pinName: "Q1" }, to: { deviceId: "D4", pinName: "B" } },
        { from: { deviceId: "D3", pinName: "Q2" }, to: { deviceId: "D4", pinName: "C" } },
        { from: { deviceId: "D3", pinName: "Q3" }, to: { deviceId: "D4", pinName: "D" } },
        { from: { deviceId: "D3", pinName: "Q4" }, to: { deviceId: "D4", pinName: "E" } },
        { from: { deviceId: "D3", pinName: "Q5" }, to: { deviceId: "D4", pinName: "F" } },
        { from: { deviceId: "D3", pinName: "Q6" }, to: { deviceId: "D4", pinName: "G" } },
        { from: { deviceId: "D3", pinName: "Q7" }, to: { deviceId: "D4", pinName: "H" } },
        { from: { deviceId: "D4", pinName: "QH" }, to: { deviceId: "D5", pinName: "IN" } },
        { from: { deviceId: "D8", pinName: "OUT" }, to: { deviceId: "D1", pinName: "A" } },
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
